"use client"

import * as React from "react"
import { MediaSwitcher } from "./MediaSwitcher"
import { ContentShelf } from "./ContentShelf"
import { LetterboxdSection } from "./LetterboxdSection"
import { LatestTrailers } from "./LatestTrailers"
import { ShelfType, ShelfConfig, ExploreItem } from "@/lib/constants/explore"
import { TrailerItem } from "@/types/trailers"
import { useSearchParams, useRouter, usePathname } from "next/navigation"

interface ExploreFeedProps {
    movies: (ShelfConfig & { items: ExploreItem[] })[]
    tv: (ShelfConfig & { items: ExploreItem[] })[]
    games: (ShelfConfig & { items: ExploreItem[] })[]
    initialMovieTrailers?: TrailerItem[]
    initialTVTrailers?: TrailerItem[]
}

export function ExploreFeed({
    movies,
    tv,
    games,
    initialMovieTrailers = [],
    initialTVTrailers = []
}: ExploreFeedProps) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()

    const activeType = (searchParams.get("type") as ShelfType) || "movies"

    const setActiveType = React.useCallback((newType: ShelfType) => {
        const params = new URLSearchParams(searchParams.toString())
        if (newType === "movies") {
            params.delete("type")
        } else {
            params.set("type", newType)
        }
        router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    }, [pathname, router, searchParams])

    const currentData = activeType === "movies" ? movies :
        activeType === "tv" ? tv :
            games

    return (
        <div className="flex flex-col min-h-screen pb-20 fade-in animate-in duration-500">
            <MediaSwitcher activeType={activeType} onTypeChange={setActiveType} />

            <div className="flex flex-col gap-2">
                {currentData.map((shelf, index) => {
                    return (
                        <React.Fragment key={shelf.id}>
                            <ContentShelf
                                shelfId={shelf.id}
                                title={shelf.title}
                                items={shelf.items}
                                mediaType={activeType}
                            />

                            {/* Latest Movie Trailers on Movies page */}
                            {activeType === "movies" && index === 0 && (
                                <LatestTrailers mediaType="movie" initialTrailers={initialMovieTrailers} />
                            )}

                            {/* Latest Series Trailers on TV Series page */}
                            {activeType === "tv" && index === 0 && (
                                <LatestTrailers mediaType="tv" initialTrailers={initialTVTrailers} />
                            )}

                            {/* Letterboxd Section on Movies page after Anticipated Movies */}
                            {activeType === "movies" && index === 1 && (
                                <LetterboxdSection />
                            )}
                        </React.Fragment>
                    )
                })}
            </div>
        </div>
    )
}
