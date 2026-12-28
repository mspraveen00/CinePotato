export type MediaType = 'movie' | 'tv' | 'game' | 'person' | 'episode' | 'franchise';

export type SearchCategory = 'all' | 'movie' | 'tv' | 'game' | 'person';

export interface FilterOption {
    label: string;
    value: string;
    sublabel?: string;
}

export interface SearchResult {
    id: string;
    title: string;
    originalTitle?: string;
    mediaType: MediaType;
    posterPath?: string;
    backdropPath?: string;
    releaseDate?: string; // YYYY-MM-DD
    overview?: string;
    rating?: number; // 0-10
    voteCount?: number;
    popularity?: number;
    genreIds?: number[];
    originalLanguage?: string;

    // Specific fields
    seasonNumber?: number;
    episodeNumber?: number;
    parentSeriesTitle?: string; // For episodes
    knownFor?: SearchResult[]; // For people
    awards?: string[];
    awardCategories?: string[];
}

export interface PaginatedSearchResponse {
    results: SearchResult[];
    page: number;
    totalPages: number;
    totalResults: number;
    hasMore: boolean;
}

export interface SearchFilters {
    query: string;
    mediaTypes: MediaType[];
    genres?: number[];
    genreMatch?: 'any' | 'all';
    minRating?: number;
    maxRating?: number;
    minVotes?: number;
    releaseYear?: number;
    releaseDecades?: number[]; // e.g. [2020, 1990] (1900 = Pre-1950)
    runtimeMin?: number;
    runtimeMax?: number;
    certification?: string[];
    streamingProviders?: string[]; // TMDB watch provider IDs
    watchRegion?: string; // ISO 3166-1 code, default 'US'
    language?: string[]; // ISO 639-1 codes
    country?: string[]; // ISO 3166-1 codes
    company?: string[]; // TMDB/IGDB company IDs
    companyOptions?: FilterOption[]; // Labels for selected companies
    userStatus?: 'seen' | 'unseen' | 'all';
    keywords?: string[]; // TMDB/IGDB keyword IDs
    keywordOptions?: FilterOption[]; // Labels for selected keywords
    keywordMatch?: 'any' | 'all';

    // Game specific
    platforms?: string[];
    developers?: string[];
    publishers?: string[];
}

export interface SearchMetadata {
    languages: FilterOption[];
    countries: FilterOption[];
    movieGenres: { label: string; value: number }[];
    tvGenres: { label: string; value: number }[];
    gameGenres: { label: string; value: number }[];
}

export type SortOption =
    | 'relevance'
    | 'rating_desc'
    | 'rating_asc'
    | 'popularity_desc'
    | 'popularity_asc'
    | 'date_desc'
    | 'date_asc'
    | 'votes_desc'
    | 'votes_asc';
