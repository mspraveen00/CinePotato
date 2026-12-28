"use server";

import {
    FilterOption,
    MediaType,
    PaginatedSearchResponse,
    SearchFilters,
    SearchMetadata,
    SearchResult,
    SortOption,
} from '@/types/search';
import { generateMockItems } from '@/lib/mock-data';
import {
    advancedSearchGames,
    getIGDBGenres,
    searchGames,
    searchIGDBCompanies,
    searchIGDBKeywords,
} from '@/lib/services/game-search-service';

interface TMDBSearchResult {
    id: number;
    title?: string;
    original_title?: string;
    name?: string; // For TV/Person
    original_name?: string;
    media_type?: string;
    poster_path?: string;
    profile_path?: string; // For Person
    backdrop_path?: string;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    vote_average?: number;
    vote_count?: number;
    popularity?: number;
    genre_ids?: number[];
    original_language?: string;
}

interface TMDBSearchResponse {
    page: number;
    results: TMDBSearchResult[];
    total_pages: number;
    total_results: number;
}

interface TMDBLanguage {
    iso_639_1: string;
    english_name: string;
    name: string;
}

interface TMDBCountry {
    iso_3166_1: string;
    english_name: string;
    native_name?: string;
}

interface TMDBGenre {
    id: number;
    name: string;
}

interface TMDBNamedEntity {
    id: number;
    name: string;
    origin_country?: string;
}

const POPULAR_LANGUAGE_CODES = [
    'en', 'es', 'fr', 'de', 'it', 'pt', 'ja', 'ko', 'zh', 'hi',
    'ta', 'te', 'ml', 'bn', 'kn', 'mr', 'pa', 'ru', 'ar', 'tr',
    'pl', 'nl', 'sv', 'da', 'no', 'fi', 'th', 'vi', 'id', 'fa',
    'he', 'el', 'cs', 'hu', 'ro', 'uk',
];

const POPULAR_COUNTRY_CODES = [
    'US', 'GB', 'IN', 'CA', 'FR', 'DE', 'JP', 'KR', 'AU', 'ES',
    'IT', 'CN', 'HK', 'TW', 'BR', 'MX', 'RU', 'SE', 'DK', 'NO',
    'IE', 'NZ', 'NL', 'BE', 'PL', 'AR', 'TR', 'TH', 'ID', 'PH',
];

const FALLBACK_MOVIE_GENRES: { label: string; value: number }[] = [
    { label: 'Action', value: 28 },
    { label: 'Adventure', value: 12 },
    { label: 'Animation', value: 16 },
    { label: 'Comedy', value: 35 },
    { label: 'Crime', value: 80 },
    { label: 'Documentary', value: 99 },
    { label: 'Drama', value: 18 },
    { label: 'Family', value: 10751 },
    { label: 'Fantasy', value: 14 },
    { label: 'History', value: 36 },
    { label: 'Horror', value: 27 },
    { label: 'Music', value: 10402 },
    { label: 'Mystery', value: 9648 },
    { label: 'Romance', value: 10749 },
    { label: 'Science Fiction', value: 878 },
    { label: 'TV Movie', value: 10770 },
    { label: 'Thriller', value: 53 },
    { label: 'War', value: 10752 },
    { label: 'Western', value: 37 },
];

const FALLBACK_TV_GENRES: { label: string; value: number }[] = [
    { label: 'Action & Adventure', value: 10759 },
    { label: 'Animation', value: 16 },
    { label: 'Comedy', value: 35 },
    { label: 'Crime', value: 80 },
    { label: 'Documentary', value: 99 },
    { label: 'Drama', value: 18 },
    { label: 'Family', value: 10751 },
    { label: 'Kids', value: 10762 },
    { label: 'Mystery', value: 9648 },
    { label: 'News', value: 10763 },
    { label: 'Reality', value: 10764 },
    { label: 'Sci-Fi & Fantasy', value: 10765 },
    { label: 'Soap', value: 10766 },
    { label: 'Talk', value: 10767 },
    { label: 'War & Politics', value: 10768 },
    { label: 'Western', value: 37 },
];

