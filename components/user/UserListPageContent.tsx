"use client";

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useUserLists, MediaType, FilterState } from '@/lib/store/user-lists-store';
import { UserListLayout } from './UserListLayout';
import { WideCard } from './WideCard';
import { PosterCard } from './PosterCard';
import { ViewCycler } from './ViewCycler';
import { MediaSwitch } from './MediaSwitch';
import { FilterBar } from './FilterBar';
import { SortMenu } from './SortMenu';
import { Filter, GripHorizontal, Check, X as XIcon, MoreVertical, FolderInput, CopyPlus, Upload } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, rectSortingStrategy } from '@dnd-kit/sortable';
import { SortableItem } from './SortableItem';
import { ImdbImportModal } from './ImdbImportModal';

interface UserListPageContentProps {
    listId: string;
}

export function UserListPageContent({ listId }: UserListPageContentProps) {
    const { getList, setListViewMode, setListFilters, updateListOrder, lists, moveItem, copyItem } = useUserLists();
    const list = getList(listId);
    const [showFilters, setShowFilters] = useState(false);
    const [isReordering, setIsReordering] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);

    const [menuState, setMenuState] = useState<{ id: number; top: number; left?: number; right?: number } | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    if (!list) return <div>List not found</div>;

    // Determine available media types for this list type
    const getAvailableMediaTypes = (): MediaType[] => {
        if (listId === 'watched' || listId === 'ratings' || listId === 'bucketlist') {
            return ['movie', 'tv', 'episode', 'game'];
        }
        if (listId === 'favourites') {
            return ['movie', 'tv', 'episode', 'game', 'person'];
        }
        return ['movie', 'tv', 'episode', 'game', 'person'];
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (over && active.id !== over.id) {
            updateListOrder(listId, {
                activeId: Number(active.id),
                overId: Number(over.id)
            });
        }
    };

    const handleMoveTo = (itemId: number, targetListId: string) => {
        moveItem(itemId, listId, targetListId);
        setMenuState(null);
    };

    const handleCopyTo = (item: any, targetListId: string) => {
        copyItem(item, targetListId);
        setMenuState(null);
    };

    // Logic to determine if we show raw order (manual) or filtered/sorted
    const isManualSort = list.filters.sort === 'manual';
    const ratingStatus = list.filters.ratingStatus || 'all';
    const hasActiveFilters = list.filters.mediaTypes.length > 0 || list.filters.userRating.length > 0 || (listId === 'watched' && ratingStatus !== 'all');

    // Counts for Watched list tabs (scoped to selected mediaTypes if any)
    const watchedScopedItems = listId === 'watched'
        ? (list.filters.mediaTypes.length > 0
            ? list.items.filter(item => list.filters.mediaTypes.includes(item.media_type))
            : list.items)
        : [];
    const watchedRatedCount = watchedScopedItems.filter(item => item.rating_user !== undefined).length;
    const watchedUnratedCount = watchedScopedItems.filter(item => item.rating_user === undefined).length;

    // If reordering is active, we MUST show manual order and NO filters check should theoretically be enforced 
    // or we only allow reorder if no filters active. 
    // Requirement: "Applying sort temporarily overrides manual order. Clearing sort restores manual order."
    // So if sort is NOT manual, we show sorted items.

    let displayedItems = list.items;

    // 1. Filter
    if (hasActiveFilters) {
        displayedItems = displayedItems.filter(item => {
            const { mediaTypes, userRating } = list.filters;

            if (mediaTypes.length > 0 && !mediaTypes.includes(item.media_type)) return false;

            if (listId === 'watched') {
                if (ratingStatus === 'rated' && item.rating_user === undefined) return false;
                if (ratingStatus === 'unrated' && item.rating_user !== undefined) return false;
            }

            if (userRating.length > 0) {
                const itemRating = item.rating_user || 0;
                const matches = userRating.some(r => Math.floor(itemRating) === r);
                if (!matches) return false;
            }
            return true;
        });
    }

    // 2. Sort
    if (!isManualSort) {
        displayedItems = [...displayedItems].sort((a, b) => {
            const { sort, sortDirection } = list.filters;
            let comparison = 0;

            switch (sort) {
                case 'rating_imdb':
                    comparison = (a.rating_imdb || 0) - (b.rating_imdb || 0);
                    break;
                case 'rating_user':
                    comparison = (a.rating_user || 0) - (b.rating_user || 0);
                    break;
                case 'popularity':
                    comparison = (a.rating_popcornmeter || 0) - (b.rating_popcornmeter || 0);
                    break;
                default: comparison = 0;
            }

            return sortDirection === 'asc' ? comparison : -comparison;
        });
    }

    const gridClass = () => {
        switch (list.viewMode) {
            case 'wide': return 'grid-cols-1 md:grid-cols-2 gap-4';
            case 'wide-3': return 'grid-cols-1 md:grid-cols-3 gap-4';
            case 'poster-6': return 'grid-cols-2 md:grid-cols-6 gap-3 md:gap-4'; // Mobile 2, Desktop 6
            case 'poster-7': return 'grid-cols-3 md:grid-cols-7 gap-3 md:gap-4'; // Mobile 3, Desktop 7
            // Legacy fallbacks
            case 'poster-2': return 'grid-cols-2 gap-3';
            case 'poster-3': return 'grid-cols-3 gap-3';
            case 'poster-4': return 'grid-cols-2 md:grid-cols-4 gap-4';
            case 'poster-5': return 'grid-cols-2 md:grid-cols-5 gap-4';
            default: return 'grid-cols-1 md:grid-cols-2';
        }
    };

    const showReorderToggle = listId === 'bucketlist' && !hasActiveFilters && isManualSort;

    return (
        <UserListLayout
            title={list.name}
            actionButton={
                <button
                    onClick={() => setIsImportModalOpen(true)}
                    className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20 active:scale-95"
                >
                    <Upload className="w-4 h-4" />
                    <span className="hidden sm:inline">Import from IMDb</span>
                    <span className="sm:hidden">Import</span>
                </button>
            }
        >
            {/* Controls */}
            <div className="flex flex-col gap-2 md:gap-4 mb-6">

                {/* 1. Media Switcher (Centered Tabs) */}
                <MediaSwitch
                    selectedTypes={list.filters.mediaTypes}
                    availableTypes={getAvailableMediaTypes()}
                    onChange={(types) => setListFilters(list.id, { mediaTypes: types })}
                />

                {/* 2. Action Bar: Filters (Left/Right?), Sort, View */}
                <div className="flex flex-wrap items-center justify-between gap-4 mt-2">
                    {/* Left: Watched Status Tabs OR Reorder Toggle */}
                    <div className="flex items-center gap-2">
                        {listId === 'watched' && !isReordering && (
                            <div className="inline-flex items-center bg-neutral-900 border border-neutral-800 rounded-lg p-1 gap-1">
                                {([
                                    { key: 'all', label: 'All', count: watchedScopedItems.length },
                                    { key: 'rated', label: 'Rated', count: watchedRatedCount },
                                    { key: 'unrated', label: 'Unrated', count: watchedUnratedCount },
                                ] as const).map(tab => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setListFilters(list.id, { ratingStatus: tab.key })}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                                            ratingStatus === tab.key
                                                ? tab.key === 'unrated'
                                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                                    : 'bg-white text-black'
                                                : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70 border border-transparent'
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`text-[10px] font-mono ${ratingStatus === tab.key && tab.key !== 'unrated' ? 'text-neutral-600' : 'text-neutral-500'}`}>
                                            {tab.count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                        {showReorderToggle && (
                            <button
                                onClick={() => setIsReordering(!isReordering)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${isReordering ? 'bg-white text-black' : 'bg-neutral-800 text-white hover:bg-neutral-700'}`}
                            >
                                {isReordering ? <Check className="w-4 h-4" /> : <GripHorizontal className="w-4 h-4" />}
                                {isReordering ? "Done" : "Reorder"}
                            </button>
                        )}
                    </div>

                    {/* Right: Filter Toggle, Sort, View */}
                    <div className="flex items-center gap-3 ml-auto">
                        {!isReordering && (
                            <>
                                <button
                                    onClick={() => setShowFilters(!showFilters)}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors border border-neutral-800 ${showFilters ? 'bg-white text-black border-white' : 'bg-neutral-900 hover:bg-neutral-800 text-white'}`}
                                >
                                    <Filter className="w-4 h-4" />
                                    <span className="text-sm font-medium">Filters</span>
                                </button>

                                <SortMenu
                                    filters={list.filters}
                                    onChange={(f) => setListFilters(list.id, f)}
                                />
                            </>
                        )}

                        <div className="bg-neutral-900 rounded-lg p-1 border border-neutral-800">
                            <ViewCycler
                                currentMode={list.viewMode}
                                onChange={(mode) => setListViewMode(list.id, mode)}
                            />
                        </div>
                    </div>
                </div>

                {showFilters && !isReordering && (
                    <FilterBar
                        filters={list.filters}
                        onChange={(f) => setListFilters(list.id, f)}
                    />
                )}
            </div>

            {/* Content */}
            {displayedItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 border border-dashed border-neutral-800 rounded-xl bg-neutral-900/50">
                    <p className="text-neutral-400">No items found.</p>
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={displayedItems.map(i => i.id)}
                        strategy={(list.viewMode === 'wide' || list.viewMode === 'wide-3') ? verticalListSortingStrategy : rectSortingStrategy}
                    >
                        <div className={`grid ${gridClass()}`}>
                            {displayedItems.map(item => {
                                // Action Menu Content
                                const actions = (
                                    <div className="relative">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const rect = e.currentTarget.getBoundingClientRect();
                                                if (menuState?.id === item.id) {
                                                    setMenuState(null);
                                                } else {
                                                    const windowWidth = window.innerWidth;
                                                    const isRightSide = rect.right > windowWidth / 2;

                                                    setMenuState({
                                                        id: item.id,
                                                        top: rect.bottom + 8,
                                                        right: isRightSide ? windowWidth - rect.right : undefined,
                                                        left: isRightSide ? undefined : rect.left
                                                    });
                                                }
                                            }}
                                            className="p-1.5 rounded-full hover:bg-black/50 text-white/70 hover:text-white transition-colors"
                                        >
                                            <MoreVertical className="w-5 h-5" />
                                        </button>


                                    </div>
                                );

                                return (
                                    <SortableItem
                                        key={item.id}
                                        id={item.id}
                                        enabled={isReordering}
                                        zIndex={menuState?.id === item.id ? 40 : undefined}
                                    >
                                        <div className={isReordering ? "pointer-events-none select-none" : ""}>
                                            {/* When reordering, clicking inside card shouldn't trigger nav */}
                                            {(list.viewMode === 'wide' || list.viewMode === 'wide-3') ? (
                                                <WideCard
                                                    item={item}
                                                    actions={actions}
                                                    variant={list.viewMode === 'wide-3' ? 'compact' : 'standard'}
                                                />
                                            ) : (
                                                <PosterCard item={item} actions={actions} />
                                            )}
                                        </div>
                                    </SortableItem>
                                );
                            })}
                        </div>
                    </SortableContext>
                </DndContext>
            )}

            {/* Portal Action Menu */}
            {mounted && menuState && createPortal(
                <>
                    <div className="fixed inset-0 z-50 bg-transparent" onClick={() => setMenuState(null)} />
                    <div
                        className="fixed z-50 w-48 bg-neutral-900 border border-neutral-800 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100"
                        style={{
                            top: menuState.top,
                            right: menuState.right,
                            left: menuState.left
                        }}
                    >
                        <div className="p-1">
                            <div className="px-2 py-1.5 text-xs font-semibold text-neutral-500 uppercase">Move to...</div>
                            {lists.filter(l => l.id !== listId && l.type !== 'system').map(l => (
                                <button
                                    key={l.id}
                                    onClick={() => handleMoveTo(menuState.id, l.id)}
                                    className="flex items-center w-full px-2 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800 rounded"
                                >
                                    <FolderInput className="w-3.5 h-3.5 mr-2" />
                                    {l.name}
                                </button>
                            ))}
                            <div className="my-1 border-t border-neutral-800" />
                            <div className="px-2 py-1.5 text-xs font-semibold text-neutral-500 uppercase">Copy to...</div>
                            {lists.filter(l => l.id !== listId).map(l => (
                                <button
                                    key={l.id}
                                    onClick={() => handleCopyTo(list.items.find(i => i.id === menuState.id), l.id)}
                                    className="flex items-center w-full px-2 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800 rounded"
                                >
                                    <CopyPlus className="w-3.5 h-3.5 mr-2" />
                                    {l.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </>,
                document.body
            )}

            <ImdbImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                defaultListId={listId}
            />
        </UserListLayout>
    );
}
