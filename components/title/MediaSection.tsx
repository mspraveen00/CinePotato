'use client';

import React, { useMemo, useState } from 'react';
import { Film, Image as ImageIcon, Play, Video, Maximize2 } from 'lucide-react';
import { MediaImage, MediaImages, TrailerVideo } from '@/types/title';
import { getResizedImage } from '@/lib/image-utils';
import TrailerModal from './TrailerModal';
import BackdropGallery from './BackdropGallery';

interface MediaSectionProps {
    title: string;
    videos?: TrailerVideo[];
    mediaImages?: MediaImages;
}

type MediaTab = 'videos' | 'images';
type ImageCategory = 'backdrops' | 'posters' | 'logos';

const VIDEO_TYPE_LABELS: Record<string, string> = {
    Trailer: 'Trailers',
    Teaser: 'Teasers',
    Clip: 'Clips',
    Featurette: 'Featurettes',
    'Behind the Scenes': 'Behind the Scenes',
    Bloopers: 'Bloopers',
    'Opening Credits': 'Opening Credits',
};

const VIDEO_TYPE_ORDER = [
    'Trailer',
    'Teaser',
    'Clip',
    'Featurette',
    'Behind the Scenes',
    'Bloopers',
    'Opening Credits',
];

const IMAGE_CATEGORY_LABELS: Record<ImageCategory, string> = {
    backdrops: 'Backdrops',
    posters: 'Posters',
    logos: 'Logos',
};