let cachedMetadata: { data: SearchMetadata; expiresAt: number } | null = null;

function mapTMDBResult(item: TMDBSearchResult, fallbackType: MediaType): SearchResult {
    const title = item.title || item.name || "Unknown Title";
    const date = item.release_date || item.first_air_date;
    const mediaType = (item.media_type as MediaType) || fallbackType;
    const imagePath = mediaType === 'person' ? item.profile_path : item.poster_path;

    return {
        id: String(item.id),
        title,
        originalTitle: item.original_title || item.original_name,
        mediaType,
        posterPath: imagePath ? `https://image.tmdb.org/t/p/w500${imagePath}` : undefined,
        backdropPath: item.backdrop_path ? `https://image.tmdb.org/t/p/original${item.backdrop_path}` : undefined,
        releaseDate: date,
        overview: item.overview,
        rating: item.vote_average ? parseFloat(item.vote_average.toFixed(1)) : 0,
        voteCount: item.vote_count,
        popularity: item.popularity,
        genreIds: item.genre_ids,
        originalLanguage: item.original_language,
    };
}

function buildTMDBDateRanges(decades?: number[], specificYear?: number): { gte: string; lte: string }[] {
    if (specificYear && (!decades || decades.length <= 1)) {
        return [{ gte: `${specificYear}-01-01`, lte: `${specificYear}-12-31` }];
    }

    if (!decades || decades.length === 0) return [];

    const currentYear = new Date().getFullYear();
    const intervals = decades
        .map(d => (d === 1900 ? { start: 1888, end: 1949 } : { start: d, end: Math.min(d + 9, d === 2020 ? currentYear + 2 : d + 9) }))
        .sort((a, b) => a.start - b.start);

    const merged: { start: number; end: number }[] = [];
    for (const iv of intervals) {
        const last = merged[merged.length - 1];
        if (last && iv.start <= last.end + 1) {
            last.end = Math.max(last.end, iv.end);
        } else {
            merged.push({ ...iv });
        }
    }

    return merged.map(iv => ({
        gte: `${iv.start}-01-01`,
        lte: `${iv.end}-12-31`,
    }));
}

function sortResults(items: SearchResult[], sort: SortOption): SearchResult[] {
    const copy = [...items];
    copy.sort((a, b) => {
        switch (sort) {
            case 'rating_desc':
                return (b.rating || 0) - (a.rating || 0) || (b.voteCount || 0) - (a.voteCount || 0);
            case 'rating_asc':
                return (a.rating || 0) - (b.rating || 0) || (b.voteCount || 0) - (a.voteCount || 0);
            case 'popularity_desc':
                return (b.popularity || 0) - (a.popularity || 0);
            case 'popularity_asc':
                return (a.popularity || 0) - (b.popularity || 0);
            case 'votes_desc':
                return (b.voteCount || 0) - (a.voteCount || 0);
            case 'votes_asc':
                return (a.voteCount || 0) - (b.voteCount || 0);
            case 'date_desc':
                return (b.releaseDate || '0000-00-00').localeCompare(a.releaseDate || '0000-00-00');
            case 'date_asc':
                return (a.releaseDate || '9999-99-99').localeCompare(b.releaseDate || '9999-99-99');
            case 'relevance':
            default:
                return 0;
        }
    });
    return copy;
}

function getTMDBSortBy(sort: SortOption, mediaType: 'movie' | 'tv'): string {
    const dateField = mediaType === 'tv' ? 'first_air_date' : 'primary_release_date';
    switch (sort) {
        case 'rating_desc': return 'vote_average.desc';
        case 'rating_asc': return 'vote_average.asc';
        case 'popularity_asc': return 'popularity.asc';
        case 'votes_desc': return 'vote_count.desc';
        case 'votes_asc': return 'vote_count.asc';
        case 'date_desc': return `${dateField}.desc`;
        case 'date_asc': return `${dateField}.asc`;
        case 'popularity_desc':
        case 'relevance':
        default:
            return 'popularity.desc';
    }
}

