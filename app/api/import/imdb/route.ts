import { NextRequest, NextResponse } from 'next/server';
import { fetchTMDB } from '@/lib/api/tmdb';
import { classifyTitleType, formatRuntime, type ImdbBatchResponse, type ImdbCsvRow } from '@/lib/imdb-import';
import type { ListItem } from '@/lib/store/user-lists-store';

interface TmdbMovieResult {
    id: number;
    title?: string;
    original_title?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    release_date?: string;
    vote_average?: number;
}

interface TmdbTvResult {
    id: number;
    name?: string;
    original_name?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    first_air_date?: string;
    vote_average?: number;
}

interface TmdbEpisodeResult {
    id: number;
    name?: string;
    still_path?: string | null;
    air_date?: string;
    vote_average?: number;
    show_id: number;
    season_number: number;
    episode_number: number;
    runtime?: number | null;
}

interface TmdbFindResponse {
    movie_results?: TmdbMovieResult[];
    tv_results?: TmdbTvResult[];
    tv_episode_results?: TmdbEpisodeResult[];
}

interface TmdbShowSummary {
    id: number;
    name?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
}

const MAX_BATCH_SIZE = 25;

function parseYear(dateStr?: string, fallback?: number): number | undefined {
    if (dateStr && /^\d{4}/.test(dateStr)) {
        const y = parseInt(dateStr.slice(0, 4), 10);
        if (Number.isFinite(y)) return y;
    }
    return fallback;
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const items: ImdbCsvRow[] = Array.isArray(body?.items) ? body.items : [];

        if (items.length === 0) {
            return NextResponse.json({ matched: [], unmatched: [] } satisfies ImdbBatchResponse);
        }

        if (items.length > MAX_BATCH_SIZE) {
            return NextResponse.json(
                { error: `Batch size exceeds limit of ${MAX_BATCH_SIZE}` },
                { status: 400 }
            );
        }

        // Cache parent show metadata within the batch so episodes of the same show only fetch once
        const showCache = new Map<number, TmdbShowSummary | null>();

        const getShowSummary = async (showId: number): Promise<TmdbShowSummary | null> => {
            if (showCache.has(showId)) return showCache.get(showId) ?? null;
            try {
                const show = await fetchTMDB<TmdbShowSummary>(`/tv/${showId}`);
                showCache.set(showId, show);
                return show;
            } catch {
                showCache.set(showId, null);
                return null;
            }
        };

        const matched: ImdbBatchResponse['matched'] = [];
        const unmatched: ImdbBatchResponse['unmatched'] = [];

        await Promise.all(
            items.map(async (row) => {
                const imdbId = (row?.constId || '').trim().toLowerCase();
                if (!/^tt\d+$/.test(imdbId)) {
                    unmatched.push(row);
                    return;
                }

                try {
                    const data = await fetchTMDB<TmdbFindResponse>(
                        `/find/${encodeURIComponent(imdbId)}?external_source=imdb_id`
                    );

                    const preferred = classifyTitleType(row.titleType || '');
                    const movie = data.movie_results?.[0];
                    const tv = data.tv_results?.[0];
                    const ep = data.tv_episode_results?.[0];

                    // Pick the result matching IMDb's Title Type first, then fall back to any available bucket
                    let pickedKind: 'movie' | 'tv' | 'episode' | null = null;
                    if (preferred === 'episode' && ep) pickedKind = 'episode';
                    else if (preferred === 'tv' && tv) pickedKind = 'tv';
                    else if (preferred === 'movie' && movie) pickedKind = 'movie';
                    else if (ep) pickedKind = 'episode';
                    else if (tv) pickedKind = 'tv';
                    else if (movie) pickedKind = 'movie';

                    if (!pickedKind) {
                        unmatched.push(row);
                        return;
                    }

                    if (pickedKind === 'movie' && movie) {
                        const listItem: ListItem = {
                            id: movie.id,
                            title: movie.title || row.title,
                            poster_path: movie.poster_path || '',
                            backdrop_path: movie.backdrop_path || undefined,
                            media_type: 'movie',
                            release_year: parseYear(movie.release_date, row.year),
                            runtime_or_episodes: formatRuntime(row.runtimeMins),
                            rating_imdb: row.imdbRating,
                            rating_tmdb: movie.vote_average ? Math.round(movie.vote_average * 10) / 10 : undefined,
                            rating_user: row.yourRating,
                            genres: row.genres,
                            added_at: row.addedAt || Date.now(),
                        };
                        matched.push({ imdbId, item: listItem, sourceRow: row });
                        return;
                    }

                    if (pickedKind === 'tv' && tv) {
                        const listItem: ListItem = {
                            id: tv.id,
                            title: tv.name || row.title,
                            poster_path: tv.poster_path || '',
                            backdrop_path: tv.backdrop_path || undefined,
                            media_type: 'tv',
                            release_year: parseYear(tv.first_air_date, row.year),
                            runtime_or_episodes: formatRuntime(row.runtimeMins),
                            rating_imdb: row.imdbRating,
                            rating_tmdb: tv.vote_average ? Math.round(tv.vote_average * 10) / 10 : undefined,
                            rating_user: row.yourRating,
                            genres: row.genres,
                            added_at: row.addedAt || Date.now(),
                        };
                        matched.push({ imdbId, item: listItem, sourceRow: row });
                        return;
                    }

                    if (pickedKind === 'episode' && ep) {
                        const show = await getShowSummary(ep.show_id);
                        const epLabel = `S${ep.season_number}.E${ep.episode_number}`;
                        const epName = ep.name || row.title;
                        const displayTitle = show?.name
                            ? `${show.name} · ${epLabel} · ${epName}`
                            : `${epLabel} · ${epName}`;

                        const listItem: ListItem = {
                            id: ep.id,
                            title: displayTitle,
                            poster_path: show?.poster_path || ep.still_path || '',
                            backdrop_path: ep.still_path || show?.backdrop_path || undefined,
                            media_type: 'episode',
                            release_year: parseYear(ep.air_date, row.year),
                            runtime_or_episodes: formatRuntime(ep.runtime ?? row.runtimeMins),
                            rating_imdb: row.imdbRating,
                            rating_tmdb: ep.vote_average ? Math.round(ep.vote_average * 10) / 10 : undefined,
                            rating_user: row.yourRating,
                            genres: row.genres,
                            added_at: row.addedAt || Date.now(),
                            custom_href: `/tv/${ep.show_id}/season/${ep.season_number}/episode/${ep.episode_number}`,
                        };
                        matched.push({ imdbId, item: listItem, sourceRow: row });
                        return;
                    }

                    unmatched.push(row);
                } catch {
                    unmatched.push(row);
                }
            })
        );

        return NextResponse.json({ matched, unmatched } satisfies ImdbBatchResponse);
    } catch (error) {
        console.error('IMDb import batch error:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to process IMDb import batch' },
            { status: 500 }
        );
    }
}
