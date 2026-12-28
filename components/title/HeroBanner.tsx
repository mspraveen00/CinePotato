'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import { MoreVertical, Star, Play, ArrowLeft, Eye, EyeOff, Heart, Bookmark, ListPlus, Check, Plus, Link2 } from 'lucide-react';
import Link from 'next/link';
import { HeroBannerProps } from '@/types/title';
import { cn } from '@/lib/utils';
import { getResizedImage } from '@/lib/image-utils';
import { IMDbIcon, TMDBLogo, MetacriticIcon, RottenTomatoesIcon, IGDBIcon } from '@/components/user/RatingIcons';
import BackdropGallery from './BackdropGallery';
import TrailerModal from './TrailerModal';
import { useUserLists, MediaType } from '@/lib/store/user-lists-store';
import RatingModal, { getRatingTier } from '@/components/rating/RatingModal';

export default function HeroBanner({ titleDetail }: HeroBannerProps) {
    const {
        id,
        title,
        overview,
        backdropImages,
        posterPath,
        releaseYear,
        runtime,
        genres,
        rating,
        logos,
        posters,
        omdbRatings,
        imdbId,
        mediaType,
        trailers,
        certification,
        tagline,
        seriesId,
        seriesTitle,
        seasonNumber,
        episodeNumber,
        seasonName,
        tmdbUrl,
    } = titleDetail;

    // Helper function to generate Rotten Tomatoes URL
    const getRottenTomatoesUrl = (titleStr: string, type?: 'movie' | 'tv' | 'game' | 'person' | 'episode') => {
        // Remove years in parentheses if they exist at the end e.g. "Title (2024)"
        let cleanTitle = titleStr.replace(/\(\d{4}\)$/, '').trim();

        const slug = cleanTitle
            .toLowerCase()
            .replace(/['.:&]/g, '') // remove specific special chars
            .replace(/[^a-z0-9]+/g, '_') // replace spaces and other non-alphanumeric with underscore
            .replace(/^_+|_+$/g, ''); // trim underscores

        const pathPrefix = (type === 'tv' || type === 'episode') ? 'tv' : 'm';
        return `https://www.rottentomatoes.com/${pathPrefix}/${slug}`;
    };

    const [logoIndex, setLogoIndex] = useState(0);
    const hasLogos = logos && logos.length > 0;
    const currentLogo = hasLogos ? logos[logoIndex] : undefined;

    const handleLogoDoubleClick = () => {
        if (logos && logos.length > 1) {
            setLogoIndex((prev) => (prev + 1) % logos.length);
        }
    };

    const [posterIndex, setPosterIndex] = useState(0);
    const hasPosters = posters && posters.length > 0;
    const currentPoster = hasPosters ? posters[posterIndex] : posterPath;

    const handlePosterDoubleClick = () => {
        if (posters && posters.length > 1) {
            setPosterIndex((prev) => (prev + 1) % posters.length);
        }
    };

    // User Rating, Watched & Lists State Integration
    const {
        lists,
        createList,
        copyItem,
        removeItemFromList,
        getUserRating,
        setUserRating,
        removeUserRating,
        isWatched,
        markAsWatched,
        unmarkAsWatched
    } = useUserLists();
    const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
    const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
    const [showCustomListsSubmenu, setShowCustomListsSubmenu] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const moreMenuRef = useRef<HTMLDivElement | null>(null);

    const resolvedMediaType: MediaType = mediaType === 'game' ? 'game' : (mediaType || 'movie');
    const numId = typeof id === 'string' ? parseInt(id, 10) : id;
    const userRating = getUserRating(id, resolvedMediaType);
    const titleIsWatched = isWatched(id, resolvedMediaType);
    const userRatingTier = userRating !== undefined ? getRatingTier(userRating) : null;

    const customLists = lists.filter(l => l.type === 'custom');
    const isInList = (listId: string) => {
        const list = lists.find(l => l.id === listId);
        return Boolean(list?.items.some(i => (i.id === numId || String(i.id) === String(id)) && (!i.media_type || i.media_type === resolvedMediaType)));
    };
    const isFavourite = isInList('favourites');
    const isInBucketList = isInList('bucketlist');

    const buildUserListItem = () => ({
        id,
        title: mediaType === 'episode' && seriesTitle
            ? `${seriesTitle}: S${seasonNumber}E${episodeNumber} - ${title}`
            : title,
        poster_path: posterPath,
        backdrop_path: backdropImages?.[0],
        media_type: resolvedMediaType,
        release_year: releaseYear,
        runtime_or_episodes: runtime,
        rating_imdb: omdbRatings?.imdb ? parseFloat(omdbRatings.imdb) : undefined,
        rating_tmdb: rating,
        genres,
        custom_href: mediaType === 'episode' && seriesId && seasonNumber && episodeNumber
            ? `/tv/${seriesId}/season/${seasonNumber}/episode/${episodeNumber}`
            : undefined
    });

    const toggleListMembership = (listId: string) => {
        if (isInList(listId)) {
            removeItemFromList(id, listId, resolvedMediaType);
        } else {
            const input = buildUserListItem();
            copyItem({
                ...input,
                id: numId,
                poster_path: input.poster_path || '',
                media_type: resolvedMediaType,
                rating_user: userRating,
                watched: titleIsWatched || undefined,
                added_at: Date.now()
            }, listId);
        }
    };

    const handleToggleWatched = () => {
        if (titleIsWatched) {
            if (userRating !== undefined) {
                const confirmed = window.confirm(`Remove "${title}" from Watched? This will also remove your ${userRating.toFixed(1)} rating.`);
                if (!confirmed) return;
            }
            unmarkAsWatched(id, resolvedMediaType);
        } else {
            markAsWatched(buildUserListItem());
        }
        setIsMoreMenuOpen(false);
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 1800);
        } catch {
            // Fallback silently if clipboard unavailable
        }
    };

    // Close More menu on outside click or Escape
    useEffect(() => {
        if (!isMoreMenuOpen) return;

        const handleOutsideClick = (e: MouseEvent) => {
            if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
                setIsMoreMenuOpen(false);
                setShowCustomListsSubmenu(false);
            }
        };
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsMoreMenuOpen(false);
                setShowCustomListsSubmenu(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('keydown', handleEscape);
        };
    }, [isMoreMenuOpen]);

    // Trailer Modal State
    const [isTrailerOpen, setIsTrailerOpen] = useState(false);
    const hasTrailers = trailers && trailers.length > 0;

    // Embla Carousel
    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
    const [selectedIndex, setSelectedIndex] = useState(0);

    const onSelect = useCallback(() => {
        if (!emblaApi) return;
        setSelectedIndex(emblaApi.selectedScrollSnap());
    }, [emblaApi]);

    useEffect(() => {
        if (!emblaApi) return;
        emblaApi.on('select', onSelect);
    }, [emblaApi, onSelect]);

    // Gallery State & Browser History Management
    const [isGalleryOpen, setIsGalleryOpen] = useState(false);

    const openGallery = useCallback(() => {
        setIsGalleryOpen(true);
        window.history.pushState({ galleryOpen: true }, '', '#gallery');
    }, []);

    const closeGallery = useCallback(() => {
        // If the hash is #gallery, hit back to remove it and trigger popstate
        if (window.location.hash === '#gallery') {
            window.history.back();
        } else {
            setIsGalleryOpen(false);
        }
    }, []);

    useEffect(() => {
        const handlePopState = () => {
            // When URL changes (e.g., user hits back), if no #gallery hash, close gallery
            if (window.location.hash !== '#gallery') {
                setIsGalleryOpen(false);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // Keyboard navigation for backdrops (Left/Right Arrow keys)
    useEffect(() => {
        if (!emblaApi || !backdropImages || backdropImages.length <= 1) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore if modifier keys are pressed (e.g. Alt+Left for browser navigation)
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

            // Don't intercept when modal or full gallery is open
            if (isGalleryOpen || isRatingModalOpen) return;

            // Don't intercept if an interactive modal/dialog is present
            if (document.querySelector('[role="dialog"]')) return;

            // Ignore when typing in input/textarea/select/editable elements
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable ||
                    target.closest('input, textarea, select, [contenteditable="true"]'))
            ) {
                return;
            }

            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                emblaApi.scrollPrev();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                emblaApi.scrollNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [emblaApi, backdropImages, isGalleryOpen, isRatingModalOpen]);

    // Scroll Animations
    const { scrollY } = useScroll();

    // Smooth 250-350ms feel for collapse
    const headerOpacity = useTransform(scrollY, [0, 250], [0, 1]);
    const headerY = useTransform(scrollY, [0, 250], [-20, 0]);

    const bannerOpacity = useTransform(scrollY, [0, 350], [1, 0.3]);
    const bannerScale = useTransform(scrollY, [0, 350], [1, 1.05]);
    const bannerY = useTransform(scrollY, [0, 350], [0, 100]); // Parallax effect

    const posterScale = useTransform(scrollY, [0, 250], [1, 0.6]);
    const posterY = useTransform(scrollY, [0, 250], [0, -80]);
    const posterOpacity = useTransform(scrollY, [200, 300], [1, 0]);

    const contentOpacity = useTransform(scrollY, [0, 150], [1, 0]);
    const contentY = useTransform(scrollY, [0, 150], [0, -20]);

    return (
        <div className="relative w-full h-[100svh] md:h-[100dvh] overflow-hidden bg-black">
            {/* Top-left Back Navigation for Episodes */}
            {mediaType === 'episode' && seriesId && seasonNumber && (
                <motion.div
                    className="absolute top-4 left-4 md:top-6 md:left-6 z-40"
                    style={{ opacity: contentOpacity, y: contentY }}
                >
                    <Link
                        href={`/tv/${seriesId}/season/${seasonNumber}`}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-neutral-300 hover:text-white hover:bg-black/80 hover:border-white/20 transition-all pointer-events-auto shadow-lg group"
                    >
                        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                        <span className="text-xs sm:text-sm font-medium">Season {seasonNumber}</span>
                    </Link>
                </motion.div>
            )}

            {/* Context Menu / 3-Dots */}
            <motion.div
                ref={moreMenuRef}
                className="absolute top-4 right-4 md:top-6 md:right-6 z-40"
                style={{ opacity: contentOpacity, y: contentY }}
            >
                <button
                    onClick={() => {
                        setIsMoreMenuOpen(prev => !prev);
                        if (isMoreMenuOpen) setShowCustomListsSubmenu(false);
                    }}
                    className={cn(
                        "flex items-center justify-center w-10 h-10 rounded-full bg-neutral-800/50 backdrop-blur-md border border-neutral-600/50 text-white hover:bg-neutral-700/80 hover:border-neutral-500 transition-all pointer-events-auto cursor-pointer",
                        isMoreMenuOpen && "bg-neutral-700/90 border-neutral-400"
                    )}
                    title="More Options"
                    aria-expanded={isMoreMenuOpen}
                    aria-haspopup="menu"
                >
                    <MoreVertical size={20} className="hover:text-primary transition-colors" />
                </button>

                <AnimatePresence>
                    {isMoreMenuOpen && (
                        <motion.div
                            role="menu"
                            initial={{ opacity: 0, scale: 0.95, y: -6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -6 }}
                            transition={{ duration: 0.14 }}
                            className="absolute right-0 mt-2 w-60 rounded-2xl bg-neutral-950/95 backdrop-blur-xl border border-neutral-800 shadow-[0_16px_48px_rgba(0,0,0,0.85)] overflow-hidden pointer-events-auto p-1.5"
                        >
                            {/* Watched Toggle */}
                            <button
                                role="menuitem"
                                onClick={handleToggleWatched}
                                className={cn(
                                    "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer",
                                    titleIsWatched
                                        ? "text-emerald-300 hover:bg-emerald-500/15"
                                        : "text-neutral-200 hover:bg-neutral-800/80"
                                )}
                            >
                                <span className="flex items-center gap-2.5">
                                    {titleIsWatched ? (
                                        <EyeOff size={16} className="text-emerald-400 shrink-0" />
                                    ) : (
                                        <Eye size={16} className="text-emerald-400 shrink-0" />
                                    )}
                                    <span>{titleIsWatched ? 'Remove from Watched' : 'Mark as Watched'}</span>
                                </span>
                                {titleIsWatched && <Check size={14} className="text-emerald-400 shrink-0" />}
                            </button>

                            {/* Rate / Edit Rating */}
                            <button
                                role="menuitem"
                                onClick={() => {
                                    setIsMoreMenuOpen(false);
                                    setIsRatingModalOpen(true);
                                }}
                                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-200 hover:bg-neutral-800/80 transition-colors cursor-pointer"
                            >
                                <span className="flex items-center gap-2.5">
                                    <Star size={16} className={cn("text-amber-400 shrink-0", userRating !== undefined && "fill-amber-400")} />
                                    <span>{userRating !== undefined ? `Edit Rating (${userRating.toFixed(1)})` : 'Rate Title'}</span>
                                </span>
                            </button>

                            <div className="my-1 border-t border-neutral-800/80" />

                            {/* Favourites */}
                            <button
                                role="menuitem"
                                onClick={() => toggleListMembership('favourites')}
                                className={cn(
                                    "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer",
                                    isFavourite
                                        ? "text-rose-300 hover:bg-rose-500/15"
                                        : "text-neutral-200 hover:bg-neutral-800/80"
                                )}
                            >
                                <span className="flex items-center gap-2.5">
                                    <Heart size={16} className={cn("shrink-0", isFavourite ? "text-rose-400 fill-rose-400" : "text-neutral-400")} />
                                    <span>{isFavourite ? 'In Favourites' : 'Add to Favourites'}</span>
                                </span>
                                {isFavourite && <Check size={14} className="text-rose-400 shrink-0" />}
                            </button>

                            {/* BucketList */}
                            <button
                                role="menuitem"
                                onClick={() => toggleListMembership('bucketlist')}
                                className={cn(
                                    "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer",
                                    isInBucketList
                                        ? "text-sky-300 hover:bg-sky-500/15"
                                        : "text-neutral-200 hover:bg-neutral-800/80"
                                )}
                            >
                                <span className="flex items-center gap-2.5">
                                    <Bookmark size={16} className={cn("shrink-0", isInBucketList ? "text-sky-400 fill-sky-400" : "text-neutral-400")} />
                                    <span>{isInBucketList ? 'In BucketList' : 'Add to BucketList'}</span>
                                </span>
                                {isInBucketList && <Check size={14} className="text-sky-400 shrink-0" />}
                            </button>

                            {/* Add to Custom List (Expandable) */}
                            <button
                                role="menuitem"
                                onClick={() => setShowCustomListsSubmenu(prev => !prev)}
                                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-200 hover:bg-neutral-800/80 transition-colors cursor-pointer"
                            >
                                <span className="flex items-center gap-2.5">
                                    <ListPlus size={16} className="text-neutral-400 shrink-0" />
                                    <span>Add to list...</span>
                                </span>
                                <span className="text-[11px] text-neutral-500">{showCustomListsSubmenu ? '−' : '+'}</span>
                            </button>

                            {showCustomListsSubmenu && (
                                <div className="mx-1 mb-1 pl-3 pr-1 py-1 border-l border-neutral-800 space-y-0.5 max-h-40 overflow-y-auto">
                                    {customLists.length === 0 ? (
                                        <p className="px-2 py-1 text-xs text-neutral-500">No custom lists yet</p>
                                    ) : (
                                        customLists.map(customList => {
                                            const inCustom = isInList(customList.id);
                                            return (
                                                <button
                                                    key={customList.id}
                                                    onClick={() => toggleListMembership(customList.id)}
                                                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-neutral-300 hover:bg-neutral-800/80 hover:text-white transition-colors cursor-pointer"
                                                >
                                                    <span className="truncate">{customList.name}</span>
                                                    {inCustom && <Check size={13} className="text-emerald-400 shrink-0" />}
                                                </button>
                                            );
                                        })
                                    )}
                                    <button
                                        onClick={() => {
                                            const name = window.prompt("Enter new list name:");
                                            if (name?.trim()) {
                                                createList(name.trim());
                                            }
                                        }}
                                        className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                    >
                                        <Plus size={13} />
                                        <span>New list</span>
                                    </button>
                                </div>
                            )}

                            <div className="my-1 border-t border-neutral-800/80" />

                            {/* Copy Link */}
                            <button
                                role="menuitem"
                                onClick={handleCopyLink}
                                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-200 hover:bg-neutral-800/80 transition-colors cursor-pointer"
                            >
                                {linkCopied ? (
                                    <Check size={16} className="text-emerald-400 shrink-0" />
                                ) : (
                                    <Link2 size={16} className="text-neutral-400 shrink-0" />
                                )}
                                <span>{linkCopied ? 'Link copied!' : 'Copy link'}</span>
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>

            {/* Sticky Header (Hidden initially) */}
            <motion.div
                style={{ opacity: headerOpacity, y: headerY }}
                className="fixed top-0 left-0 right-0 z-50 bg-black/90 backdrop-blur-md border-b border-neutral-800 px-4 py-3 flex items-center justify-between"
            >
                <div className="container mx-auto flex items-center justify-between gap-4">
                    {mediaType === 'episode' && seriesId && seasonNumber ? (
                        <Link
                            href={`/tv/${seriesId}/season/${seasonNumber}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-neutral-300 hover:text-white bg-white/10 hover:bg-white/20 transition-all pointer-events-auto shrink-0"
                            title={`Back to Season ${seasonNumber}`}
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span className="hidden sm:inline text-xs font-medium">Season {seasonNumber}</span>
                        </Link>
                    ) : (
                        <div className="w-8 shrink-0" />
                    )}

                    <div className="flex items-center justify-center gap-3 truncate">
                        {currentLogo ? (
                            <div className="flex items-center gap-2.5 truncate">
                                <div
                                    className="relative h-8 w-28 sm:w-32 select-none cursor-pointer pointer-events-auto shrink-0"
                                    onDoubleClick={handleLogoDoubleClick}
                                >
                                    <img
                                        src={getResizedImage(currentLogo, "logo")}
                                        alt={title}
                                        className="w-full h-full object-contain object-center"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                {mediaType === 'episode' && (
                                    <span className="text-xs sm:text-sm font-semibold text-neutral-300 truncate max-w-[200px] sm:max-w-[320px]">
                                        • S{seasonNumber}E{episodeNumber}: {title}
                                    </span>
                                )}
                            </div>
                        ) : (
                            <h2 className="text-sm sm:text-lg font-bold text-white truncate max-w-[260px] sm:max-w-md">
                                {mediaType === 'episode' && seriesTitle
                                    ? `${seriesTitle} - S${seasonNumber}E${episodeNumber}: ${title}`
                                    : title}
                            </h2>
                        )}
                    </div>

                    <div className="w-8 shrink-0" />
                </div>
            </motion.div>


            {/* Backdrop Carousel */}
            <motion.div
                className="absolute inset-x-0 top-0 h-[80%] md:h-[90%] z-0 select-none cursor-pointer pointer-events-auto"
                style={{ opacity: bannerOpacity, y: bannerY }}
                onDoubleClick={openGallery}
            >
                <div className="overflow-hidden h-full w-full" ref={emblaRef}>
                    <div className="flex h-full w-full touch-pan-y">
                        {backdropImages.map((src, index) => (
                            <div key={index} className="relative flex-[0_0_100%] h-full w-full min-w-0 bg-black overflow-hidden mr-4">
                                <motion.div
                                    className="absolute inset-0 origin-center"
                                    style={{ scale: bannerScale }}
                                >
                                    <img
                                        src={getResizedImage(src, "fullscreen")}
                                        alt={`Backdrop ${index + 1}`}
                                        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-1000"
                                        loading={index === 0 ? "eager" : "lazy"}
                                        decoding={index === 0 ? "auto" : "async"}
                                        fetchPriority={index === 0 ? "high" : "auto"}
                                    />

                                    {/* Feathered bottom edge to seamlessly blend into the black background */}
                                    <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black to-transparent pointer-events-none" />
                                </motion.div>
                            </div>
                        ))}
                    </div>
                </div>
            </motion.div>

            {/* Carousel Dots */}
            {backdropImages.length > 1 && (
                <div className="absolute bottom-2 md:bottom-4 left-0 right-0 md:left-auto flex justify-center md:justify-end md:right-4 px-4 z-20 gap-1.5 md:gap-2">
                    {backdropImages.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => emblaApi && emblaApi.scrollTo(index)}
                            className={cn(
                                "w-1.5 h-1.5 md:w-2 md:h-2 rounded-full transition-all duration-300",
                                index === selectedIndex ? "bg-white w-4 md:w-6" : "bg-neutral-500 hover:bg-neutral-400"
                            )}
                            aria-label={`Go to slide ${index + 1}`}
                        />
                    ))}
                </div>
            )}

            {/* Content Container */}
            <div className="absolute inset-0 z-10 container mx-auto px-4 flex flex-col justify-end pb-6 md:pb-8 pointer-events-none">
                <div className="flex flex-row items-end gap-4 sm:gap-6 md:gap-12">

                    {/* Floating Poster */}
                    <motion.div
                        className="w-32 sm:w-40 md:w-64 aspect-[2/3] relative rounded-lg shadow-2xl shadow-black/50 overflow-hidden border border-neutral-700/50 flex-shrink-0 select-none cursor-pointer pointer-events-auto md:-mb-12"
                        style={{ scale: posterScale, y: posterY, opacity: posterOpacity }}
                        onDoubleClick={handlePosterDoubleClick}
                    >
                        <img
                            src={getResizedImage(currentPoster, "poster")}
                            alt={`${title} Poster`}
                            className="absolute inset-0 w-full h-full object-cover"
                            loading="lazy"
                            decoding="async"
                        />
                    </motion.div>

                    {/* Metadata & Actions */}
                    <motion.div
                        className="flex-1 min-w-0 space-y-2 md:space-y-6 w-full"
                        style={{ opacity: contentOpacity, y: contentY }}
                    >
                        {/* Title / Logo & Tagline Lockup */}
                        <div className="mb-3 md:mb-4 relative -top-3 md:top-0 w-fit max-w-full flex flex-col items-center">
                            {currentLogo ? (
                                <>
                                    <div
                                        className="relative h-14 sm:h-20 md:h-32 select-none cursor-pointer pointer-events-auto"
                                        onDoubleClick={handleLogoDoubleClick}
                                    >
                                        <img
                                            src={getResizedImage(currentLogo, "logo")}
                                            alt={title}
                                            className="h-full w-auto max-w-[190px] sm:max-w-[260px] md:max-w-[440px] object-contain object-center pointer-events-none"
                                            loading="eager"
                                            fetchPriority="high"
                                        />
                                    </div>
                                    {mediaType === 'episode' && (
                                        <div className="mt-2 text-center max-w-[280px] sm:max-w-[420px] md:max-w-xl">
                                            <span className="text-amber-500 font-mono font-bold text-xs sm:text-sm tracking-widest uppercase mr-2 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                                                S{seasonNumber} • E{episodeNumber}
                                            </span>
                                            <h1 className="text-lg sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight drop-shadow-xl inline">
                                                &ldquo;{title}&rdquo;
                                            </h1>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="text-center">
                                    {mediaType === 'episode' && seriesTitle && (
                                        <div className="flex items-center justify-center gap-2 text-neutral-400 text-xs sm:text-sm font-medium uppercase tracking-wider mb-1.5">
                                            <Link href={`/tv/${seriesId}`} className="hover:text-amber-400 transition-colors pointer-events-auto">
                                                {seriesTitle}
                                            </Link>
                                            <span>•</span>
                                            <Link href={`/tv/${seriesId}/season/${seasonNumber}`} className="hover:text-amber-400 transition-colors pointer-events-auto">
                                                Season {seasonNumber}
                                            </Link>
                                        </div>
                                    )}
                                    <h1 className="text-2xl sm:text-3xl md:text-6xl font-black text-white tracking-tight drop-shadow-xl mb-1 text-center">
                                        {mediaType === 'episode' ? (
                                            <>
                                                <span className="text-amber-500 font-mono text-xl sm:text-2xl md:text-5xl mr-2">
                                                    E{episodeNumber}.
                                                </span>
                                                {title}
                                            </>
                                        ) : (
                                            title
                                        )}
                                    </h1>
                                </div>
                            )}

                            {/* Tagline */}
                            {tagline && (
                                <p className="font-serif italic text-sm sm:text-base md:text-lg text-neutral-300/90 tracking-wide drop-shadow-md mt-1.5 md:mt-2 text-center max-w-[190px] sm:max-w-[260px] md:max-w-full leading-snug">
                                    &ldquo;{tagline}&rdquo;
                                </p>
                            )}
                        </div>

                        {/* Metadata Row */}
                        <div className="flex flex-wrap items-center gap-2 md:gap-4 text-xs sm:text-sm md:text-base font-medium text-neutral-300">
                            {/* Certification Badge */}
                            {certification && (
                                <>
                                    <span className="bg-neutral-800/80 backdrop-blur-sm px-2 py-0.5 md:py-1 rounded text-neutral-200 border border-neutral-500/60 font-semibold text-[10px] sm:text-xs md:text-sm tracking-wide">
                                        {certification}
                                    </span>
                                    <span className="w-1 h-1 bg-neutral-500 rounded-full" />
                                </>
                            )}
                            {/* Episode indicator if logo is used or not already showing */}
                            {mediaType === 'episode' && !currentLogo && (
                                <>
                                    <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-0.5 md:py-1 rounded font-mono font-bold text-[10px] sm:text-xs md:text-sm">
                                        S{seasonNumber} • E{episodeNumber}
                                    </span>
                                    <span className="w-1 h-1 bg-neutral-500 rounded-full" />
                                </>
                            )}
                            <span className="bg-neutral-800/80 backdrop-blur-sm px-2 py-1 rounded text-white border border-neutral-700">
                                {releaseYear}
                            </span>
                            <span className="w-1 h-1 bg-neutral-500 rounded-full" />
                            <span>{runtime}</span>
                            <span className="w-1 h-1 bg-neutral-500 rounded-full" />
                            <div className="flex gap-2">
                                {genres.slice(0, 3).map((g) => (
                                    <span key={g} className="text-neutral-200">{g}</span>
                                ))}
                            </div>
                            {/* Watch Trailer Button */}
                            {hasTrailers && (
                                <>
                                    <span className="w-1 h-1 bg-neutral-500 rounded-full" />
                                    <button
                                        onClick={() => setIsTrailerOpen(true)}
                                        className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm px-3 py-1 md:py-1.5 rounded-full text-white text-xs md:text-sm font-semibold transition-all duration-200 cursor-pointer group/trailer pointer-events-auto border border-white/10 hover:border-white/20"
                                        title="Watch Trailer"
                                    >
                                        <Play size={12} className="md:w-[14px] md:h-[14px] fill-current group-hover/trailer:scale-110 transition-transform" />
                                        <span>Trailer</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </motion.div>
                </div>

                {/* Ratings - Own row on mobile, aligned with metadata on desktop */}
                <motion.div
                    className="mt-3 md:mt-2 md:ml-[calc(theme(width.64)+theme(gap.12))]"
                    style={{ opacity: contentOpacity, y: contentY }}
                >
                    <div className="flex items-center gap-3 md:gap-4 bg-neutral-900/60 backdrop-blur-md border border-neutral-700/50 rounded-full px-3 md:px-4 py-1.5 md:py-2 w-fit mx-auto md:mx-0 pointer-events-auto">
                        {/* IMDb */}
                        {omdbRatings?.imdb && (
                            <a
                                href={imdbId ? `https://www.imdb.com/title/${imdbId}/` : undefined}
                                target="_blank" rel="noopener noreferrer"
                                className={cn("flex items-center gap-1 md:gap-2", imdbId && "hover:opacity-80 transition-opacity cursor-pointer")}
                                title="View on IMDb"
                            >
                                <IMDbIcon className="w-7 h-3.5 md:w-10 md:h-5" />
                                <span className="text-white font-semibold text-xs md:text-base">
                                    {omdbRatings.imdb}
                                </span>
                            </a>
                        )}

                        {/* Metacritic */}
                        {omdbRatings?.metacritic && (
                            <a
                                href={`https://www.metacritic.com/search/${encodeURIComponent(title)}/`}
                                target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1 md:gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                                title="Search on Metacritic"
                            >
                                <MetacriticIcon className="w-4 h-4 md:w-6 md:h-6" />
                                <span className="text-white font-semibold text-xs md:text-base">
                                    {omdbRatings.metacritic}
                                </span>
                            </a>
                        )}

                        {/* IGDB (games only) */}
                        {mediaType === 'game' && (
                            <a
                                href={`https://www.igdb.com/games/${encodeURIComponent(title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))}`}
                                target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1 md:gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                                title="View on IGDB"
                            >
                                <IGDBIcon className="w-10 h-4 md:w-14 md:h-5" />
                                <span className="text-white font-semibold text-xs md:text-base">
                                    {rating.toFixed(1)}
                                </span>
                            </a>
                        )}

                        {/* TMDB (always shown) */}
                        <a
                            href={tmdbUrl || (mediaType === 'episode' && seriesId && seasonNumber && episodeNumber
                                ? `https://www.themoviedb.org/tv/${seriesId}/season/${seasonNumber}/episode/${episodeNumber}`
                                : `https://www.themoviedb.org/${mediaType === 'game' ? 'movie' : (mediaType || 'movie')}/${id}`
                            )}
                            target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 md:gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                            title="View on TMDB"
                        >
                            <TMDBLogo className="w-4 h-4 md:w-6 md:h-6" />
                            <span className="text-white font-semibold text-xs md:text-base">
                                {rating.toFixed(1)}
                            </span>
                        </a>

                        {/* Rotten Tomatoes */}
                        {omdbRatings?.rottenTomatoes && (
                            <a
                                href={omdbRatings.rottenTomatoesUrl || getRottenTomatoesUrl(title, mediaType)}
                                target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1 md:gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                                title="View on Rotten Tomatoes"
                            >
                                <RottenTomatoesIcon
                                    className="w-4 h-4 md:w-6 md:h-6"
                                    fresh={parseInt(omdbRatings.rottenTomatoes) >= 60}
                                />
                                <span className="text-white font-semibold text-xs md:text-base">
                                    {omdbRatings.rottenTomatoes}
                                </span>
                            </a>
                        )}

                        {/* Divider */}
                        <div className="w-px h-4 md:h-5 bg-neutral-600" />

                        {/* Rate Button */}
                        {userRating !== undefined ? (
                            <button
                                className="flex items-center gap-1 md:gap-1.5 px-2.5 py-0.5 md:py-1 rounded-full border transition-all cursor-pointer group/rate hover:scale-105 active:scale-95"
                                style={{
                                    borderColor: userRatingTier?.color || '#f59e0b',
                                    backgroundColor: `${userRatingTier?.color}20`,
                                    boxShadow: `0 0 12px ${userRatingTier?.glowColor}`
                                }}
                                title={`Your rating: ${userRating.toFixed(1)}/10. Click to change`}
                                onClick={() => setIsRatingModalOpen(true)}
                            >
                                <Star
                                    size={14}
                                    className="md:w-4 md:h-4 fill-current transition-transform group-hover/rate:scale-110"
                                    style={{ color: userRatingTier?.color || '#f59e0b' }}
                                />
                                <span
                                    className="font-extrabold text-xs md:text-sm font-mono tracking-tight"
                                    style={{ color: userRatingTier?.color || '#f59e0b' }}
                                >
                                    {userRating.toFixed(1)}
                                </span>
                                <span className="text-[10px] md:text-xs text-neutral-400 font-medium">
                                    You
                                </span>
                            </button>
                        ) : (
                            <button
                                className="flex items-center gap-1 md:gap-2 hover:opacity-80 transition-opacity cursor-pointer group/rate"
                                title="Rate this title"
                                onClick={() => setIsRatingModalOpen(true)}
                            >
                                <Star size={14} className="text-amber-400 md:w-[18px] md:h-[18px] transition-transform group-hover/rate:scale-110" />
                                <span className="text-white group-hover/rate:text-amber-400 font-semibold text-xs md:text-base">Rate</span>
                            </button>
                        )}
                    </div>
                </motion.div>
            </div>

            {/* Rating Modal (Precision Radial Dial) */}
            <RatingModal
                isOpen={isRatingModalOpen}
                onClose={() => setIsRatingModalOpen(false)}
                title={title}
                mediaType={mediaType}
                posterPath={currentPoster || posterPath}
                releaseYear={releaseYear}
                currentRating={userRating}
                isWatched={titleIsWatched}
                imdbRating={omdbRatings?.imdb}
                tmdbRating={rating ? rating.toFixed(1) : undefined}
                onSaveRating={(newRating) => {
                    setUserRating(buildUserListItem(), newRating);
                }}
                onRemoveRating={() => {
                    removeUserRating(id, resolvedMediaType);
                }}
                onMarkAsWatched={() => {
                    markAsWatched(buildUserListItem());
                }}
            />

            {/* Fullscreen Gallery Form */}
            {isGalleryOpen && backdropImages.length > 0 && (
                <BackdropGallery
                    images={backdropImages}
                    initialIndex={selectedIndex}
                    onIndexChange={(idx) => {
                        if (emblaApi) emblaApi.scrollTo(idx, true);
                    }}
                    onClose={closeGallery}
                />
            )}

            {/* Trailer Modal */}
            {hasTrailers && (
                <TrailerModal
                    isOpen={isTrailerOpen}
                    onClose={() => setIsTrailerOpen(false)}
                    trailers={trailers}
                    title={title}
                />
            )}
        </div>
    );
}