export async function getSearchMetadata(): Promise<SearchMetadata> {
    if (cachedMetadata && cachedMetadata.expiresAt > Date.now()) {
        return cachedMetadata.data;
    }

    const { fetchTMDB } = await import('@/lib/api/tmdb');

    const [langsRaw, countriesRaw, movieGenresRaw, tvGenresRaw, gameGenres] = await Promise.all([
        fetchTMDB<TMDBLanguage[]>('/configuration/languages', { next: { revalidate: 86400 } }).catch(() => []),
        fetchTMDB<TMDBCountry[]>('/configuration/countries', { next: { revalidate: 86400 } }).catch(() => []),
        fetchTMDB<{ genres: TMDBGenre[] }>('/genre/movie/list?language=en-US', { next: { revalidate: 86400 } }).catch(() => ({ genres: [] })),
        fetchTMDB<{ genres: TMDBGenre[] }>('/genre/tv/list?language=en-US', { next: { revalidate: 86400 } }).catch(() => ({ genres: [] })),
        getIGDBGenres(),
    ]);

    const popularLangOrder = new Map(POPULAR_LANGUAGE_CODES.map((c, i) => [c, i]));
    const languages: FilterOption[] = (langsRaw || [])
        .filter(l => l.iso_639_1 && l.english_name && l.english_name !== 'No Language')
        .sort((a, b) => {
            const aIdx = popularLangOrder.has(a.iso_639_1) ? popularLangOrder.get(a.iso_639_1)! : 9999;
            const bIdx = popularLangOrder.has(b.iso_639_1) ? popularLangOrder.get(b.iso_639_1)! : 9999;
            if (aIdx !== bIdx) return aIdx - bIdx;
            return a.english_name.localeCompare(b.english_name);
        })
        .map(l => ({
            label: l.english_name,
            value: l.iso_639_1,
            sublabel: l.name && l.name !== l.english_name && l.name !== '?' ? l.name : l.iso_639_1.toUpperCase(),
        }));

    const popularCountryOrder = new Map(POPULAR_COUNTRY_CODES.map((c, i) => [c, i]));
    const countries: FilterOption[] = (countriesRaw || [])
        .filter(c => c.iso_3166_1 && c.english_name)
        .sort((a, b) => {
            const aIdx = popularCountryOrder.has(a.iso_3166_1) ? popularCountryOrder.get(a.iso_3166_1)! : 9999;
            const bIdx = popularCountryOrder.has(b.iso_3166_1) ? popularCountryOrder.get(b.iso_3166_1)! : 9999;
            if (aIdx !== bIdx) return aIdx - bIdx;
            return a.english_name.localeCompare(b.english_name);
        })
        .map(c => ({
            label: c.english_name,
            value: c.iso_3166_1,
            sublabel: c.iso_3166_1,
        }));

    const movieGenres = movieGenresRaw?.genres?.length
        ? movieGenresRaw.genres.map(g => ({ label: g.name, value: g.id }))
        : FALLBACK_MOVIE_GENRES;

    const tvGenres = tvGenresRaw?.genres?.length
        ? tvGenresRaw.genres.map(g => ({ label: g.name, value: g.id }))
        : FALLBACK_TV_GENRES;

    const data: SearchMetadata = {
        languages,
        countries,
        movieGenres,
        tvGenres,
        gameGenres,
    };

    cachedMetadata = {
        data,
        expiresAt: Date.now() + 1000 * 60 * 60 * 12, // 12h in-memory cache
    };

    return data;
}

export async function searchFilterKeywords(query: string, mediaType: MediaType | 'all'): Promise<FilterOption[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    if (mediaType === 'game') {
        return searchIGDBKeywords(trimmed);
    }

    try {
        const { fetchTMDB } = await import('@/lib/api/tmdb');
        const data = await fetchTMDB<{ results: TMDBNamedEntity[] }>(
            `/search/keyword?query=${encodeURIComponent(trimmed)}&page=1`
        );
        return (data.results || []).slice(0, 20).map(k => ({
            label: k.name,
            value: String(k.id),
        }));
    } catch (error) {
        console.warn("TMDB keyword search failed:", error);
        return [];
    }
}

