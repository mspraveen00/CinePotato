'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    Upload,
    FileSpreadsheet,
    CheckCircle2,
    AlertTriangle,
    Cloud,
    CloudOff,
    Loader2,
    Star,
    ArrowRight,
    ExternalLink,
    ChevronDown,
    ChevronUp,
    Film,
    Tv,
    Clapperboard,
    ShieldAlert,
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useUserLists, type ListItem, type MediaType } from '@/lib/store/user-lists-store';
import {
    parseImdbCsv,
    formatShortDate,
    type ParsedImdbCsv,
    type ImdbCsvRow,
    type ImdbBatchResponse,
} from '@/lib/imdb-import';

interface ImdbImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** Optional pre-selected target list ID (e.g. 'ratings' or 'bucketlist') */
    defaultListId?: string;
}

interface ConflictEntry {
    existing: ListItem;
    incoming: ListItem;
}

type Step = 'upload' | 'matching' | 'conflicts' | 'saving' | 'done';

const BATCH_SIZE = 15;

function getPosterUrl(path?: string): string | null {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    return `https://image.tmdb.org/t/p/w185${path}`;
}

function MediaTypeBadge({ type }: { type: MediaType }) {
    if (type === 'tv') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 text-[11px] font-medium text-blue-300">
                <Tv size={11} /> Series
            </span>
        );
    }
    if (type === 'episode') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 text-[11px] font-medium text-purple-300">
                <Clapperboard size={11} /> Episode
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-300">
            <Film size={11} /> Movie
        </span>
    );
}

function getListHref(listId: string): string {
    if (listId === 'watched') return '/user/watched';
    if (listId === 'ratings') return '/user/ratings';
    if (listId === 'favourites') return '/user/favourites';
    if (listId === 'bucketlist') return '/user/bucketlist';
    return `/user/${listId}`;
}