export default function MediaSection({ title, videos = [], mediaImages }: MediaSectionProps) {
    const backdrops = mediaImages?.backdrops ?? [];
    const posters = mediaImages?.posters ?? [];
    const logos = mediaImages?.logos ?? [];

    const totalVideos = videos.length;
    const totalImages = backdrops.length + posters.length + logos.length;

    const availableImageCategories = useMemo<ImageCategory[]>(() => {
        const categories: ImageCategory[] = [];
        if (backdrops.length > 0) categories.push('backdrops');
        if (posters.length > 0) categories.push('posters');
        if (logos.length > 0) categories.push('logos');
        return categories;
    }, [backdrops.length, posters.length, logos.length]);

    const [activeTab, setActiveTab] = useState<MediaTab>(totalVideos > 0 ? 'videos' : 'images');
    const [selectedVideoType, setSelectedVideoType] = useState<string>('All');
    const [selectedImageCategory, setSelectedImageCategory] = useState<ImageCategory>(
        availableImageCategories[0] ?? 'backdrops'
    );

    const [trailerModalState, setTrailerModalState] = useState<{ open: boolean; index: number }>({
        open: false,
        index: 0,
    });
    const [galleryState, setGalleryState] = useState<{ open: boolean; index: number }>({
        open: false,
        index: 0,
    });

    const videoTypeFilters = useMemo(() => {
        const counts = new Map<string, number>();
        for (const v of videos) {
            counts.set(v.type, (counts.get(v.type) ?? 0) + 1);
        }

        const sortedTypes = Array.from(counts.keys()).sort((a, b) => {
            const aIdx = VIDEO_TYPE_ORDER.indexOf(a);
            const bIdx = VIDEO_TYPE_ORDER.indexOf(b);
            return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
        });

        return [
            { id: 'All', label: 'All', count: videos.length },
            ...sortedTypes.map((type) => ({
                id: type,
                label: VIDEO_TYPE_LABELS[type] ?? type,
                count: counts.get(type) ?? 0,
            })),
        ];
    }, [videos]);

    const filteredVideos = useMemo(() => {
        if (selectedVideoType === 'All') return videos;
        return videos.filter((v) => v.type === selectedVideoType);
    }, [videos, selectedVideoType]);

    const activeImages: MediaImage[] = useMemo(() => {
        if (selectedImageCategory === 'posters') return posters;
        if (selectedImageCategory === 'logos') return logos;
        return backdrops;
    }, [selectedImageCategory, backdrops, posters, logos]);

    const galleryUrls = useMemo(() => activeImages.map((img) => img.url), [activeImages]);

    if (totalVideos === 0 && totalImages === 0) return null;

    const getImageCount = (cat: ImageCategory) => {
        if (cat === 'backdrops') return backdrops.length;
        if (cat === 'posters') return posters.length;
        return logos.length;
    };

    const getImagePreviewUrl = (img: MediaImage, cat: ImageCategory) => {
        if (cat === 'posters') return getResizedImage(img.url, 'poster');
        if (cat === 'logos') return getResizedImage(img.url, 'logo');
        return getResizedImage(img.url, 'hero');
    };

    return (
        <section className="relative">
            {/* Header + Primary Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-2.5">
                    <Film size={20} className="text-neutral-300" />
                    <h3 className="text-xl font-bold text-white">Media</h3>
                </div>

                {/* Segmented Toggle: Videos | Images */}
                <div
                    role="tablist"
                    aria-label="Media type"
                    className="inline-flex items-center p-1 rounded-full bg-neutral-900/90 border border-neutral-800"
                >
                    {totalVideos > 0 && (
                        <button
                            role="tab"
                            aria-selected={activeTab === 'videos'}
                            onClick={() => setActiveTab('videos')}
                            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                                activeTab === 'videos'
                                    ? 'bg-white text-black shadow-sm'
                                    : 'text-neutral-400 hover:text-white'
                            }`}
                        >
                            <Video size={14} />
                            <span>Videos</span>
                            <span
                                className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                                    activeTab === 'videos'
                                        ? 'bg-black/10 text-black/80'
                                        : 'bg-neutral-800 text-neutral-400'
                                }`}
                            >
                                {totalVideos}
                            </span>
                        </button>
                    )}

                    {totalImages > 0 && (
                        <button
                            role="tab"
                            aria-selected={activeTab === 'images'}
                            onClick={() => setActiveTab('images')}
                            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                                activeTab === 'images'
                                    ? 'bg-white text-black shadow-sm'
                                    : 'text-neutral-400 hover:text-white'
                            }`}
                        >
                            <ImageIcon size={14} />
                            <span>Images</span>
                            <span
                                className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                                    activeTab === 'images'
                                        ? 'bg-black/10 text-black/80'
                                        : 'bg-neutral-800 text-neutral-400'
                                }`}
                            >
                                {totalImages}
                            </span>
                        </button>
                    )}
                </div>
            </div>

            {/* Sub-filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-2 mb-2">
                {activeTab === 'videos'
                    ? videoTypeFilters.map((filter) => {
                          const isActive = selectedVideoType === filter.id;
                          return (
                              <button
                                  key={filter.id}
                                  onClick={() => setSelectedVideoType(filter.id)}
                                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-all cursor-pointer ${
                                      isActive
                                          ? 'bg-neutral-800 text-white border-neutral-500 shadow-sm'
                                          : 'bg-neutral-900/60 text-neutral-400 border-neutral-800/80 hover:text-neutral-200 hover:border-neutral-700'
                                  }`}
                              >
                                  <span>{filter.label}</span>
                                  <span className="text-[11px] text-neutral-500 tabular-nums">
                                      {filter.count}
                                  </span>
                              </button>
                          );
                      })
                    : availableImageCategories.map((cat) => {
                          const isActive = selectedImageCategory === cat;
                          return (
                              <button
                                  key={cat}
                                  onClick={() => setSelectedImageCategory(cat)}
                                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-all cursor-pointer ${
                                      isActive
                                          ? 'bg-neutral-800 text-white border-neutral-500 shadow-sm'
                                          : 'bg-neutral-900/60 text-neutral-400 border-neutral-800/80 hover:text-neutral-200 hover:border-neutral-700'
                                  }`}
                              >
                                  <span>{IMAGE_CATEGORY_LABELS[cat]}</span>
                                  <span className="text-[11px] text-neutral-500 tabular-nums">
                                      {getImageCount(cat)}
                                  </span>
                              </button>
                          );
                      })}
            </div>

            {/* Carousel Content */}
            {activeTab === 'videos' ? (
                <div className="carousel-mask carousel-mask-title flex gap-4 overflow-x-auto pt-2 pb-4 scrollbar-hide -mx-4 px-4 md:-mx-[calc((100vw-100%)/2)] md:px-[calc((100vw-100%)/2)]">
                    {filteredVideos.map((video, index) => {
                        const year = video.publishedAt
                            ? new Date(video.publishedAt).getFullYear()
                            : null;

                        return (
                            <button
                                key={video.id}
                                onClick={() => setTrailerModalState({ open: true, index })}
                                className="w-72 sm:w-80 flex-shrink-0 group text-left cursor-pointer focus:outline-none"
                            >
                                <div className="relative aspect-video rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800/80 group-hover:border-neutral-600 transition-all duration-300 shadow-md mb-2">
                                    <img
                                        src={`https://i.ytimg.com/vi/${video.key}/hqdefault.jpg`}
                                        alt={video.name}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 group-hover:via-black/5 transition-colors" />

                                    {/* Badges */}
                                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/70 backdrop-blur-sm text-neutral-200 border border-white/10">
                                            {video.type}
                                        </span>
                                        {video.official && (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-950/80 backdrop-blur-sm text-emerald-300 border border-emerald-500/25">
                                                Official
                                            </span>
                                        )}
                                    </div>

                                    {/* Center Play Button */}
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white group-hover:scale-110 group-hover:bg-white group-hover:text-black transition-all duration-200 shadow-lg">
                                            <Play size={18} className="fill-current ml-0.5" />
                                        </div>
                                    </div>
                                </div>

                                <p className="text-sm font-medium text-neutral-200 group-hover:text-white transition-colors line-clamp-2 leading-snug">
                                    {video.name}
                                </p>
                                {year && !Number.isNaN(year) && (
                                    <p className="text-xs text-neutral-500 mt-0.5">{year}</p>
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="carousel-mask carousel-mask-title flex gap-4 overflow-x-auto pt-2 pb-4 scrollbar-hide -mx-4 px-4 md:-mx-[calc((100vw-100%)/2)] md:px-[calc((100vw-100%)/2)]">
                    {activeImages.map((img, index) => {
                        const isPoster = selectedImageCategory === 'posters';
                        const isLogo = selectedImageCategory === 'logos';

                        const cardWidth = isPoster
                            ? 'w-36 sm:w-44 aspect-[2/3]'
                            : isLogo
                            ? 'w-56 sm:w-64 aspect-video'
                            : 'w-72 sm:w-80 aspect-video';

                        return (
                            <button
                                key={`${img.url}-${index}`}
                                onClick={() => setGalleryState({ open: true, index })}
                                className={`${cardWidth} flex-shrink-0 group relative rounded-xl overflow-hidden border border-neutral-800/80 hover:border-neutral-600 transition-all duration-300 shadow-md cursor-pointer focus:outline-none ${
                                    isLogo
                                        ? 'bg-neutral-900/90 p-5 flex items-center justify-center'
                                        : 'bg-neutral-900'
                                }`}
                            >
                                <img
                                    src={getImagePreviewUrl(img, selectedImageCategory)}
                                    alt={`${title} ${selectedImageCategory.slice(0, -1)} ${index + 1}`}
                                    className={
                                        isLogo
                                            ? 'max-w-full max-h-full object-contain group-hover:scale-105 transition-transform duration-300'
                                            : 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300'
                                    }
                                    loading="lazy"
                                    decoding="async"
                                />

                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-end justify-between p-2.5 opacity-0 group-hover:opacity-100">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/75 backdrop-blur-sm text-neutral-200 border border-white/10 tabular-nums">
                                        {img.width}×{img.height}
                                    </span>
                                    <span className="p-1.5 rounded-full bg-black/75 backdrop-blur-sm text-white border border-white/10">
                                        <Maximize2 size={12} />
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Video Player Modal */}
            {filteredVideos.length > 0 && (
                <TrailerModal
                    isOpen={trailerModalState.open}
                    onClose={() => setTrailerModalState((prev) => ({ ...prev, open: false }))}
                    trailers={filteredVideos}
                    title={title}
                    initialIndex={trailerModalState.index}
                />
            )}

            {/* Fullscreen Image Lightbox */}
            {galleryState.open && galleryUrls.length > 0 && (
                <BackdropGallery
                    images={galleryUrls}
                    initialIndex={galleryState.index}
                    onClose={() => setGalleryState((prev) => ({ ...prev, open: false }))}
                />
            )}
        </section>
    );
}