export async function searchFilterCompanies(query: string, mediaType: MediaType | 'all'): Promise<FilterOption[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    if (mediaType === 'game') {
        return searchIGDBCompanies(trimmed);
    }

    try {
        const { fetchTMDB } = await import('@/lib/api/tmdb');
        const data = await fetchTMDB<{ results: TMDBNamedEntity[] }>(
            `/search/company?query=${encodeURIComponent(trimmed)}&page=1`
        );
        return (data.results || []).slice(0, 20).map(c => ({
            label: c.name,
            value: String(c.id),
            sublabel: c.origin_country || undefined,
        }));
    } catch (error) {
        console.warn("TMDB company search failed:", error);
        return [];
    }
}

function filterTMDBSearchResults(
    items: SearchResult[],
    filters: SearchFilters,
    includePersonWhenUnfiltered: boolean
): SearchResult[] {
    const dateRanges = buildTMDBDateRanges(filters.releaseDecades, filters.releaseYear);
    const hasItemFilters = Boolean(
        filters.minRating !== undefined ||
        filters.maxRating !== undefined ||
        filters.minVotes !== undefined ||
        (filters.genres && filters.genres.length > 0) ||
        (filters.language && filters.language.length > 0) ||
        dateRanges.length > 0
    );

    return items.filter(item => {
        if (item.mediaType === 'person') {
            return includePersonWhenUnfiltered && !hasItemFilters;
        }

        if (filters.minRating !== undefined && (item.rating || 0) < filters.minRating) return false;
        if (filters.maxRating !== undefined && (item.rating || 0) > filters.maxRating) return false;
        if (filters.minVotes !== undefined && (item.voteCount || 0) < filters.minVotes) return false;

        if (filters.genres && filters.genres.length > 0) {
            const ids = item.genreIds || [];
            const matches = filters.genreMatch === 'all'
                ? filters.genres.every(g => ids.includes(g))
                : filters.genres.some(g => ids.includes(g));
            if (!matches) return false;
        }

        if (filters.language && filters.language.length > 0) {
            if (!item.originalLanguage || !filters.language.includes(item.originalLanguage)) return false;
        }

        if (dateRanges.length > 0) {
            if (!item.releaseDate) return false;
            const inAnyRange = dateRanges.some(
                r => item.releaseDate! >= r.gte && item.releaseDate! <= r.lte
            );
            if (!inAnyRange) return false;
        }

        return true;
    });
}

