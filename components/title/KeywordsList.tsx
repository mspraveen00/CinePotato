'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { KeywordItem } from '@/types/title';
import { ChevronDown, ChevronUp, Tag } from 'lucide-react';

interface KeywordsListProps {
    keywords: KeywordItem[];
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export default function KeywordsList({ keywords }: KeywordsListProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const measureRef = useRef<HTMLDivElement>(null);
    const [visibleCount, setVisibleCount] = useState<number>(() => Math.min(keywords?.length || 0, 2));

    // Reset expanded state if the keywords list changes
    useEffect(() => {
        setIsExpanded(false);
    }, [keywords]);

    // Helper to capitalize words
    const formatTagName = (name: string) => {
        if (!name) return '';
        return name
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    };

    const updateVisibleCount = useCallback(() => {
        if (!containerRef.current || !measureRef.current) return;
        const containerWidth = containerRef.current.clientWidth;
        if (containerWidth <= 0) return;

        const measureEl = measureRef.current;
        const tagElements = measureEl.querySelectorAll<HTMLElement>('[data-measure-tag]');
        const buttonEl = measureEl.querySelector<HTMLElement>('[data-measure-button]');

        if (tagElements.length === 0) return;

        const GAP = 8; // Tailwind gap-2 is 8px
        const SAFETY_MARGIN = 6; // Safety cushion for subpixel rounding
        const availableWidth = containerWidth - SAFETY_MARGIN;
        const buttonWidth = buttonEl ? buttonEl.offsetWidth : 75;

        // Check if all tags fit on one line without needing a button
        let totalAllWidth = 0;
        for (let i = 0; i < tagElements.length; i++) {
            totalAllWidth += tagElements[i].offsetWidth;
            if (i > 0) totalAllWidth += GAP;
        }

        if (totalAllWidth <= availableWidth) {
            setVisibleCount(keywords.length);
            return;
        }

        // Calculate how many tags fit along with the "+X more" button
        let currentWidth = 0;
        let count = 0;

        for (let i = 0; i < tagElements.length; i++) {
            const tagW = tagElements[i].offsetWidth;
            const neededWidth = currentWidth + (count > 0 ? GAP : 0) + tagW + GAP + buttonWidth;

            if (neededWidth <= availableWidth) {
                currentWidth += (count > 0 ? GAP : 0) + tagW;
                count++;
            } else {
                break;
            }
        }

        setVisibleCount(Math.max(1, count));
    }, [keywords]);

    useIsomorphicLayoutEffect(() => {
        updateVisibleCount();

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
            const observer = new ResizeObserver(() => {
                updateVisibleCount();
            });
            observer.observe(containerRef.current);
            return () => observer.disconnect();
        } else {
            window.addEventListener('resize', updateVisibleCount);
            return () => window.removeEventListener('resize', updateVisibleCount);
        }
    }, [updateVisibleCount]);

    if (!keywords || keywords.length === 0) return null;

    const hasOverflow = keywords.length > visibleCount;
    const displayedKeywords = isExpanded ? keywords : keywords.slice(0, visibleCount);
    const hiddenCount = keywords.length - visibleCount;

    return (
        <div className="pt-3">
            {/* Hidden measuring container to compute exact rendered pill widths */}
            <div
                ref={measureRef}
                aria-hidden="true"
                className="absolute -top-[9999px] -left-[9999px] invisible pointer-events-none opacity-0 flex flex-wrap gap-2 items-center"
                tabIndex={-1}
            >
                {keywords.map((kw) => (
                    <span
                        key={kw.id}
                        data-measure-tag
                        className="px-3 py-1 text-xs font-medium tracking-wide whitespace-nowrap border rounded-full"
                    >
                        #{formatTagName(kw.name)}
                    </span>
                ))}
                <button
                    data-measure-button
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full whitespace-nowrap"
                >
                    <span>+99 more</span>
                    <ChevronDown size={12} />
                </button>
            </div>

            <div className="flex items-center gap-1.5 mb-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                <Tag size={13} className="text-amber-400/80" />
                <span>Tags & Themes</span>
            </div>

            <div ref={containerRef} className="flex flex-wrap gap-2 items-center">
                {displayedKeywords.map((kw) => (
                    <span
                        key={kw.id}
                        className="px-3 py-1 bg-neutral-900/80 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800/80 hover:border-neutral-700/80 rounded-full text-xs font-medium tracking-wide transition-all duration-200 cursor-default select-none shadow-sm whitespace-nowrap"
                    >
                        #{formatTagName(kw.name)}
                    </span>
                ))}

                {hasOverflow && (
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs text-amber-400/90 hover:text-amber-300 hover:bg-amber-400/10 rounded-full transition-colors font-medium cursor-pointer whitespace-nowrap"
                        title={isExpanded ? 'Show fewer tags' : 'Show all tags'}
                    >
                        <span>{isExpanded ? 'Show less' : `+${hiddenCount} more`}</span>
                        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                )}
            </div>
        </div>
    );
}
