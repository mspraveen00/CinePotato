"use server";

import { FilterOption, PaginatedSearchResponse, SearchFilters, SearchResult, SortOption } from '@/types/search';
import { ExploreItem } from '@/lib/constants/explore';

interface IGDBGame {
    id: number;
    name: string;
    cover?: {
        image_id: string;
    };
    first_release_date?: number; // Unix timestamp
    summary?: string;
    total_rating?: number;
    total_rating_count?: number;
    rating?: number;
    rating_count?: number;
    hypes?: number;
    follows?: number;
    genres?: number[];
}

interface IGDBNamedEntity {
    id: number;
    name: string;
}

const DEFAULT_GAME_GENRES: { label: string; value: number }[] = [
    { label: 'Role-playing (RPG)', value: 12 },
    { label: 'Shooter', value: 5 },
    { label: 'Adventure', value: 31 },
    { label: 'Strategy', value: 15 },
    { label: 'Platform', value: 8 },
    { label: 'Fighting', value: 4 },
    { label: 'Puzzle', value: 9 },
    { label: 'Racing', value: 10 },
    { label: 'Sport', value: 14 },
    { label: 'Simulator', value: 13 },
    { label: "Hack and slash/Beat 'em up", value: 25 },
    { label: 'Real Time Strategy (RTS)', value: 11 },
    { label: 'Turn-based strategy (TBS)', value: 16 },
    { label: 'Tactical', value: 24 },
    { label: 'Indie', value: 32 },
    { label: 'Arcade', value: 33 },
    { label: 'Music', value: 7 },
    { label: 'Visual Novel', value: 34 },
    { label: 'Point-and-click', value: 2 },
    { label: 'Card & Board Game', value: 35 },
    { label: 'MOBA', value: 36 },
    { label: 'Quiz/Trivia', value: 26 },
    { label: 'Pinball', value: 30 },
];

const PLATFORM_FILTER_CLAUSES: Record<string, string> = {
    pc: 'platforms = (6,14,3)',
    ps: 'platforms.platform_family = 1',
    xbox: 'platforms.platform_family = 2',
    switch: 'platforms = (130,508)',
    nintendo: 'platforms.platform_family = 5',
    mobile: 'platforms = (34,39)',
};