async function discoverTMDB(
    tmdbType: 'movie' | 'tv',
    filters: SearchFilters,
    sort: SortOption,
    page: number
): Promise<PaginatedSearchResponse> {
    const { fetchTMDB } = await import('@/lib/api/tmdb');
    const baseParams = new URLSearchParams();
    baseParams.set('include_adult', 'false');
    baseParams.set('language', 'en-US');
    baseParams.set('page', String(page));
    baseParams.set('sort_by', getTMDBSortBy(sort, tmdbType));

    if (tmdbType === 'movie') {
        baseParams.set('include_video', 'false');
    }

    // Rating bounds
    if (filters.minRating !== undefined && filters.minRating > 0) {
        baseParams.set('vote_average.gte', String(filters.minRating));
    }
    if (filters.maxRating !== undefined && filters.maxRating < 10) {
        baseParams.set('vote_average.lte', String(filters.maxRating));
    }

    // Vote count threshold (apply sensible default when sorting by rating to avoid 1-vote noise)
    if (filters.minVotes !== undefined && filters.minVotes > 0) {
        baseParams.set('vote_count.gte', String(filters.minVotes));
    } else if (sort === 'rating_desc' || sort === 'rating_asc') {
        baseParams.set('vote_count.gte', '25');
    }

    // Genres (comma = AND, pipe = OR)
    if (filters.genres && filters.genres.length > 0) {
        const sep = filters.genreMatch === 'all' ? ',' : '|';
        baseParams.set('with_genres', filters.genres.join(sep));
    }

    // Keywords (comma = AND, pipe = OR)
    if (filters.keywords && filters.keywords.length > 0) {
        const sep = filters.keywordMatch === 'any' ? '|' : ',';
        baseParams.set('with_keywords', filters.keywords.join(sep));
    }

    // Primary Language (OR via pipe — verified against live TMDB API!)
    if (filters.language && filters.language.length > 0) {
        baseParams.set('with_original_language', filters.language.join('|'));
    }

    // Primary Country (OR via pipe)
    if (filters.country && filters.country.length > 0) {
        baseParams.set('with_origin_country', filters.country.join('|'));
    }

    // Production Companies (OR via pipe)
    if (filters.company && filters.company.length > 0) {
        baseParams.set('with_companies', filters.company.join('|'));
    }

    // Runtime
    if (filters.runtimeMin !== undefined && filters.runtimeMin > 0) {
        baseParams.set('with_runtime.gte', String(filters.runtimeMin));
    }
    if (filters.runtimeMax !== undefined && filters.runtimeMax > 0) {
        baseParams.set('with_runtime.lte', String(filters.runtimeMax));
    }

    // Streaming Providers
    const watchRegion = filters.watchRegion || 'US';
    if (filters.streamingProviders && filters.streamingProviders.length > 0) {
        baseParams.set('with_watch_providers', filters.streamingProviders.join('|'));
        baseParams.set('watch_region', watchRegion);
        baseParams.set('with_watch_monetization_types', 'flatrate');
    }

    // Certification (Movies only supported reliably via certification_country on TMDB /discover/movie)
    if (tmdbType === 'movie' && filters.certification && filters.certification.length > 0) {
        baseParams.set('certification_country', 'US');
        baseParams.set('certification', filters.certification.join('|'));
    }

    // Handle multi-decade date ranges (merge contiguous, fetch non-contiguous in parallel!)
    const dateField = tmdbType === 'tv' ? 'first_air_date' : 'primary_release_date';
    const dateRanges = buildTMDBDateRanges(filters.releaseDecades, filters.releaseYear);

    if (dateRanges.length <= 1) {
        if (dateRanges.length === 1) {
            baseParams.set(`${dateField}.gte`, dateRanges[0].gte);
            baseParams.set(`${dateField}.lte`, dateRanges[0].lte);
        }

        const data = await fetchTMDB<TMDBSearchResponse>(`/discover/${tmdbType}?${baseParams.toString()}`);
        const results = (data.results || []).map(item => mapTMDBResult(item, tmdbType));
        const totalPages = Math.min(data.total_pages || 1, 500);

        return {
            results,
            page,
            totalPages,
            totalResults: data.total_results || results.length,
            hasMore: page < totalPages,
        };
    }

    // Non-contiguous multiple decades (e.g. 1990s + 2020s): query each contiguous range independently
    const responses = await Promise.all(
        dateRanges.map(range => {
            const p = new URLSearchParams(baseParams);
            p.set(`${dateField}.gte`, range.gte);
            p.set(`${dateField}.lte`, range.lte);
            return fetchTMDB<TMDBSearchResponse>(`/discover/${tmdbType}?${p.toString()}`)
                .catch(() => ({ page, results: [], total_pages: 0, total_results: 0 }));
        })
    );

    const seen = new Set<number>();
    const merged: SearchResult[] = [];
    let totalResults = 0;
    let maxTotalPages = 1;

    for (const res of responses) {
        totalResults += res.total_results || 0;
        maxTotalPages = Math.max(maxTotalPages, Math.min(res.total_pages || 1, 500));
        for (const item of res.results || []) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            merged.push(mapTMDBResult(item, tmdbType));
        }
    }

    const effectiveSort: SortOption = sort === 'relevance' ? 'popularity_desc' : sort;
    const sorted = sortResults(merged, effectiveSort);

    return {
        results: sorted,
        page,
        totalPages: maxTotalPages,
        totalResults,
        hasMore: page < maxTotalPages,
    };
}

