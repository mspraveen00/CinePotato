'use client';

import React, { useState } from 'react';
import { AwardItem } from '@/types/title';

interface AwardsListProps {
    awards: AwardItem[];
    initialCount?: number;
}

export default function AwardsList({ awards, initialCount = 5 }: AwardsListProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!awards || awards.length === 0) return null;

    const hasMore = awards.length > initialCount;
    const visibleAwards = isExpanded ? awards : awards.slice(0, initialCount);

    return (
        <div className="space-y-1.5 pt-1 border-t border-amber-500/15">
            {visibleAwards.map((item, idx) => (
                <div key={`${item.status}-${item.name}-${idx}`} className="flex items-start gap-2 text-xs">
                    <span
                        className={`mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase flex-shrink-0 ${
                            item.status === 'won'
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                : 'bg-neutral-800/90 text-neutral-400 border border-neutral-700/60'
                        }`}
                    >
                        {item.status === 'won' ? 'Won' : 'Nom'}
                    </span>
                    <span className="text-neutral-200 leading-snug">
                        {item.name}
                        {item.year && (
                            <span className="text-neutral-500 ml-1">({item.year})</span>
                        )}
                    </span>
                </div>
            ))}

            {hasMore && (
                <button
                    type="button"
                    onClick={() => setIsExpanded((prev) => !prev)}
                    className="pt-1 text-[11px] font-medium text-amber-300/80 hover:text-amber-200 cursor-pointer select-none transition-colors"
                >
                    {isExpanded ? 'Show fewer' : `Show ${awards.length - initialCount} more awards...`}
                </button>
            )}
        </div>
    );
}