function escapeApicalypseString(input: string): string {
    return input.replace(/\\/g, '\\\\').replace(/"/g, '\\"').trim();
}

function mapIGDBGame(game: IGDBGame): SearchResult {
    const imageId = game.cover?.image_id;
    const releaseDate = game.first_release_date
        ? new Date(game.first_release_date * 1000).toISOString().split('T')[0]
        : undefined;
    const rawRating = game.total_rating ?? game.rating;
    const rawVotes = game.total_rating_count ?? game.rating_count;

    return {
        id: String(game.id),
        title: game.name,
        mediaType: 'game',
        posterPath: imageId
            ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg`
            : undefined,
        releaseDate,
        overview: game.summary,
        rating: rawRating ? parseFloat((rawRating / 10).toFixed(1)) : 0,
        voteCount: rawVotes,
        popularity: game.follows ?? game.hypes ?? rawVotes ?? 0,
        genreIds: game.genres,
    };
}

function buildIGDBDateWhereClause(decades?: number[], specificYear?: number): string | null {
    if (specificYear && (!decades || decades.length <= 1)) {
        const start = Math.floor(Date.UTC(specificYear, 0, 1) / 1000);
        const end = Math.floor(Date.UTC(specificYear, 11, 31, 23, 59, 59) / 1000);
        return `(first_release_date >= ${start} & first_release_date <= ${end})`;
    }

    if (!decades || decades.length === 0) return null;

    const ranges = decades
        .map(d => (d === 1900 ? { start: 1900, end: 1949 } : { start: d, end: d + 9 }))
        .sort((a, b) => a.start - b.start);

    const merged: { start: number; end: number }[] = [];
    for (const r of ranges) {
        const last = merged[merged.length - 1];
        if (last && r.start <= last.end + 1) {
            last.end = Math.max(last.end, r.end);
        } else {
            merged.push({ ...r });
        }
    }

    const clauses = merged.map(r => {
        const startTs = Math.floor(Date.UTC(r.start, 0, 1) / 1000);
        const endTs = Math.floor(Date.UTC(r.end, 11, 31, 23, 59, 59) / 1000);
        return `(first_release_date >= ${startTs} & first_release_date <= ${endTs})`;
    });

    return clauses.length === 1 ? clauses[0] : `(${clauses.join(' | ')})`;
}

export async function searchGames(query: string): Promise<SearchResult[]> {
    try {
        const escaped = escapeApicalypseString(query);
        const body = `
            search "${escaped}";
            fields name, cover.image_id, first_release_date, summary, total_rating, total_rating_count, follows, genres;
            limit 40;
        `;

        const { fetchIGDB } = await import('@/lib/api/igdb');
        const data: IGDBGame[] = await fetchIGDB('games', body);
        return data.map(mapIGDBGame);
    } catch (error: unknown) {
        console.error("Game Search Service Error:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to fetch game results");
    }
}

export async function getIGDBGenres(): Promise<{ label: string; value: number }[]> {
    try {
        const { fetchIGDB } = await import('@/lib/api/igdb');
        const data: IGDBNamedEntity[] = await fetchIGDB('genres', 'fields id, name; limit 50;');
        if (!Array.isArray(data) || data.length === 0) return DEFAULT_GAME_GENRES;
        return data
            .map(g => ({ label: g.name, value: g.id }))
            .sort((a, b) => a.label.localeCompare(b.label));
    } catch {
        return DEFAULT_GAME_GENRES;
    }
}

export async function searchIGDBKeywords(query: string): Promise<FilterOption[]> {
    const escaped = escapeApicalypseString(query);
    if (!escaped) return [];
    try {
        const { fetchIGDB } = await import('@/lib/api/igdb');
        const data: IGDBNamedEntity[] = await fetchIGDB(
            'keywords',
            `fields id, name; where name ~ *"${escaped}"*; limit 20;`
        );
        return (data || []).map(k => ({ label: k.name, value: String(k.id) }));
    } catch (error) {
        console.warn("IGDB Keyword search failed:", error);
        return [];
    }
}

export async function searchIGDBCompanies(query: string): Promise<FilterOption[]> {
    const escaped = escapeApicalypseString(query);
    if (!escaped) return [];
    try {
        const { fetchIGDB } = await import('@/lib/api/igdb');
        const data: IGDBNamedEntity[] = await fetchIGDB(
            'companies',
            `fields id, name; where name ~ *"${escaped}"*; limit 20;`
        );
        return (data || []).map(c => ({ label: c.name, value: String(c.id) }));
    } catch (error) {
        console.warn("IGDB Company search failed:", error);
        return [];
    }
}

export async function advancedSearchGames(
    filters: SearchFilters,
    sort: SortOption = 'popularity_desc',
    page: number = 1
): Promise<PaginatedSearchResponse> {
    const PAGE_SIZE = 24;
    const offset = Math.max(0, (page - 1) * PAGE_SIZE);
    const hasTextQuery = Boolean(filters.query?.trim());

    try {
        const { fetchIGDB } = await import('@/lib/api/igdb');
        const whereParts: string[] = ['version_parent = null'];

        if (filters.genres && filters.genres.length > 0) {
            const validIds = filters.genres.filter(Number.isFinite);
            if (validIds.length > 0) {
                const op = filters.genreMatch === 'all' ? '&' : '';
                if (op === '&') {
                    whereParts.push(`genres = [${validIds.join(',')}]`);
                } else {
                    whereParts.push(`genres = (${validIds.join(',')})`);
                }
            }
        }

        if (filters.keywords && filters.keywords.length > 0) {
            const validIds = filters.keywords.map(k => Number(k)).filter(Number.isFinite);
            if (validIds.length > 0) {
                if (filters.keywordMatch === 'any') {
                    whereParts.push(`keywords = (${validIds.join(',')})`);
                } else {
                    whereParts.push(`keywords = [${validIds.join(',')}]`);
                }
            }
        }

        if (filters.company && filters.company.length > 0) {
            const validIds = filters.company.map(c => Number(c)).filter(Number.isFinite);
            if (validIds.length > 0) {
                whereParts.push(`involved_companies.company = (${validIds.join(',')})`);
            }
        }

        if (filters.platforms && filters.platforms.length > 0) {
            const clauses = filters.platforms
                .map(p => PLATFORM_FILTER_CLAUSES[p])
                .filter(Boolean);
            if (clauses.length === 1) {
                whereParts.push(clauses[0]);
            } else if (clauses.length > 1) {
                whereParts.push(`(${clauses.join(' | ')})`);
            }
        }

        if (filters.minRating !== undefined && filters.minRating > 0) {
            whereParts.push(`total_rating >= ${filters.minRating * 10}`);
        }
        if (filters.maxRating !== undefined && filters.maxRating < 10) {
            whereParts.push(`total_rating <= ${filters.maxRating * 10}`);
        }

        if (filters.minVotes !== undefined && filters.minVotes > 0) {
            whereParts.push(`total_rating_count >= ${filters.minVotes}`);
        } else if (sort === 'rating_desc' || sort === 'rating_asc') {
            whereParts.push('total_rating_count >= 10');
        }

        const dateClause = buildIGDBDateWhereClause(filters.releaseDecades, filters.releaseYear);
        if (dateClause) {
            whereParts.push(dateClause);
        }

        let sortClause = 'sort total_rating_count desc;';
        if (hasTextQuery && sort === 'relevance') {
            sortClause = ''; // IGDB forbids combining search and sort
        } else {
            switch (sort) {
                case 'rating_desc':
                    sortClause = 'sort total_rating desc;';
                    break;
                case 'rating_asc':
                    sortClause = 'sort total_rating asc;';
                    break;
                case 'date_desc':
                    sortClause = 'sort first_release_date desc;';
                    break;
                case 'date_asc':
                    sortClause = 'sort first_release_date asc;';
                    break;
                case 'votes_desc':
                    sortClause = 'sort total_rating_count desc;';
                    break;
                case 'votes_asc':
                    sortClause = 'sort total_rating_count asc;';
                    break;
                case 'popularity_asc':
                    sortClause = 'sort total_rating_count asc;';
                    break;
                case 'popularity_desc':
                case 'relevance':
                default:
                    sortClause = 'sort total_rating_count desc;';
                    break;
            }
        }

        const whereStr = whereParts.length > 0 ? `where ${whereParts.join(' & ')};` : '';
        const searchLine = hasTextQuery ? `search "${escapeApicalypseString(filters.query)}";` : '';
        // Note: IGDB does not allow `sort` when `search` is used.
        const effectiveSort = hasTextQuery ? '' : sortClause;

        const queryBody = `
            ${searchLine}
            fields name, cover.image_id, first_release_date, summary, total_rating, total_rating_count, follows, hypes, genres;
            ${whereStr}
            ${effectiveSort}
            limit ${PAGE_SIZE + 1};
            offset ${offset};
        `;

        const raw: IGDBGame[] = await fetchIGDB('games', queryBody);
        const hasMore = raw.length > PAGE_SIZE;
        let results = raw.slice(0, PAGE_SIZE).map(mapIGDBGame);

        // If IGDB search was combined with a sort option, sort client-side
        if (hasTextQuery && sort !== 'relevance') {
            results = sortResultsLocal(results, sort);
        }

        // Fetch total count on first page (best effort)
        let totalResults = offset + results.length + (hasMore ? 1 : 0);
        if (page === 1 && !hasTextQuery) {
            try {
                const countRes = await fetchIGDB<{ count: number }>('games/count', whereStr || 'where id != null;');
                if (typeof countRes?.count === 'number') {
                    totalResults = countRes.count;
                }
            } catch {
                // ignore count failure
            }
        }

        const totalPages = Math.max(1, Math.ceil(totalResults / PAGE_SIZE));
        return {
            results,
            page,
            totalPages,
            totalResults,
            hasMore,
        };
    } catch (error: unknown) {
        console.error("Advanced Game Search Error:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to fetch games");
    }
}

function sortResultsLocal(items: SearchResult[], sort: SortOption): SearchResult[] {
    const copy = [...items];
    copy.sort((a, b) => {
        switch (sort) {
            case 'rating_desc': return (b.rating || 0) - (a.rating || 0);
            case 'rating_asc': return (a.rating || 0) - (b.rating || 0);
            case 'popularity_desc': return (b.popularity || 0) - (a.popularity || 0);
            case 'popularity_asc': return (a.popularity || 0) - (b.popularity || 0);
            case 'votes_desc': return (b.voteCount || 0) - (a.voteCount || 0);
            case 'votes_asc': return (a.voteCount || 0) - (b.voteCount || 0);
            case 'date_desc': return (b.releaseDate || '0000').localeCompare(a.releaseDate || '0000');
            case 'date_asc': return (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999');
            default: return 0;
        }
    });
    return copy;
}

// -----------------------------------------------------------------------------
// Explore Shelf Data Fetching
// -----------------------------------------------------------------------------

export async function getExploreGames(shelfId: string, limit: number = 10): Promise<ExploreItem[]> {
    try {
        let queryBody = '';
        const currentTimestamp = Math.floor(Date.now() / 1000);

        switch (shelfId) {
            case 'trending_games':
                queryBody = `
                    fields name, cover.image_id, first_release_date, total_rating;
                    sort popularity desc;
                    limit ${limit};
                `;
                break;
            case 'anticipated_games':
                queryBody = `
                    fields name, cover.image_id, first_release_date, total_rating;
                    where first_release_date > ${currentTimestamp} & hypes != null;
                    sort hypes desc;
                    limit ${limit};
                `;
                break;
            case 'top_rated_games':
                queryBody = `
                    fields name, cover.image_id, first_release_date, total_rating;
                    where total_rating_count >= 100;
                    sort total_rating desc;
                    limit ${limit};
                `;
                break;
            case 'best_selling_games':
                queryBody = `
                    fields name, cover.image_id, first_release_date, total_rating;
                    where follows != null;
                    sort follows desc;
                    limit ${limit};
                `;
                break;
            case 'award_winning_games':
                queryBody = `
                    fields name, cover.image_id, first_release_date, total_rating;
                    where rating != null;
                    sort rating desc;
                    limit ${limit};
                `;
                break;
            default:
                return [];
        }

        const { fetchIGDB } = await import('@/lib/api/igdb');
        const data: IGDBGame[] = await fetchIGDB('games', queryBody);

        return data.slice(0, limit).map(game => {
            const imageId = game.cover?.image_id;
            const releaseDate = game.first_release_date
                ? new Date(game.first_release_date * 1000)
                : null;

            return {
                id: String(game.id),
                title: game.name,
                posterUrl: imageId
                    ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg`
                    : '',
                rating: game.total_rating ? parseFloat((game.total_rating / 10).toFixed(1)) : 0,
                year: releaseDate ? releaseDate.getFullYear() : 0,
            };
        });
    } catch (error) {
        console.error(`Failed to fetch explore games for shelf ${shelfId}:`, error);
        return [];
    }
}
