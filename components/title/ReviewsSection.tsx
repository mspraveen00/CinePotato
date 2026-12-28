'use client';

import React, { useState } from 'react';
import { MessageSquareQuote, Star, ExternalLink } from 'lucide-react';
import { ReviewItem } from '@/types/title';

interface ReviewsSectionProps {
    reviews?: ReviewItem[];
}

function formatReviewDate(dateStr: string): string {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(date);
}

function ReviewCard({ review }: { review: ReviewItem }) {
    const [expanded, setExpanded] = useState(false);
    const isLong = review.content.length > 280;
    const displayContent =
        expanded || !isLong ? review.content : `${review.content.slice(0, 280).trimEnd()}...`;

    return (
        <article className="w-80 sm:w-96 flex-shrink-0 rounded-xl bg-neutral-900/70 border border-neutral-800/90 p-5 flex flex-col justify-between gap-3">
            <div className="space-y-3">
                {/* Author Header */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {review.avatarPath ? (
                            <img
                                src={review.avatarPath}
                                alt={review.author}
                                className="w-9 h-9 rounded-full object-cover bg-neutral-800 flex-shrink-0"
                                loading="lazy"
                            />
                        ) : (
                            <div className="w-9 h-9 rounded-full bg-neutral-800 border border-neutral-700 flex items-center justify-center text-xs font-bold text-neutral-300 flex-shrink-0">
                                {review.author.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{review.author}</p>
                            <p className="text-[11px] text-neutral-500">{formatReviewDate(review.createdAt)}</p>
                        </div>
                    </div>

                    {review.rating !== null && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-300 text-xs font-semibold flex-shrink-0">
                            <Star size={11} className="fill-amber-400 text-amber-400" />
                            <span>{review.rating}/10</span>
                        </span>
                    )}
                </div>

                {/* Review Body */}
                <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line break-words">
                    {displayContent}
                </p>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between pt-2 border-t border-neutral-800/70">
                {isLong ? (
                    <button
                        onClick={() => setExpanded((prev) => !prev)}
                        className="text-xs font-medium text-neutral-300 hover:text-white transition-colors cursor-pointer"
                    >
                        {expanded ? 'Show less' : 'Read more'}
                    </button>
                ) : (
                    <span />
                )}

                {review.url && (
                    <a
                        href={review.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-300 transition-colors"
                    >
                        <span>TMDB</span>
                        <ExternalLink size={10} />
                    </a>
                )}
            </div>
        </article>
    );
}

export default function ReviewsSection({ reviews }: ReviewsSectionProps) {
    if (!reviews || reviews.length === 0) return null;

    return (
        <section className="relative">
            <div className="flex items-center gap-2.5 mb-4">
                <MessageSquareQuote size={20} className="text-neutral-300" />
                <h3 className="text-xl font-bold text-white">Reviews</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-400 tabular-nums">
                    {reviews.length}
                </span>
            </div>

            <div className="carousel-mask flex gap-4 overflow-x-auto pt-2 pb-4 scrollbar-hide -mx-4 px-4 items-start">
                {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                ))}
            </div>
        </section>
    );
}
