"use client"

import * as React from "react"
import { MediaSwitcher } from "./MediaSwitcher"
import { ContentShelf } from "./ContentShelf"
import { TMDBHomeShelf, ShelfTabOption } from "./TMDBHomeShelf"
import { LetterboxdSection } from "./LetterboxdSection"
import { LatestTrailers } from "./LatestTrailers"
import { InTheatersShelf } from "./InTheatersShelf"
import {
    TheatricalCountryOption,
    TheatricalMovie,
} from "@/lib/constants/theaters"
import {
    ExploreTab,
    ShelfType,
    ShelfConfig,
    ExploreItem,
    MixedExploreItem,
} from "@/lib/constants/explore"
import { TrailerItem } from "@/types/trailers"
import { useSearchParams, useRouter, usePathname } from "next/navigation"

type ShelfWithItems = ShelfConfig & { items: ExploreItem[] }

const VALID_EXPLORE_TABS: ExploreTab[] = ["all", "movies", "tv", "games"]

const TRENDING_TABS: ShelfTabOption[] = [
    { key: "day", label: "Today" },
    { key: "week", label: "This Week" },
]

const POPULAR_TABS: ShelfTabOption[] = [
    { key: "in_theaters", label: "In Theaters" },
    { key: "streaming", label: "Streaming" },
    { key: "on_tv", label: "On TV" },
    { key: "for_rent", label: "For Rent" },
]

interface ExploreFeedProps {
    movies: ShelfWithItems[]
    tv: ShelfWithItems[]
    games: ShelfWithItems[]
    initialMovieTrailers?: TrailerItem[]
    initialTVTrailers?: TrailerItem[]
    initialAllTrailers?: TrailerItem[]
    initialTrendingAll?: MixedExploreItem[]
    initialPopularAll?: MixedExploreItem[]
    initialInTheaters?: TheatricalMovie[]
    theatricalCountries?: TheatricalCountryOption[]
}

export function ExploreFeed({
    movies,
    tv,
    games,
    initialMovieTrailers = [],
    initialTVTrailers = [],
    initialAllTrailers = [],
    initialTrendingAll = [],
    initialPopularAll = [],
    initialInTheaters = [],
    theatricalCountries = [],
}: ExploreFeedProps) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()

    const typeParam = searchParams.get("type") as ExploreTab | null
    const activeType: ExploreTab =
        typeParam && VALID_EXPLORE_TABS.includes(typeParam) ? typeParam : "all"

    const setActiveType = React.useCallback((newType: ExploreTab) => {
        const params = new URLSearchParams(searchParams.toString())
        if (newType === "all") {
            params.delete("type")
        } else {
            params.set("type", newType)
        }
        const qs = params.toString()
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }, [pathname, router, searchParams])

    const currentData: ShelfWithItems[] =
        activeType === "movies" ? movies :
            activeType === "tv" ? tv :
                games

    return (
        <div className="flex flex-col min-h-screen pb-20 fade-in animate-in duration-500">
            <MediaSwitcher activeType={activeType} onTypeChange={setActiveType} />

            {activeType === "all" ? (
                <div className="flex flex-col gap-2">
                    <TMDBHomeShelf
                        sectionId="trending"
                        title="Trending"
                        initialItems={initialTrendingAll}
                        tabs={TRENDING_TABS}
                        initialTab="day"
                    />

                    <InTheatersShelf
                        initialItems={initialInTheaters}
                        countries={theatricalCountries}
                        layoutIdPrefix="inTheaters-all"
                    />

                    <LatestTrailers
                        key="all-trailers"
                        mediaType="all"
                        initialTrailers={initialAllTrailers}
                    />

                    <TMDBHomeShelf
                        sectionId="popular"
                        title="What's Popular"
                        initialItems={initialPopularAll}
                        tabs={POPULAR_TABS}
                        initialTab="in_theaters"
                    />
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    {currentData.map((shelf, index) => {
                        return (
                            <React.Fragment key={shelf.id}>
                                <ContentShelf
                                    shelfId={shelf.id}
                                    title={shelf.title}
                                    items={shelf.items}
                                    mediaType={activeType as ShelfType}
                                />

                                {/* Latest Movie Trailers & In Theaters on Movies page */}
                                {activeType === "movies" && index === 0 && (
                                    <>
                                        <InTheatersShelf
                                            initialItems={initialInTheaters}
                                            countries={theatricalCountries}
                                            layoutIdPrefix="inTheaters-movies"
                                        />
                                        <LatestTrailers
                                            key="movie-trailers"
                                            mediaType="movie"
                                            initialTrailers={initialMovieTrailers}
                                        />
                                    </>
                                )}

                                {/* Latest Series Trailers on TV Series page */}
                                {activeType === "tv" && index === 0 && (
                                    <LatestTrailers
                                        key="tv-trailers"
                                        mediaType="tv"
                                        initialTrailers={initialTVTrailers}
                                    />
                                )}

                                {/* Letterboxd Section on Movies page after Anticipated Movies */}
                                {activeType === "movies" && index === 1 && (
                                    <LetterboxdSection />
                                )}
                            </React.Fragment>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