function mergeGamesWithTMDB(
    tmdbResults: SearchResult[],
    gameResults: SearchResult[],
    query: string,
    maxGames: number = 8
): SearchResult[] {
    if (gameResults.length === 0) return tmdbResults;
    const queryNorm = query.toLowerCase().trim();
    const exactGames = gameResults.filter(g => g.title.toLowerCase().trim() === queryNorm).slice(0, 3);
    const exactIds = new Set(exactGames.map(g => g.id));
    const restGames = gameResults
        .filter(g => !exactIds.has(g.id))
        .slice(0, Math.max(0, maxGames - exactGames.length));

    if (exactGames.length === 0) {
        return [...tmdbResults, ...restGames];
    }

    // Place exact-matching games right after the top TMDb exact matches (or first 3 results)
    let insertIdx = 0;
    for (let i = 0; i < Math.min(tmdbResults.length, 5); i++) {
        if (tmdbResults[i].title.toLowerCase().trim() === queryNorm) {
            insertIdx = i + 1;
        }
    }
    if (insertIdx === 0) insertIdx = Math.min(tmdbResults.length, 3);

    return [
        ...tmdbResults.slice(0, insertIdx),
        ...exactGames,
        ...tmdbResults.slice(insertIdx),
        ...restGames,
    ];
}

