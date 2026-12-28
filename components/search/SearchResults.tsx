import { SearchResult, MediaType } from '@/types/search';
import { Film, Tv, Gamepad2, User, FileText, LayoutGrid, Star, Calendar, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { getResizedImage } from '@/lib/image-utils';

const MEDIA_ICONS: Record<MediaType, typeof Film> = {
    movie: Film,
    tv: Tv,
    game: Gamepad2,
    person: User,
    episode: FileText,
    franchise: LayoutGrid,
};

const MEDIA_COLORS: Record<MediaType, string> = {
    movie: 'text-blue-400',
    tv: 'text-green-400',
    game: 'text-purple-400',
    person: 'text-yellow-400',
    episode: 'text-pink-400',
    franchise: 'text-orange-400',
};

function formatVoteCount(count?: number): string | null {
    if (!count || count <= 0) return null;
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
    if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}k`;
    return String(count);
}

function getReleaseYear(dateStr?: string): string | null {
    if (!dateStr) return null;
    const match = dateStr.match(/^(\d{4})/);
    return match ? match[1] : null;
}

interface SearchResultsProps {
    results: SearchResult[];
    isLoading?: boolean;
    onResultClick?: (result: SearchResult) => void;
    showRank?: boolean;
    emptyMessage?: string;
}

export function SearchResults({
    results,
    isLoading,
    onResultClick,
    showRank = false,
    emptyMessage = 'No results found. Try adjusting or broadening your filters.',
}: SearchResultsProps) {
    if (isLoading) {
        return (
            <div className="w-full max-w-6xl mx-auto mt-6 space-y-3">
                {[...Array(6)].map((_, i) => (
                    <div key={i} className="h-28 bg-neutral-900/60 border border-white/5 rounded-xl animate-pulse" />
                ))}
            </div>
        );
    }

    if (results.length === 0) {
        return (
            <div className="text-center py-16 text-neutral-500">
                <p>{emptyMessage}</p>
            </div>
        );
    }

    return (
        <div className="w-full max-w-6xl mx-auto mt-4 space-y-3">
            {results.map((result, index) => {
                const Icon = MEDIA_ICONS[result.mediaType] || Film;
                const colorClass = MEDIA_COLORS[result.mediaType] || 'text-neutral-400';
                const targetHref = result.mediaType === 'franchise'
                    ? `/collection/${result.id}`
                    : `/${result.mediaType}/${result.id}`;
                const year = getReleaseYear(result.releaseDate);
                const votesLabel = formatVoteCount(result.voteCount);

                return (
                    <Link
                        href={targetHref}
                        key={`${result.mediaType}-${result.id}`}
                        className="block group"
                        onClick={() => onResultClick?.(result)}
                    >
                        <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: Math.min(index, 12) * 0.025 }}
                            className="flex gap-4 p-3.5 sm:p-4 bg-neutral-900/50 hover:bg-neutral-800/80 border border-white/5 hover:border-white/15 rounded-xl transition-all cursor-pointer backdrop-blur-sm"
                        >
                            {/* Poster */}
                            <div className="w-16 sm:w-[72px] h-24 sm:h-[108px] bg-neutral-800 rounded-lg flex-shrink-0 flex items-center justify-center text-neutral-600 relative overflow-hidden">
                                {result.posterPath ? (
                                    <img
                                        src={getResizedImage(result.posterPath, 'thumbnail')}
                                        alt={result.title}
                                        className="absolute inset-0 w-full h-full object-cover"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                ) : (
                                    <Icon className="w-7 h-7 opacity-25" />
                                )}
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icon className={`w-3.5 h-3.5 ${colorClass} flex-shrink-0`} />
                                    <span className={`text-[11px] font-bold uppercase tracking-wider ${colorClass}`}>
                                        {result.mediaType}
                                    </span>

                                    {typeof result.rating === 'number' && result.rating > 0 && (
                                        <span className="flex items-center gap-1 text-xs font-medium text-yellow-500 ml-auto flex-shrink-0">
                                            <Star className="w-3.5 h-3.5 fill-yellow-500" />
                                            {result.rating.toFixed(1)}
                                            {votesLabel && (
                                                <span className="text-neutral-500 font-normal hidden sm:inline">
                                                    ({votesLabel})
                                                </span>
                                            )}
                                        </span>
                                    )}
                                </div>

                                <h3 className="text-base sm:text-lg font-semibold text-white truncate pr-2 group-hover:text-purple-300 transition-colors">
                                    {showRank && (
                                        <span className="text-neutral-500 font-normal mr-1.5">{index + 1}.</span>
                                    )}
                                    {result.title}
                                </h3>

                                <div className="text-xs sm:text-sm text-neutral-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    {year && (
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            {year}
                                        </span>
                                    )}

                                    {votesLabel && (
                                        <span className="flex items-center gap-1 sm:hidden text-neutral-500">
                                            <Users className="w-3 h-3" />
                                            {votesLabel}
                                        </span>
                                    )}

                                    {result.originalLanguage && (
                                        <span className="uppercase text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-neutral-400">
                                            {result.originalLanguage}
                                        </span>
                                    )}

                                    {result.mediaType === 'episode' && (
                                        <span className="text-neutral-500">
                                            {result.parentSeriesTitle} • S{result.seasonNumber} E{result.episodeNumber}
                                        </span>
                                    )}
                                </div>

                                {result.overview && (
                                    <p className="text-xs text-neutral-400/90 mt-1.5 line-clamp-2 leading-relaxed">
                                        {result.overview}
                                    </p>
                                )}
                            </div>
                        </motion.div>
                    </Link>
                );
            })}
        </div>
    );
}
