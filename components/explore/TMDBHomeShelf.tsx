"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { MediaCard } from "./MediaCard"
import { MixedExploreItem } from "@/lib/constants/explore"
import { cn } from "@/lib/utils"

export interface ShelfTabOption {
    key: string
    label: string
}

interface TMDBHomeShelfProps {
    sectionId: "trending" | "popular"
    title: string
    initialItems: MixedExploreItem[]
    tabs?: ShelfTabOption[]
    initialTab?: string
    className?: string
}

export function TMDBHomeShelf({
    sectionId,
    title,
    initialItems,
    tabs,
    initialTab,
    className,
}: TMDBHomeShelfProps) {
    const defaultTab = initialTab || tabs?.[0]?.key || "default"
    const [activeTab, setActiveTab] = React.useState(defaultTab)
    const [tabData, setTabData] = React.useState<Record<string, MixedExploreItem[]>>({
        [defaultTab]: initialItems,
    })
    const [isLoading, setIsLoading] = React.useState(false)
    const scrollContainerRef = React.useRef<HTMLDivElement>(null)

    const currentItems = tabData[activeTab] || []

    const handleTabChange = React.useCallback(
        async (tabKey: string) => {
            setActiveTab(tabKey)
            if (tabData[tabKey]?.length > 0) {
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTo({ left: 0, behavior: "smooth" })
                }
                return
            }

            setIsLoading(true)
            try {
                const res = await fetch(`/api/explore?section=${sectionId}&tab=${tabKey}`)
                if (!res.ok) throw new Error("Failed to fetch explore shelf")
                const data: MixedExploreItem[] = await res.json()
                setTabData((prev) => ({ ...prev, [tabKey]: data }))
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTo({ left: 0 })
                }
            } catch (err) {
                console.error(`Failed to load ${sectionId} (${tabKey}):`, err)
            } finally {
                setIsLoading(false)
            }
        },
        [sectionId, tabData]
    )

    const scroll = (direction: "left" | "right") => {
        if (!scrollContainerRef.current) return
        scrollContainerRef.current.scrollBy({
            left: direction === "left" ? -650 : 650,
            behavior: "smooth",
        })
    }

    return (
        <section className={cn("flex flex-col gap-3 py-4", className)}>
            {/* Header: Title + Optional Pill Tabs */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 px-4 md:px-8">
                <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight flex-shrink-0">
                    {title}
                </h2>

                {tabs && tabs.length > 0 && (
                    <div className="relative inline-flex items-center rounded-full bg-neutral-900/90 p-1 border border-white/10 backdrop-blur-md overflow-hidden">
                        {tabs.map((tab) => {
                            const isActive = activeTab === tab.key
                            return (
                                <button
                                    type="button"
                                    key={tab.key}
                                    onClick={() => handleTabChange(tab.key)}
                                    className={cn(
                                        "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1 text-xs md:text-sm font-medium leading-5 transition-colors duration-200 cursor-pointer",
                                        isActive
                                            ? "text-black"
                                            : "text-neutral-400 hover:text-white hover:bg-white/5"
                                    )}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId={`activeExploreTab-${sectionId}`}
                                            className="absolute inset-0 z-[-1] rounded-full bg-white shadow-sm"
                                            transition={{ type: "spring", stiffness: 500, damping: 35 }}
                                        />
                                    )}
                                    {tab.label}
                                </button>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Horizontal Scroll Container with Navigation Chevrons */}
            <div className="relative group/carousel">
                <button
                    type="button"
                    onClick={() => scroll("left")}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                    aria-label="Scroll left"
                >
                    <ChevronLeft size={22} />
                </button>

                <button
                    type="button"
                    onClick={() => scroll("right")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                    aria-label="Scroll right"
                >
                    <ChevronRight size={22} />
                </button>

                <div
                    ref={scrollContainerRef}
                    className="flex gap-4 overflow-x-auto pt-3 pb-4 snap-x snap-mandatory scroll-pl-4 md:scroll-pl-8"
                >
                    {isLoading ? (
                        Array.from({ length: 8 }).map((_, i) => (
                            <div
                                key={i}
                                className={cn(
                                    "w-[140px] md:w-[160px] flex-shrink-0 flex flex-col gap-2 animate-pulse",
                                    i === 0 && "ml-4 md:ml-8"
                                )}
                            >
                                <div className="aspect-[2/3] w-full rounded-lg bg-neutral-800/60 border border-neutral-800" />
                                <div className="h-4 w-3/4 rounded bg-neutral-800" />
                                <div className="h-3 w-1/2 rounded bg-neutral-800/50" />
                            </div>
                        ))
                    ) : currentItems.length > 0 ? (
                        currentItems.map((item, index) => (
                            <div
                                key={`${item.mediaType}-${item.id}`}
                                className={cn(
                                    "snap-start",
                                    index === 0 && "ml-4 md:ml-8",
                                    index === currentItems.length - 1 && "mr-4 md:mr-8"
                                )}
                            >
                                <MediaCard
                                    item={item}
                                    mediaType={item.mediaType === "movie" ? "movies" : "tv"}
                                />
                            </div>
                        ))
                    ) : (
                        <div className="py-10 px-8 text-sm text-neutral-400">
                            No titles available right now.
                        </div>
                    )}
                </div>
            </div>
        </section>
    )
}