export async function advancedSearch(
    filters: SearchFilters,
    sort: SortOption = 'popularity_desc',
    page: number = 1
): Promise<PaginatedSearchResponse> {
    const isAll = !filters.mediaTypes || filters.mediaTypes.length === 0;
    const mediaType: MediaType | 'all' = isAll ? 'all' : filters.mediaTypes[0];

    if (mediaType === 'game') {
        return advancedSearchGames(filters, sort, page);
    }

    if (mediaType === 'person') {
        const q = filters.query?.trim();
        if (!q) return { results: [], page: 1, totalPages: 1, totalResults: 0, hasMore: false };
        const results = await searchTitles(q, 'person');
        return {
            results: sort === 'relevance' ? results : sortResults(results, sort),
            page: 1,
            totalPages: 1,
            totalResults: results.length,
            hasMore: false,
        };
    }

    const trimmedQuery = filters.query?.trim() || '';

    // When a text query is present, TMDB /search/{movie|tv|multi} doesn't support /discover params,
    // so fetch up to 3 pages of text search results and apply supported filters client-side.
    if (trimmedQuery) {
        const { fetchTMDB } = await import('@/lib/api/tmdb');
        const endpoint = isAll ? 'multi' : (mediaType === 'tv' ? 'tv' : 'movie');
        const pagesToFetch = page === 1 ? [1, 2, 3] : [page + 2];

        const hasTMDBOnlyFilters = Boolean(
            (filters.language && filters.language.length > 0) ||
            (filters.country && filters.country.length > 0) ||
            (filters.streamingProviders && filters.streamingProviders.length > 0) ||
            filters.runtimeMin ||
            filters.runtimeMax ||
            (filters.certification && filters.certification.length > 0)
        );

        const [responses, gameResponse] = await Promise.all([
            Promise.all(
                pagesToFetch.map(p =>
                    fetchTMDB<TMDBSearchResponse>(
                        `/search/${endpoint}?query=${encodeURIComponent(trimmedQuery)}&include_adult=false&language=en-US&page=${p}`
                    ).catch(() => ({ page: p, results: [], total_pages: 0, total_results: 0 }))
                )
            ),
            isAll && !hasTMDBOnlyFilters && page === 1
                ? advancedSearchGames(filters, sort, 1).catch(() => ({
                      results: [],
                      page: 1,
                      totalPages: 1,
                      totalResults: 0,
                      hasMore: false,
                  }))
                : Promise.resolve(null),
        ]);

        const seen = new Set<string>();
        const combined: SearchResult[] = [];
        for (const res of responses) {
            for (const item of res.results || []) {
                const resolvedType = (item.media_type as MediaType) || (isAll ? 'movie' : (mediaType === 'tv' ? 'tv' : 'movie'));
                if (isAll && resolvedType !== 'movie' && resolvedType !== 'tv' && resolvedType !== 'person') {
                    continue;
                }
                const key = `${resolvedType}:${item.id}`;
                if (seen.has(key)) continue;
                seen.add(key);
                combined.push(mapTMDBResult(item, resolvedType));
            }
        }

        let filtered = filterTMDBSearchResults(combined, filters, isAll);

        if (gameResponse && gameResponse.results.length > 0) {
            if (sort === 'relevance') {
                filtered = mergeGamesWithTMDB(filtered, gameResponse.results, trimmedQuery, 8);
            } else {
                filtered = sortResults([...filtered, ...gameResponse.results], sort);
            }
        } else if (sort !== 'relevance') {
            filtered = sortResults(filtered, sort);
        }

        const maxTotalPages = Math.max(1, ...responses.map(r => r.total_pages || 1));
        const lastFetchedPage = pagesToFetch[pagesToFetch.length - 1];
        const hasMore = lastFetchedPage < Math.min(maxTotalPages, 20);

        return {
            results: filtered,
            page,
            totalPages: Math.max(1, maxTotalPages - 2),
            totalResults: filtered.length,
            hasMore,
        };
    }

    // Pure Advanced Search (IMDb style): Use TMDB /discover/{movie|tv}
    if (!isAll) {
        const tmdbType: 'movie' | 'tv' = mediaType === 'tv' ? 'tv' : 'movie';
        return discoverTMDB(tmdbType, filters, sort, page);
    }

    // "All" category with no query: query both /discover/movie and /discover/tv in parallel
    const shouldQueryTV = !(filters.certification && filters.certification.length > 0);
    let movieFilters: SearchFilters = filters;
    let tvFilters: SearchFilters = filters;
    let queryMovie = true;
    let queryTV = shouldQueryTV;

    if (filters.genres && filters.genres.length > 0) {
        const meta = await getSearchMetadata().catch(() => null);
        const movieGenreSet = new Set((meta?.movieGenres || FALLBACK_MOVIE_GENRES).map(g => g.value));
        const tvGenreSet = new Set((meta?.tvGenres || FALLBACK_TV_GENRES).map(g => g.value));

        if (filters.genreMatch === 'all') {
            queryMovie = filters.genres.every(id => movieGenreSet.has(id) || !tvGenreSet.has(id));
            queryTV = shouldQueryTV && filters.genres.every(id => tvGenreSet.has(id) || !movieGenreSet.has(id));
        } else {
            const validMovieGenres = filters.genres.filter(id => movieGenreSet.has(id) || !tvGenreSet.has(id));
            const validTVGenres = filters.genres.filter(id => tvGenreSet.has(id) || !movieGenreSet.has(id));

            queryMovie = validMovieGenres.length > 0;
            queryTV = shouldQueryTV && validTVGenres.length > 0;

            movieFilters = { ...filters, genres: validMovieGenres };
            tvFilters = { ...filters, genres: validTVGenres };
        }
    }

    const emptyResp: PaginatedSearchResponse = { results: [], page, totalPages: 1, totalResults: 0, hasMore: false };
    const [movieRes, tvRes] = await Promise.all([
        queryMovie ? discoverTMDB('movie', movieFilters, sort, page).catch(() => emptyResp) : Promise.resolve(emptyResp),
        queryTV ? discoverTMDB('tv', tvFilters, sort, page).catch(() => emptyResp) : Promise.resolve(emptyResp),
    ]);

    const seen = new Set<string>();
    const merged: SearchResult[] = [];
    for (const item of [...movieRes.results, ...tvRes.results]) {
        const key = `${item.mediaType}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
    }

    const effectiveSort: SortOption = sort === 'relevance' ? 'popularity_desc' : sort;
    const sorted = sortResults(merged, effectiveSort);
    const totalResults = movieRes.totalResults + tvRes.totalResults;
    const totalPages = Math.max(movieRes.totalPages, tvRes.totalPages, 1);

    return {
        results: sorted,
        page,
        totalPages,
        totalResults,
        hasMore: movieRes.hasMore || tvRes.hasMore,
    };
}

export async function searchTitles(query: string, type?: MediaType): Promise<SearchResult[]> {
    const useMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

    if (useMock) {
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 800));

        const results: SearchResult[] = [];

        if (!type || type === 'movie') {
            const mockMovies = generateMockItems(4, "movies");
            results.push(...mockMovies.map(item => ({
                id: item.id,
                title: item.title,
                mediaType: 'movie' as MediaType,
                rating: item.rating,
                releaseDate: `${item.year}-01-01`,
                posterPath: item.posterUrl,
                overview: "Mock overview for search result."
            })));
        }

        if (!type || type === 'tv') {
            const mockTV = generateMockItems(4, "tv");
            results.push(...mockTV.map(item => ({
                id: item.id,
                title: item.title,
                mediaType: 'tv' as MediaType,
                rating: item.rating,
                releaseDate: `${item.year}-01-01`,
                posterPath: item.posterUrl,
                overview: "Mock overview for TV result."
            })));
        }

        if (!type || type === 'person') {
            const mockPersons = [1, 2, 3].map(i => ({
                id: `person-${i}`,
                title: `Mock Person ${i}`,
                mediaType: 'person' as MediaType,
                rating: 0,
                posterPath: "",
                overview: "Mock person biography."
            }));
            results.push(...mockPersons);
        }

        if (!type || type === 'game') {
            const mockGames = generateMockItems(4, "games");
            results.push(...mockGames.map(item => ({
                id: item.id,
                title: item.title,
                mediaType: 'game' as MediaType,
                rating: item.rating,
                releaseDate: `${item.year}-01-01`,
                posterPath: item.posterUrl,
                overview: "Mock overview for game result."
            })));
        }

        return results;
    }

    try {
        if (type === 'game') {
            return await searchGames(query);
        }

        const { fetchTMDB } = await import('@/lib/api/tmdb');

        let endpoint = '/search/multi';
        if (type === 'movie') endpoint = '/search/movie';
        else if (type === 'tv') endpoint = '/search/tv';
        else if (type === 'person') endpoint = '/search/person';
        else if (type === 'franchise') endpoint = '/search/collection';

        const isMulti = !type || endpoint === '/search/multi';

        const [mainData, collectionData, gameResults] = await Promise.all([
            fetchTMDB<TMDBSearchResponse>(`${endpoint}?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`),
            isMulti
                ? fetchTMDB<TMDBSearchResponse>(`/search/collection?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`).catch(() => ({ page: 1, results: [], total_pages: 0, total_results: 0 } as TMDBSearchResponse))
                : Promise.resolve({ page: 1, results: [], total_pages: 0, total_results: 0 } as TMDBSearchResponse),
            isMulti
                ? searchGames(query).catch(() => [] as SearchResult[])
                : Promise.resolve([] as SearchResult[]),
        ]);

        const fallbackType: MediaType = type || 'movie';
        const mainResults = mainData.results
            .filter(item => {
                if (endpoint !== '/search/multi') return true;
                return item.media_type === 'movie' || item.media_type === 'tv' || item.media_type === 'person';
            })
            .map(item => mapTMDBResult(item, fallbackType));

        const franchiseResults: SearchResult[] = (collectionData.results || []).slice(0, 3).map(item => ({
            id: String(item.id),
            title: item.name || item.title || "Franchise Collection",
            mediaType: 'franchise' as MediaType,
            posterPath: item.poster_path
                ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
                : undefined,
            backdropPath: item.backdrop_path
                ? `https://image.tmdb.org/t/p/original${item.backdrop_path}`
                : undefined,
            overview: item.overview || 'Franchise collection',
            rating: 0,
            popularity: item.popularity || 0,
        }));

        let combinedResults = mainResults;
        if (isMulti && gameResults.length > 0) {
            combinedResults = mergeGamesWithTMDB(mainResults, gameResults, query, 8);
        }

        if (franchiseResults.length > 0) {
            const queryNorm = query.toLowerCase().trim();
            const directMatch = franchiseResults.find(f => f.title.toLowerCase().includes(queryNorm));
            if (directMatch) {
                return [directMatch, ...combinedResults, ...franchiseResults.filter(f => f.id !== directMatch.id)];
            }
            return [...franchiseResults, ...combinedResults];
        }

        return combinedResults;
    } catch (error: unknown) {
        console.error("Search Service Error:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to fetch search results");
    }
}
