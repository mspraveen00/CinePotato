'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Disc3, Music, Pause, Play, Volume2 } from 'lucide-react';
import { SoundtrackAlbum } from '@/types/title';

interface SoundtrackSectionProps {
    soundtracks?: SoundtrackAlbum[];
}

function formatDuration(ms?: number): string {
    if (!ms || ms <= 0) return '';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function SoundtrackSection({ soundtracks }: SoundtrackSectionProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    if (!soundtracks || soundtracks.length === 0) return null;

    const activeAlbum = soundtracks[0];
    const searchQuery = encodeURIComponent(`${activeAlbum.albumTitle} ${activeAlbum.artist}`);
    const spotifyUrl = `https://open.spotify.com/search/${searchQuery}`;
    const ytMusicUrl = `https://music.youtube.com/search?q=${searchQuery}`;

    const stopAudio = () => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
        setPlayingTrackId(null);
    };

    const togglePreview = (trackId: string, previewUrl?: string) => {
        if (!previewUrl) return;

        if (playingTrackId === trackId) {
            stopAudio();
            return;
        }

        if (audioRef.current) {
            audioRef.current.pause();
        }

        const audio = new Audio(previewUrl);
        audio.onended = () => setPlayingTrackId(null);
        audio.onerror = () => setPlayingTrackId(null);
        audioRef.current = audio;
        setPlayingTrackId(trackId);
        audio.play().catch(() => setPlayingTrackId(null));
    };

    return (
        <section className="relative">
            {/* Header */}
            <div className="flex items-center gap-2.5 mb-4">
                <Music size={20} className="text-neutral-300" />
                <h3 className="text-xl font-bold text-white">Soundtrack &amp; Score</h3>
            </div>

            {/* Album Container */}
            <div className="rounded-xl bg-neutral-900/60 border border-neutral-800/90 overflow-hidden">
                {/* Album Banner */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5 bg-neutral-900/40">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                        {activeAlbum.artworkUrl ? (
                            <img
                                src={activeAlbum.artworkUrl}
                                alt={activeAlbum.albumTitle}
                                className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover shadow-md flex-shrink-0 border border-neutral-700/50"
                                loading="lazy"
                            />
                        ) : (
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-neutral-800 border border-neutral-700/50 flex items-center justify-center text-neutral-400 flex-shrink-0">
                                <Disc3 size={28} />
                            </div>
                        )}

                        <div className="flex-1 min-w-0">
                            <p className="text-sm sm:text-base font-bold text-white line-clamp-1">
                                {activeAlbum.albumTitle}
                            </p>
                            <p className="text-xs sm:text-sm text-neutral-300 line-clamp-1 mt-0.5">
                                {activeAlbum.artist}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-neutral-400">
                                <span>{activeAlbum.tracks.length} tracks</span>
                                {activeAlbum.releaseYear && <span>· {activeAlbum.releaseYear}</span>}
                            </div>
                        </div>
                    </div>

                    {/* Platform Logo Links + Dropdown Toggle */}
                    <div className="flex items-center justify-between sm:justify-end gap-3.5 flex-shrink-0">
                        <div className="flex items-center gap-3">
                            {activeAlbum.externalUrl && (
                                <a
                                    href={activeAlbum.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Listen on Apple Music"
                                    aria-label="Listen on Apple Music"
                                    className="inline-flex items-center justify-center transition-transform hover:scale-110"
                                >
                                    <img
                                        src="/icons/apple-music.svg"
                                        alt="Apple Music"
                                        className="w-6 h-6 object-contain"
                                    />
                                </a>
                            )}

                            <a
                                href={spotifyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Search on Spotify"
                                aria-label="Search on Spotify"
                                className="inline-flex items-center justify-center transition-transform hover:scale-110"
                            >
                                <img
                                    src="/icons/spotify.svg"
                                    alt="Spotify"
                                    className="w-6 h-6 object-contain"
                                />
                            </a>

                            <a
                                href={ytMusicUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Search on YouTube Music"
                                aria-label="Search on YouTube Music"
                                className="inline-flex items-center justify-center transition-transform hover:scale-110"
                            >
                                <img
                                    src="/icons/youtube-music.svg"
                                    alt="YouTube Music"
                                    className="w-6 h-6 object-contain"
                                />
                            </a>
                        </div>

                        <button
                            onClick={() => setIsExpanded((prev) => !prev)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 border border-neutral-700/70 text-xs font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer"
                        >
                            <span>{isExpanded ? 'Hide Tracks' : `Tracks (${activeAlbum.tracks.length})`}</span>
                            <ChevronDown
                                size={14}
                                className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                            />
                        </button>
                    </div>
                </div>

                {/* Collapsible Tracklist Dropdown */}
                <AnimatePresence initial={false}>
                    {isExpanded && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: 'easeInOut' }}
                            className="overflow-hidden border-t border-neutral-800/80"
                        >
                            <div className="max-h-80 overflow-y-auto divide-y divide-neutral-800/60">
                                {activeAlbum.tracks.map((track) => {
                                    const isPlaying = playingTrackId === track.id;
                                    const duration = formatDuration(track.durationMs);

                                    return (
                                        <div
                                            key={track.id}
                                            className={`flex items-center gap-3 px-4 sm:px-5 py-2.5 text-sm transition-colors ${isPlaying ? 'bg-white/5' : 'hover:bg-white/[0.03]'
                                                }`}
                                        >
                                            {track.previewUrl ? (
                                                <button
                                                    onClick={() => togglePreview(track.id, track.previewUrl)}
                                                    title={isPlaying ? 'Pause 30s preview' : 'Play 30s preview'}
                                                    aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title} preview`}
                                                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all cursor-pointer ${isPlaying
                                                        ? 'bg-white text-black'
                                                        : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white'
                                                        }`}
                                                >
                                                    {isPlaying ? (
                                                        <Pause size={12} className="fill-current" />
                                                    ) : (
                                                        <Play size={12} className="fill-current ml-0.5" />
                                                    )}
                                                </button>
                                            ) : (
                                                <span className="w-7 text-center text-xs text-neutral-500 tabular-nums flex-shrink-0">
                                                    {track.trackNumber}
                                                </span>
                                            )}

                                            <div className="flex-1 min-w-0">
                                                <p
                                                    className={`text-xs sm:text-sm font-medium truncate ${isPlaying ? 'text-white' : 'text-neutral-200'
                                                        }`}
                                                >
                                                    {track.title}
                                                </p>
                                                <p className="text-[11px] text-neutral-500 truncate">{track.artist}</p>
                                            </div>

                                            {isPlaying && (
                                                <Volume2 size={14} className="text-emerald-400 animate-pulse flex-shrink-0" />
                                            )}

                                            {duration && (
                                                <span className="text-xs text-neutral-500 tabular-nums flex-shrink-0">
                                                    {duration}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </section>
    );
}
