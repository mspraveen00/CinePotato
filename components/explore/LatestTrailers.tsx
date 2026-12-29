'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, MoreHorizontal, ChevronLeft, ChevronRight, Bookmark, Heart, ExternalLink, Share2, Check } from 'lucide-react';
import { TrailerItem, TrailerTabKey, ALL_TRAILER_TABS, MOVIE_TRAILER_TABS, TV_TRAILER_TABS } from '@/types/trailers';
import TrailerModal from '@/components/title/TrailerModal';
import { useUserLists } from '@/lib/store/user-lists-store';
import { cn } from '@/lib/utils';

interface LatestTrailersProps {
    initialTrailers?: TrailerItem[];
    mediaType?: 'all' | 'movie' | 'tv';
    initialTab?: TrailerTabKey;
    className?: string;
}

export function LatestTrailers({
    initialTrailers = [],
    mediaType = 'movie',
    initialTab = 'popular',
    className,
}: LatestTrailersProps) {
    const tabs =
        mediaType === 'all'
            ? ALL_TRAILER_TABS
            : mediaType === 'tv'
              ? TV_TRAILER_TABS
              : MOVIE_TRAILER_TABS;

    const [activeTab, setActiveTab] = useState<TrailerTabKey>(initialTab);
    const [tabData, setTabData] = useState<Record<string, TrailerItem[]>>({
        [initialTab]: initialTrailers,
    });
    const [isLoading, setIsLoading] = useState(false);
    const [hoveredTrailer, setHoveredTrailer] = useState<TrailerItem | null>(
        initialTrailers.length > 0 ? initialTrailers[0] : null
    );

    // Modal state
    const [selectedTrailer, setSelectedTrailer] = useState<TrailerItem | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Options dropdown state
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Horizontal scroll container ref
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const { copyItem } = useUserLists();

    const currentItems = tabData[activeTab] || [];

    // Reset when mediaType or initialTrailers changes
    useEffect(() => {
        setActiveTab('popular');
        setTabData({
            popular: initialTrailers,
        });
        if (initialTrailers.length > 0) {
            setHoveredTrailer(initialTrailers[0]);
        }
    }, [mediaType, initialTrailers]);

    // Close menu on click outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setActiveMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Set first item as ambient backdrop when tab changes
    useEffect(() => {
        if (currentItems.length > 0) {
            setHoveredTrailer(currentItems[0]);
        }
    }, [activeTab, currentItems]);

    // Fetch tab data when tab changes and not cached
    const handleTabChange = useCallback(
        async (tab: TrailerTabKey) => {
            setActiveTab(tab);
            if (tabData[tab]?.length > 0) {
                return;
            }

            setIsLoading(true);
            try {
                const res = await fetch(`/api/trailers?type=${mediaType}&tab=${tab}`);
                if (!res.ok) throw new Error('Failed to fetch');
                const data: TrailerItem[] = await res.json();
                setTabData((prev) => ({ ...prev, [tab]: data }));
            } catch (err) {
                console.error('Failed to load trailers for tab:', tab, err);
            } finally {
                setIsLoading(false);
            }
        },
        [tabData, mediaType]
    );

    const scroll = (direction: 'left' | 'right') => {
        if (!scrollContainerRef.current) return;
        const scrollAmount = direction === 'left' ? -650 : 650;
        scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    };

    const handlePlayTrailer = (item: TrailerItem) => {
        setSelectedTrailer(item);
        setIsModalOpen(true);
    };

    const handleAddToBucketlist = (e: React.MouseEvent, item: TrailerItem) => {
        e.stopPropagation();
        setActiveMenuId(null);
        copyItem(
            {
                id: Number(item.id),
                title: item.title,
                poster_path: item.backdropUrl,
                backdrop_path: item.backdropUrl,
                media_type: item.mediaType,
                added_at: Date.now(),
            },
            'bucketlist'
        );
    };

    const handleAddToFavourites = (e: React.MouseEvent, item: TrailerItem) => {
        e.stopPropagation();
        setActiveMenuId(null);
        copyItem(
            {
                id: Number(item.id),
                title: item.title,
                poster_path: item.backdropUrl,
                backdrop_path: item.backdropUrl,
                media_type: item.mediaType,
                added_at: Date.now(),
            },
            'favourites'
        );
    };

    const handleCopyLink = (e: React.MouseEvent, item: TrailerItem) => {
        e.stopPropagation();
        const url = `${window.location.origin}/${item.mediaType}/${item.id}`;
        navigator.clipboard.writeText(url);
        const itemKey = `${item.mediaType}-${item.id}`;
        setCopiedId(itemKey);
        setTimeout(() => setCopiedId(null), 2000);
        setActiveMenuId(null);
    };

    const ambientBackdrop = hoveredTrailer?.backdropUrl || currentItems[0]?.backdropUrl || '';

    return (
        <section
            className={cn(
                'relative w-full overflow-hidden bg-neutral-900/40 border border-neutral-800/80 py-7 my-4 transition-colors duration-500 rounded-none md:rounded-2xl',
                className
            )}
        >
            {/* Subtle, Moody Ambient Blurred Backdrop */}
            {ambientBackdrop && (
                <div
                    key={ambientBackdrop}
                    className="absolute inset-0 bg-cover bg-center transition-all duration-700 ease-out opacity-15 filter blur-[6px] scale-105 pointer-events-none"
                    style={{ backgroundImage: `url(${ambientBackdrop})` }}
                />
            )}
            {/* Dark gradient overlays so it seamlessly stays dark */}
            <div className="absolute inset-0 bg-gradient-to-r from-black via-neutral-950/80 to-black pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/70 pointer-events-none" />

            <div className="relative z-10 flex flex-col gap-5">
                {/* Header: Title + Pill Tabs */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 px-4 md:px-8">
                    <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight flex-shrink-0">
                        Latest Trailers
                    </h2>

                    {/* Clean Dark Pill Switcher matching CinePotato aesthetic */}
                    <div className="relative inline-flex items-center rounded-full bg-neutral-900/90 p-1 border border-white/10 backdrop-blur-md max-w-full overflow-x-auto scrollbar-none">
                        {tabs.map((tab) => {
                            const isActive = activeTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    onClick={() => handleTabChange(tab.key)}
                                    className={cn(
                                        'relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1.5 text-xs md:text-sm font-medium transition-all duration-200 cursor-pointer',
                                        isActive
                                            ? 'text-black'
                                            : 'text-neutral-400 hover:text-white hover:bg-white/5'
                                    )}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId={`activeTrailerTab-${mediaType}`}
                                            className="absolute inset-0 z-[-1] rounded-full bg-white shadow-sm"
                                            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                        />
                                    )}
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Horizontal Carousel Area with Navigation Chevrons */}
                <div className="relative group/carousel">
                    {/* Left Scroll Chevron Button */}
                    <button
                        onClick={() => scroll('left')}
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                        aria-label="Scroll left"
                    >
                        <ChevronLeft size={22} />
                    </button>

                    {/* Right Scroll Chevron Button */}
                    <button
                        onClick={() => scroll('right')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                        aria-label="Scroll right"
                    >
                        <ChevronRight size={22} />
                    </button>

                    {/* Scrolling Track */}
                    <div
                        ref={scrollContainerRef}
                        className="flex gap-4 md:gap-5 overflow-x-auto py-2 snap-x snap-mandatory scroll-smooth scroll-pl-4 md:scroll-pl-8"
                    >
                        {isLoading ? (
                            // Loading Skeletons
                            Array.from({ length: 5 }).map((_, i) => (
                                <div
                                    key={i}
                                    className={cn(
                                        'w-[280px] md:w-[330px] flex-shrink-0 flex flex-col gap-3 animate-pulse',
                                        i === 0 && 'ml-4 md:ml-8',
                                        i === 4 && 'mr-4 md:mr-8'
                                    )}
                                >
                                    <div className="aspect-[16/9] w-full rounded-xl bg-neutral-800/60 border border-neutral-800" />
                                    <div className="h-4 w-3/4 mx-auto rounded bg-neutral-800" />
                                    <div className="h-3 w-1/2 mx-auto rounded bg-neutral-800/50" />
                                </div>
                            ))
                        ) : currentItems.length > 0 ? (
                            currentItems.map((item, index) => {
                                const itemKey = `${item.mediaType}-${item.id}`;
                                return (
                                <div
                                    key={itemKey}
                                    onMouseEnter={() => setHoveredTrailer(item)}
                                    className={cn(
                                        'snap-start w-[280px] md:w-[330px] flex-shrink-0 flex flex-col group/card cursor-pointer',
                                        index === 0 && 'ml-4 md:ml-8',
                                        index === currentItems.length - 1 && 'mr-4 md:mr-8'
                                    )}
                                    onClick={() => handlePlayTrailer(item)}
                                >
                                    {/* Thumbnail Container */}
                                    <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 hover:border-neutral-700 shadow-md transition-all duration-300">
                                        <img
                                            src={item.backdropUrl}
                                            alt={item.title}
                                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-105"
                                            loading="lazy"
                                        />

                                        {/* Subtle Dark Vignette Overlay */}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30 group-hover/card:from-black/50 transition-colors" />

                                        {/* Centered Circular Play Button (visible on hover) */}
                                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover/card:opacity-100 transition-opacity duration-300">
                                            <div className="w-13 h-13 md:w-15 md:h-15 rounded-full bg-white text-black border border-white flex items-center justify-center transition-transform duration-300 scale-90 group-hover/card:scale-100 shadow-2xl">
                                                <Play size={22} className="fill-current translate-x-0.5" />
                                            </div>
                                        </div>

                                        {/* Top-Right More Options Button */}
                                        <div
                                            className="absolute top-2.5 right-2.5 z-20"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setActiveMenuId(activeMenuId === itemKey ? null : itemKey);
                                                }}
                                                className="w-8 h-8 rounded-full bg-black/60 hover:bg-neutral-800 text-neutral-300 hover:text-white flex items-center justify-center transition-colors shadow-md backdrop-blur-sm border border-white/10 cursor-pointer"
                                                title="More options"
                                            >
                                                <MoreHorizontal size={18} />
                                            </button>

                                            {/* Dropdown Menu */}
                                            <AnimatePresence>
                                                {activeMenuId === itemKey && (
                                                    <motion.div
                                                        ref={menuRef}
                                                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                                                        transition={{ duration: 0.15 }}
                                                        className="absolute right-0 mt-2 w-48 rounded-xl bg-neutral-900/95 backdrop-blur-md border border-neutral-800 shadow-2xl py-1 z-30 overflow-hidden text-left"
                                                    >
                                                        <button
                                                            onClick={() => {
                                                                setActiveMenuId(null);
                                                                handlePlayTrailer(item);
                                                            }}
                                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs md:text-sm text-neutral-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            <Play size={14} />
                                                            <span>Play Trailer</span>
                                                        </button>

                                                        <Link
                                                            href={`/${item.mediaType}/${item.id}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs md:text-sm text-neutral-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            <ExternalLink size={14} />
                                                            <span>View Details</span>
                                                        </Link>

                                                        <button
                                                            onClick={(e) => handleAddToBucketlist(e, item)}
                                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs md:text-sm text-neutral-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            <Bookmark size={14} />
                                                            <span>Add to Bucketlist</span>
                                                        </button>

                                                        <button
                                                            onClick={(e) => handleAddToFavourites(e, item)}
                                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs md:text-sm text-neutral-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            <Heart size={14} />
                                                            <span>Add to Favourites</span>
                                                        </button>

                                                        <div className="my-1 border-t border-neutral-800" />

                                                        <button
                                                            onClick={(e) => handleCopyLink(e, item)}
                                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs md:text-sm text-neutral-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            {copiedId === itemKey ? (
                                                                <>
                                                                    <Check size={14} className="text-emerald-400" />
                                                                    <span className="text-emerald-400">Copied Link!</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Share2 size={14} />
                                                                    <span>Copy Link</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>

                                    {/* Title & Subtitle Below Thumbnail */}
                                    <div className="mt-2.5 flex flex-col items-center text-center px-1">
                                        <h3 className="text-sm md:text-base font-semibold text-white group-hover/card:text-blue-400 transition-colors line-clamp-1">
                                            {item.title}
                                        </h3>
                                        <p className="mt-0.5 text-xs md:text-sm text-neutral-400 line-clamp-1 font-normal">
                                            {item.subtitle}
                                        </p>
                                    </div>
                                </div>
                                );
                            })
                        ) : (
                            <div className="py-12 text-center w-full text-neutral-400 text-sm">
                                No trailers available in this category at the moment.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Video Player Modal */}
            {selectedTrailer && (
                <TrailerModal
                    isOpen={isModalOpen}
                    onClose={() => {
                        setIsModalOpen(false);
                        setSelectedTrailer(null);
                    }}
                    trailers={selectedTrailer.trailers}
                    title={selectedTrailer.title}
                />
            )}
        </section>
    );
}