export function ImdbImportModal({ isOpen, onClose, defaultListId }: ImdbImportModalProps) {
    const { user, openAuthModal } = useAuth();
    const { lists, bulkImportItems } = useUserLists();

    const [mounted, setMounted] = useState(false);
    const [step, setStep] = useState<Step>('upload');
    const [isDragging, setIsDragging] = useState(false);
    const [fileName, setFileName] = useState('');
    const [parsed, setParsed] = useState<ParsedImdbCsv | null>(null);
    const [parseError, setParseError] = useState<string | null>(null);

    const [targetListId, setTargetListId] = useState<string>(defaultListId || 'ratings');
    const [newListName, setNewListName] = useState('');

    // Matching progress
    const [processedCount, setProcessedCount] = useState(0);
    const [matchedCount, setMatchedCount] = useState(0);
    const [unmatchedRows, setUnmatchedRows] = useState<ImdbCsvRow[]>([]);
    const abortRef = useRef<AbortController | null>(null);

    // Resolved buckets
    const pendingAddRef = useRef<ListItem[]>([]);
    const pendingUpdateRef = useRef<ListItem[]>([]);
    const identicalCountRef = useRef(0);
    const keptCountRef = useRef(0);
    const updatedCountRef = useRef(0);

    // Conflict resolution state
    const [conflicts, setConflicts] = useState<ConflictEntry[]>([]);
    const [conflictIndex, setConflictIndex] = useState(0);
    const [applyToAll, setApplyToAll] = useState(false);

    // Summary state
    const [summary, setSummary] = useState<{
        added: number;
        updated: number;
        kept: number;
        identical: number;
        unmatched: number;
        savedToCloud: boolean;
        cloudError?: string;
        resolvedTargetId: string;
        targetListName: string;
    } | null>(null);
    const [showUnmatched, setShowUnmatched] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen) {
            setStep('upload');
            setFileName('');
            setParsed(null);
            setParseError(null);
            setTargetListId(defaultListId || 'ratings');
            setNewListName('');
            setProcessedCount(0);
            setMatchedCount(0);
            setUnmatchedRows([]);
            setConflicts([]);
            setConflictIndex(0);
            setApplyToAll(false);
            setSummary(null);
            setShowUnmatched(false);
            pendingAddRef.current = [];
            pendingUpdateRef.current = [];
            identicalCountRef.current = 0;
            keptCountRef.current = 0;
            updatedCountRef.current = 0;
        } else {
            abortRef.current?.abort();
        }
    }, [isOpen, defaultListId]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && step !== 'saving') {
                handleCancel();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, step]);

    if (!isOpen || !mounted) return null;

    const handleCancel = () => {
        abortRef.current?.abort();
        onClose();
    };

    const handleFile = async (file: File) => {
        setParseError(null);
        if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
            setParseError('Please upload a .csv file exported from IMDb.');
            return;
        }
        try {
            const text = await file.text();
            const result = parseImdbCsv(text, file.name);
            setParsed(result);
            setFileName(file.name);

            // Auto-select destination cleanly:
            // Ratings CSV always defaults to built-in Ratings list (never creates a separate list)
            if (result.detectedKind === 'ratings') {
                setTargetListId('ratings');
            } else if (result.detectedKind === 'watchlist') {
                setTargetListId('bucketlist');
            } else if (defaultListId) {
                setTargetListId(defaultListId);
            } else {
                const cleanedName = file.name
                    .replace(/\.csv$/i, '')
                    .replace(/[-_]+/g, ' ')
                    .trim();
                setNewListName(cleanedName || 'IMDb List');
                setTargetListId('__new__');
            }
        } catch (err) {
            setParsed(null);
            setParseError(err instanceof Error ? err.message : 'Failed to parse CSV file.');
        }
    };

    const commitImport = async (
        toAdd: ListItem[],
        toUpdate: ListItem[],
        kept: number,
        updated: number,
        identical: number,
        unmatchedList: ImdbCsvRow[]
    ) => {
        setStep('saving');
        const resolvedName = targetListId === '__new__'
            ? (newListName.trim() || 'IMDb Import')
            : (lists.find(l => l.id === targetListId)?.name || 'Ratings');

        const result = await bulkImportItems(targetListId, toAdd, toUpdate, {
            newCustomListName: targetListId === '__new__' ? newListName : undefined,
        });

        setSummary({
            added: toAdd.length,
            updated,
            kept,
            identical,
            unmatched: unmatchedList.length,
            savedToCloud: result.savedToCloud,
            cloudError: result.error,
            resolvedTargetId: result.targetListId,
            targetListName: resolvedName,
        });
        setStep('done');
    };

    const startImport = async () => {
        if (!parsed || parsed.rows.length === 0) return;

        setStep('matching');
        setProcessedCount(0);
        setMatchedCount(0);
        setUnmatchedRows([]);

        const controller = new AbortController();
        abortRef.current = controller;

        const allMatched: ListItem[] = [];
        const allUnmatched: ImdbCsvRow[] = [];

        try {
            for (let i = 0; i < parsed.rows.length; i += BATCH_SIZE) {
                if (controller.signal.aborted) return;

                const batch = parsed.rows.slice(i, i + BATCH_SIZE);
                const res = await fetch('/api/import/imdb', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ items: batch }),
                    signal: controller.signal,
                });

                if (!res.ok) {
                    const errBody = await res.json().catch(() => ({}));
                    throw new Error(errBody?.error || `Server error (${res.status})`);
                }

                const data = (await res.json()) as ImdbBatchResponse;
                for (const m of data.matched) {
                    allMatched.push(m.item);
                }
                for (const u of data.unmatched) {
                    allUnmatched.push(u);
                }

                setProcessedCount(Math.min(i + batch.length, parsed.rows.length));
                setMatchedCount(allMatched.length);
                setUnmatchedRows([...allUnmatched]);
            }
        } catch (err) {
            if (controller.signal.aborted) return;
            setParseError(err instanceof Error ? err.message : 'Matching failed. Please try again.');
            setStep('upload');
            return;
        }

        // Deduplicate matched items by media_type:id (keep latest entry if CSV had duplicates)
        const dedupedMap = new Map<string, ListItem>();
        for (const item of allMatched) {
            dedupedMap.set(`${item.media_type}:${item.id}`, item);
        }
        const deduped = Array.from(dedupedMap.values());

        // Compare against target list
        const targetList = targetListId === '__new__' ? undefined : lists.find(l => l.id === targetListId);
        const existingMap = new Map<string, ListItem>();
        if (targetList) {
            for (const item of targetList.items) {
                existingMap.set(`${item.media_type}:${item.id}`, item);
            }
        }

        const toAdd: ListItem[] = [];
        const foundConflicts: ConflictEntry[] = [];
        let identical = 0;

        for (const incoming of deduped) {
            const key = `${incoming.media_type}:${incoming.id}`;
            const existing = existingMap.get(key);

            if (!existing) {
                toAdd.push(incoming);
                continue;
            }

            // If importing to Ratings and both have a rating:
            if (targetListId === 'ratings') {
                const existingRating = existing.rating_user;
                const incomingRating = incoming.rating_user;

                if (existingRating !== undefined && incomingRating !== undefined && existingRating !== incomingRating) {
                    foundConflicts.push({ existing, incoming });
                } else if (existingRating === undefined && incomingRating !== undefined) {
                    // Existing entry had no rating yet — fill it in without prompting
                    pendingUpdateRef.current.push(incoming);
                } else {
                    // Same rating already in CinePotato — silently skip
                    identical++;
                }
            } else {
                // Non-ratings list: if already in list, skip silently
                identical++;
            }
        }

        pendingAddRef.current = toAdd;
        identicalCountRef.current = identical;
        keptCountRef.current = 0;
        updatedCountRef.current = pendingUpdateRef.current.length;

        if (foundConflicts.length > 0) {
            setConflicts(foundConflicts);
            setConflictIndex(0);
            setApplyToAll(false);
            setStep('conflicts');
        } else {
            await commitImport(
                pendingAddRef.current,
                pendingUpdateRef.current,
                keptCountRef.current,
                updatedCountRef.current,
                identicalCountRef.current,
                allUnmatched
            );
        }
    };

    const resolveConflict = async (decision: 'keep' | 'update') => {
        const remaining = applyToAll
            ? conflicts.slice(conflictIndex)
            : [conflicts[conflictIndex]];

        for (const entry of remaining) {
            if (decision === 'update') {
                pendingUpdateRef.current.push(entry.incoming);
                updatedCountRef.current++;
            } else {
                keptCountRef.current++;
            }
        }

        const nextIndex = applyToAll ? conflicts.length : conflictIndex + 1;

        if (nextIndex >= conflicts.length) {
            await commitImport(
                pendingAddRef.current,
                pendingUpdateRef.current,
                keptCountRef.current,
                updatedCountRef.current,
                identicalCountRef.current,
                unmatchedRows
            );
        } else {
            setConflictIndex(nextIndex);
        }
    };

    const currentConflict = conflicts[conflictIndex];
    const remainingConflicts = conflicts.length - conflictIndex;
    const progressPct = parsed && parsed.rows.length > 0
        ? Math.round((processedCount / parsed.rows.length) * 100)
        : 0;

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
            <div
                className="relative w-full max-w-2xl rounded-3xl border border-white/10 bg-neutral-950 text-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-neutral-900/60">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                            <FileSpreadsheet size={18} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold leading-tight">Import from IMDb</h2>
                            <p className="text-xs text-neutral-400">
                                {step === 'upload' && 'Import your Ratings, Watchlist, or custom lists via CSV'}
                                {step === 'matching' && 'Matching IMDb IDs with TMDB...'}
                                {step === 'conflicts' && `Conflict ${conflictIndex + 1} of ${conflicts.length}`}
                                {step === 'saving' && 'Saving to your CinePotato account...'}
                                {step === 'done' && 'Import complete'}
                            </p>
                        </div>
                    </div>
                    {step !== 'saving' && (
                        <button
                            onClick={handleCancel}
                            className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition"
                            aria-label="Close"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-5">
                    {/* STEP 1: UPLOAD & DESTINATION */}
                    {step === 'upload' && (
                        <>
                            {/* Storage status banner */}
                            {user ? (
                                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
                                    <Cloud size={15} className="shrink-0" />
                                    <span>
                                        Signed in as <strong>{user.email}</strong> — imported titles and rating dates will be saved permanently to your Supabase account.
                                    </span>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                                    <div className="flex items-center gap-2.5">
                                        <CloudOff size={15} className="shrink-0 text-amber-400" />
                                        <span>Not signed in — imports will only save to this browser unless you sign in.</span>
                                    </div>
                                    <button
                                        onClick={() => {
                                            onClose();
                                            openAuthModal();
                                        }}
                                        className="shrink-0 rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-black hover:bg-amber-400 transition"
                                    >
                                        Sign In
                                    </button>
                                </div>
                            )}

                            {/* Dropzone */}
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    const file = e.dataTransfer.files?.[0];
                                    if (file) handleFile(file);
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
                                    isDragging
                                        ? 'border-amber-400 bg-amber-500/10'
                                        : parsed
                                        ? 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500/60'
                                        : 'border-white/15 bg-neutral-900/40 hover:border-amber-500/40 hover:bg-neutral-900/70'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,text/csv"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleFile(file);
                                        e.target.value = '';
                                    }}
                                />
                                {parsed ? (
                                    <div className="space-y-2">
                                        <CheckCircle2 className="mx-auto text-emerald-400" size={32} />
                                        <p className="text-sm font-semibold text-white">{fileName}</p>
                                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                                            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white">
                                                {parsed.counts.total} titles
                                            </span>
                                            {parsed.counts.movies > 0 && (
                                                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs text-amber-300">
                                                    {parsed.counts.movies} Movies
                                                </span>
                                            )}
                                            {parsed.counts.series > 0 && (
                                                <span className="rounded-full bg-blue-500/15 px-2.5 py-1 text-xs text-blue-300">
                                                    {parsed.counts.series} Series
                                                </span>
                                            )}
                                            {parsed.counts.episodes > 0 && (
                                                <span className="rounded-full bg-purple-500/15 px-2.5 py-1 text-xs text-purple-300">
                                                    {parsed.counts.episodes} Episodes
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-neutral-400 pt-1">Click to choose a different CSV</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <Upload className="mx-auto text-neutral-400" size={32} />
                                        <p className="text-sm font-semibold text-white">
                                            Drop your IMDb CSV file here, or click to browse
                                        </p>
                                        <p className="text-xs text-neutral-400">
                                            On IMDb: open <strong>Your Ratings</strong>, <strong>Watchlist</strong>, or any list → click <strong>⋮ Actions → Export</strong>
                                        </p>
                                    </div>
                                )}
                            </div>

                            {parseError && (
                                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                                    <span>{parseError}</span>
                                </div>
                            )}

                            {/* Destination picker */}
                            {parsed && (
                                <div className="space-y-3 rounded-2xl border border-white/10 bg-neutral-900/50 p-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                                            Import Destination
                                        </label>
                                        {parsed.detectedKind === 'ratings' && (
                                            <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                                                Ratings CSV detected
                                            </span>
                                        )}
                                        {parsed.detectedKind === 'watchlist' && (
                                            <span className="rounded-full bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase text-blue-300">
                                                Watchlist CSV detected
                                            </span>
                                        )}
                                    </div>

                                    <select
                                        value={targetListId}
                                        onChange={(e) => setTargetListId(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                                    >
                                        <option value="watched">Watched (System list)</option>
                                        <option value="ratings">My Ratings (System list)</option>
                                        <option value="bucketlist">BucketList (Watchlist)</option>
                                        <option value="favourites">Favourites</option>
                                        {lists
                                            .filter(l => l.type === 'custom')
                                            .map(l => (
                                                <option key={l.id} value={l.id}>
                                                    {l.name} (Custom list)
                                                </option>
                                            ))}
                                        <option value="__new__">+ Create a new custom list...</option>
                                    </select>

                                    {targetListId === '__new__' && (
                                        <input
                                            type="text"
                                            value={newListName}
                                            onChange={(e) => setNewListName(e.target.value)}
                                            placeholder="Enter new list name..."
                                            className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500"
                                        />
                                    )}

                                    {targetListId === 'ratings' && (
                                        <p className="text-xs text-neutral-400">
                                            All ratings and their original IMDb dates will go directly into <strong>My Ratings</strong>. If a title is already rated differently, you’ll be asked whether to keep CinePotato’s rating or update from IMDb.
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    onClick={handleCancel}
                                    className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-neutral-300 hover:bg-white/5 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={startImport}
                                    disabled={!parsed || (targetListId === '__new__' && !newListName.trim())}
                                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-semibold text-black shadow-lg shadow-amber-500/20 hover:brightness-110 transition disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Start Import
                                    <ArrowRight size={16} />
                                </button>
                            </div>
                        </>
                    )}

                    {/* STEP 2: MATCHING */}
                    {step === 'matching' && parsed && (
                        <div className="py-6 space-y-5 text-center">
                            <Loader2 className="mx-auto animate-spin text-amber-400" size={40} />
                            <div>
                                <p className="text-lg font-bold text-white">
                                    Matching {processedCount} of {parsed.rows.length} titles...
                                </p>
                                <p className="text-xs text-neutral-400 mt-1">
                                    Looking up exact IMDb IDs on TMDB for movies, series, and episodes.
                                </p>
                            </div>

                            <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>

                            <div className="flex items-center justify-center gap-6 text-xs">
                                <span className="text-emerald-400 font-semibold">{matchedCount} matched</span>
                                <span className="text-neutral-500">•</span>
                                <span className="text-amber-400 font-semibold">{unmatchedRows.length} unmatched</span>
                                <span className="text-neutral-500">•</span>
                                <span className="text-neutral-300 font-semibold">{progressPct}%</span>
                            </div>

                            <button
                                onClick={handleCancel}
                                className="mt-2 rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/5 transition"
                            >
                                Cancel Import
                            </button>
                        </div>
                    )}

                    {/* STEP 3: WINDOWS EXPLORER–STYLE CONFLICT RESOLUTION */}
                    {step === 'conflicts' && currentConflict && (
                        <div className="space-y-5">
                            <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                                <ShieldAlert size={18} className="shrink-0 text-amber-400" />
                                <span>
                                    This title is already rated in CinePotato with a different score. Choose which rating to keep.
                                </span>
                            </div>

                            {/* Title card */}
                            <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-neutral-900/60 p-4">
                                {getPosterUrl(currentConflict.incoming.poster_path || currentConflict.existing.poster_path) ? (
                                    <img
                                        src={getPosterUrl(currentConflict.incoming.poster_path || currentConflict.existing.poster_path)!}
                                        alt={currentConflict.incoming.title}
                                        className="h-24 w-16 shrink-0 rounded-lg object-cover border border-white/10 bg-neutral-800"
                                    />
                                ) : (
                                    <div className="h-24 w-16 shrink-0 rounded-lg bg-neutral-800 border border-white/10 flex items-center justify-center text-neutral-500">
                                        <Film size={20} />
                                    </div>
                                )}
                                <div className="min-w-0 space-y-1.5">
                                    <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
                                        {currentConflict.incoming.title}
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <MediaTypeBadge type={currentConflict.incoming.media_type} />
                                        {currentConflict.incoming.release_year && (
                                            <span className="text-xs text-neutral-400">
                                                {currentConflict.incoming.release_year}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Side-by-side choices */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <button
                                    onClick={() => resolveConflict('keep')}
                                    className="group text-left rounded-2xl border border-white/15 bg-neutral-900/70 p-5 transition hover:border-emerald-400 hover:bg-emerald-500/10 active:scale-[0.98]"
                                >
                                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                                        Keep CinePotato Rating
                                    </div>
                                    <div className="flex items-center gap-2 text-3xl font-extrabold text-white">
                                        <Star className="text-emerald-400 fill-emerald-400" size={26} />
                                        <span>{currentConflict.existing.rating_user ?? '—'}</span>
                                        <span className="text-sm font-normal text-neutral-400">/ 10</span>
                                    </div>
                                    <p className="text-xs text-neutral-400 mt-2">
                                        {currentConflict.existing.added_at
                                            ? `Rated on ${formatShortDate(currentConflict.existing.added_at)}`
                                            : 'Current rating in CinePotato'}
                                    </p>
                                </button>

                                <button
                                    onClick={() => resolveConflict('update')}
                                    className="group text-left rounded-2xl border border-white/15 bg-neutral-900/70 p-5 transition hover:border-amber-400 hover:bg-amber-500/10 active:scale-[0.98]"
                                >
                                    <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">
                                        Update from IMDb
                                    </div>
                                    <div className="flex items-center gap-2 text-3xl font-extrabold text-white">
                                        <Star className="text-amber-400 fill-amber-400" size={26} />
                                        <span>{currentConflict.incoming.rating_user ?? '—'}</span>
                                        <span className="text-sm font-normal text-neutral-400">/ 10</span>
                                    </div>
                                    <p className="text-xs text-neutral-400 mt-2">
                                        {currentConflict.incoming.added_at
                                            ? `Rated on ${formatShortDate(currentConflict.incoming.added_at)}`
                                            : 'Imported rating from IMDb'}
                                    </p>
                                </button>
                            </div>

                            {/* Apply to all checkbox */}
                            {remainingConflicts > 1 && (
                                <label className="flex items-center gap-3 cursor-pointer rounded-xl border border-white/10 bg-neutral-900/40 px-4 py-3 text-sm text-neutral-200 select-none hover:bg-neutral-900/70 transition">
                                    <input
                                        type="checkbox"
                                        checked={applyToAll}
                                        onChange={(e) => setApplyToAll(e.target.checked)}
                                        className="h-4 w-4 rounded border-white/20 bg-neutral-950 accent-amber-500"
                                    />
                                    <span>
                                        Apply this choice to all remaining conflicts ({remainingConflicts} left)
                                    </span>
                                </label>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-between pt-2">
                                <span className="text-xs text-neutral-500">
                                    Conflict {conflictIndex + 1} of {conflicts.length}
                                </span>
                                <button
                                    onClick={handleCancel}
                                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/5 transition"
                                >
                                    Cancel Import (Save Nothing)
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: SAVING */}
                    {step === 'saving' && (
                        <div className="py-10 text-center space-y-3">
                            <Loader2 className="mx-auto animate-spin text-amber-400" size={38} />
                            <p className="text-base font-bold text-white">Saving to your account...</p>
                            <p className="text-xs text-neutral-400">
                                Writing your imported titles and rating dates in a single batch.
                            </p>
                        </div>
                    )}

                    {/* STEP 5: SUMMARY REPORT */}
                    {step === 'done' && summary && (
                        <div className="space-y-5">
                            {/* Cloud confirmation banner */}
                            {summary.savedToCloud ? (
                                <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                                    <CheckCircle2 size={22} className="shrink-0 text-emerald-400" />
                                    <div>
                                        <p className="font-semibold text-white">Saved to your Supabase account</p>
                                        <p className="text-xs text-emerald-300/90">
                                            Imported into <strong>{summary.targetListName}</strong> with original rating dates preserved.
                                        </p>
                                    </div>
                                </div>
                            ) : summary.cloudError ? (
                                <div className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                                    <AlertTriangle size={20} className="shrink-0 text-red-400 mt-0.5" />
                                    <div>
                                        <p className="font-semibold text-white">Saved locally, cloud sync failed</p>
                                        <p className="text-xs text-red-300 mt-0.5">{summary.cloudError}</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                                    <CloudOff size={20} className="shrink-0 text-amber-400" />
                                    <div>
                                        <p className="font-semibold text-white">Saved to this browser only</p>
                                        <p className="text-xs text-amber-300/90">
                                            Sign in on the Account page to back up your {summary.targetListName} to Supabase.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Counts grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-3 text-center">
                                    <p className="text-2xl font-extrabold text-emerald-400">{summary.added}</p>
                                    <p className="text-xs text-neutral-400 mt-0.5">Added</p>
                                </div>
                                <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-3 text-center">
                                    <p className="text-2xl font-extrabold text-amber-400">{summary.updated}</p>
                                    <p className="text-xs text-neutral-400 mt-0.5">Updated</p>
                                </div>
                                <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-3 text-center">
                                    <p className="text-2xl font-extrabold text-neutral-200">{summary.kept + summary.identical}</p>
                                    <p className="text-xs text-neutral-400 mt-0.5">Kept / Skipped</p>
                                </div>
                                <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-3 text-center">
                                    <p className="text-2xl font-extrabold text-rose-400">{summary.unmatched}</p>
                                    <p className="text-xs text-neutral-400 mt-0.5">Unmatched</p>
                                </div>
                            </div>

                            {/* Expandable unmatched list */}
                            {unmatchedRows.length > 0 && (
                                <div className="rounded-2xl border border-white/10 bg-neutral-900/40 overflow-hidden">
                                    <button
                                        onClick={() => setShowUnmatched(v => !v)}
                                        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-neutral-200 hover:bg-white/5 transition"
                                    >
                                        <span>Unmatched titles ({unmatchedRows.length}) — not linked on TMDB yet</span>
                                        {showUnmatched ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </button>
                                    {showUnmatched && (
                                        <div className="max-h-48 overflow-y-auto divide-y divide-white/5 border-t border-white/10">
                                            {unmatchedRows.map(row => (
                                                <div
                                                    key={row.constId}
                                                    className="flex items-center justify-between gap-3 px-4 py-2 text-xs"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="text-white font-medium truncate">{row.title}</p>
                                                        <p className="text-neutral-500">
                                                            {row.constId} {row.year ? `• ${row.year}` : ''} {row.yourRating ? `• Rated ${row.yourRating}/10` : ''}
                                                        </p>
                                                    </div>
                                                    <a
                                                        href={`https://www.imdb.com/title/${row.constId}/`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="shrink-0 inline-flex items-center gap-1 text-amber-400 hover:text-amber-300"
                                                    >
                                                        IMDb <ExternalLink size={12} />
                                                    </a>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <Link
                                    href={getListHref(summary.resolvedTargetId)}
                                    onClick={onClose}
                                    className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition"
                                >
                                    View {summary.targetListName}
                                </Link>
                                <button
                                    onClick={onClose}
                                    className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-semibold text-black hover:brightness-110 transition"
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}
