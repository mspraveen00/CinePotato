import { fetchTMDB } from "@/lib/api/tmdb";
import {
    COUNTRY_LANGUAGES,
    DEFAULT_THEATRICAL_COUNTRY_CODE,
    FALLBACK_THEATRICAL_COUNTRIES,
    TheatricalCountryOption,
    TheatricalMovie,
} from "@/lib/constants/theaters";

interface TMDBMovieItem {
    id: number;
    title?: string;
    poster_path?: string | null;
    vote_average?: number;
    release_date?: string;
    original_language?: string;
    popularity?: number;
}

interface TMDBMovieListResponse {
    results: TMDBMovieItem[];
}

interface TMDBCountryItem {
    iso_3166_1: string;
    english_name: string;
}

const THEATRICAL_WINDOW_DAYS = 35;

function formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function mapToTheatricalMovie(item: TMDBMovieItem): TheatricalMovie {
    const releaseDate = item.release_date || "";
    const year = releaseDate ? parseInt(releaseDate.slice(0, 4), 10) || 0 : 0;

    return {
        id: String(item.id),
        title: item.title || "Untitled",
        posterUrl: item.poster_path
            ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
            : "",
        rating: item.vote_average ? parseFloat(item.vote_average.toFixed(1)) : 0,
        year,
        releaseDate,
        originalLanguage: (item.original_language || "en").toLowerCase(),
        popularity: item.popularity || 0,
    };
}

export async function getTheatricalCountries(): Promise<TheatricalCountryOption[]> {
    try {
        const data = await fetchTMDB<TMDBCountryItem[]>(
            "/configuration/countries",
            { next: { revalidate: 86400 } }
        );
        if (!Array.isArray(data) || data.length === 0) {
            return FALLBACK_THEATRICAL_COUNTRIES;
        }

        return data
            .filter((item) => /^[A-Z]{2}$/.test(item.iso_3166_1) && item.english_name)
            .map((item) => ({
                code: item.iso_3166_1,
                name: item.english_name,
                languages: COUNTRY_LANGUAGES[item.iso_3166_1] || [],
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
        console.error("Failed to fetch TMDB countries:", error);
        return FALLBACK_THEATRICAL_COUNTRIES;
    }
}

export interface GetTheatricalReleasesOptions {
    region?: string; // Any valid ISO 3166-1 alpha-2 country code (e.g. 'IN', 'CN', 'US', 'GB')
    language?: string; // 'all' or ISO 639-1 code
    limit?: number;
}

export async function getRecentTheatricalReleases({
    region = DEFAULT_THEATRICAL_COUNTRY_CODE,
    language = "all",
    limit = 20,
}: GetTheatricalReleasesOptions = {}): Promise<TheatricalMovie[]> {
    const resolvedRegion = /^[A-Z]{2}$/i.test(region)
        ? region.toUpperCase()
        : DEFAULT_THEATRICAL_COUNTRY_CODE;
    const normalizedLang = language.trim().toLowerCase();
    const isSpecificLanguage = normalizedLang !== "" && normalizedLang !== "all";

    const today = new Date();
    const windowStart = new Date(today);
    windowStart.setDate(today.getDate() - THEATRICAL_WINDOW_DAYS);

    const gte = formatDate(windowStart);
    const lte = formatDate(today);

    const requests: Promise<TMDBMovieListResponse>[] = [];

    if (isSpecificLanguage) {
        const params = new URLSearchParams({
            region: resolvedRegion,
            language: "en-US",
            with_release_type: "3",
            "release_date.gte": gte,
            "release_date.lte": lte,
            with_original_language: normalizedLang,
            sort_by: "primary_release_date.desc",
            page: "1",
        });
        requests.push(
            fetchTMDB<TMDBMovieListResponse>(`/discover/movie?${params.toString()}`).catch(() => ({
                results: [],
            }))
        );
    } else if (resolvedRegion === "IN") {
        // Fetch each major Indian theatrical language so regional releases aren't drowned out
        const indiaLangs = COUNTRY_LANGUAGES.IN || ["ta", "en", "hi", "te", "ml", "kn"];
        for (const lang of indiaLangs) {
            const params = new URLSearchParams({
                region: resolvedRegion,
                language: "en-US",
                with_release_type: "3",
                "release_date.gte": gte,
                "release_date.lte": lte,
                with_original_language: lang,
                sort_by: "primary_release_date.desc",
                page: "1",
            });
            requests.push(
                fetchTMDB<TMDBMovieListResponse>(`/discover/movie?${params.toString()}`).catch(
                    () => ({ results: [] })
                )
            );
        }
    } else {
        const params = new URLSearchParams({
            region: resolvedRegion,
            language: "en-US",
            with_release_type: "3",
            "release_date.gte": gte,
            "release_date.lte": lte,
            sort_by: "primary_release_date.desc",
            page: "1",
        });
        requests.push(
            fetchTMDB<TMDBMovieListResponse>(`/discover/movie?${params.toString()}`).catch(() => ({
                results: [],
            }))
        );
    }

    try {
        const responses = await Promise.all(requests);
        const deduped = new Map<string, TheatricalMovie>();

        for (const res of responses) {
            for (const raw of res.results || []) {
                if (!raw.id || !raw.title || !raw.release_date) continue;

                // Strictly enforce the active 35-day theatrical window
                if (raw.release_date < gte || raw.release_date > lte) continue;

                const mapped = mapToTheatricalMovie(raw);
                if (isSpecificLanguage && mapped.originalLanguage !== normalizedLang) {
                    continue;
                }

                const existing = deduped.get(mapped.id);
                if (!existing || (mapped.popularity || 0) > (existing.popularity || 0)) {
                    deduped.set(mapped.id, mapped);
                }
            }
        }

        const sorted = Array.from(deduped.values()).sort((a, b) => {
            // Keep movies with posters ahead of posterless entries
            const aPoster = a.posterUrl ? 1 : 0;
            const bPoster = b.posterUrl ? 1 : 0;
            if (aPoster !== bPoster) return bPoster - aPoster;

            // Prioritize newest theatrical releases first
            if (a.releaseDate !== b.releaseDate) {
                return b.releaseDate.localeCompare(a.releaseDate);
            }

            // Use popularity as tie-breaker for same release date
            return (b.popularity || 0) - (a.popularity || 0);
        });

        return sorted.slice(0, limit);
    } catch (error) {
        console.error("Failed to fetch recent theatrical releases:", error);
        return [];
    }
}
