import * as React from "react"
import { ExploreFeed } from "@/components/explore/ExploreFeed"
import { MOVIE_SHELVES, TV_SHELVES, GAME_SHELVES } from "@/lib/constants/explore"
import { getExploreMovies } from "@/lib/services/movie-service"
import { getExploreTVs } from "@/lib/services/tv-service"
import { getExploreGames } from "@/lib/services/game-search-service"
import { getLatestTrailers } from "@/lib/services/trailer-service"
import {
    getTMDBTrendingAll,
    getTMDBWhatsPopular,
} from "@/lib/services/explore-home-service"
import {
    getRecentTheatricalReleases,
    getTheatricalCountries,
} from "@/lib/services/in-theaters-service"

export default async function ExplorePage() {
    // Fetch data for all shelves, mixed TMDB home sections, and latest trailers in parallel
    const [
        movieShelvesData,
        tvShelvesData,
        gameShelvesData,
        initialMovieTrailers,
        initialTVTrailers,
        initialAllTrailers,
        initialTrendingAll,
        initialPopularAll,
        initialInTheaters,
        theatricalCountries,
    ] = await Promise.all([
        Promise.all(MOVIE_SHELVES.map(async shelf => ({
            ...shelf,
            items: await getExploreMovies(shelf.id)
        }))),
        Promise.all(TV_SHELVES.map(async shelf => ({
            ...shelf,
            items: await getExploreTVs(shelf.id)
        }))),
        Promise.all(GAME_SHELVES.map(async shelf => ({
            ...shelf,
            items: await getExploreGames(shelf.id)
        }))),
        getLatestTrailers('popular', 'movie'),
        getLatestTrailers('popular', 'tv'),
        getLatestTrailers('popular', 'all'),
        getTMDBTrendingAll('day'),
        getTMDBWhatsPopular('in_theaters'),
        getRecentTheatricalReleases({
            language: 'all',
            limit: 20,
        }),
        getTheatricalCountries(),
    ]);

    return (
        <div className="min-h-screen">
            <React.Suspense fallback={<div className="h-screen w-full flex items-center justify-center">Loading feed...</div>}>
                <ExploreFeed 
                    movies={movieShelvesData} 
                    tv={tvShelvesData} 
                    games={gameShelvesData} 
                    initialMovieTrailers={initialMovieTrailers}
                    initialTVTrailers={initialTVTrailers}
                    initialAllTrailers={initialAllTrailers}
                    initialTrendingAll={initialTrendingAll}
                    initialPopularAll={initialPopularAll}
                    initialInTheaters={initialInTheaters}
                    theatricalCountries={theatricalCountries}
                />
            </React.Suspense>
        </div>
    )
}
