import { fetchTMDB } from '@/lib/api/tmdb';
import { TrailerItem, TrailerTabKey } from '@/types/trailers';
import { TrailerVideo } from '@/types/title';

interface TMDBRawItem {
    id: number;
    title?: string;
    name?: string;
    backdrop_path?: string | null;
    poster_path?: string | null;
    media_type?: string;
    popularity?: number;
}

interface TaggedTMDBItem extends TMDBRawItem {
    resolvedMediaType: 'movie' | 'tv';
}

interface TMDBRawListResponse {
    results: TMDBRawItem[];
}

interface TMDBVideoResult {
    id: string;
    key: string;
    name: string;
    site: string;
    type: string;
    official: boolean;
    published_at?: string;
}

interface TMDBVideosResponse {
    results: TMDBVideoResult[];
}

const MOVIE_ENDPOINTS: Record<string, string> = {
    popular: '/trending/movie/day',
    in_theaters: '/movie/now_playing?region=US',
    streaming: '/discover/movie?watch_region=US&with_watch_monetization_types=flatrate&sort_by=popularity.desc',
};

const TV_ENDPOINTS: Record<string, string> = {
    popular: '/trending/tv/day',
    streaming: '/discover/tv?watch_region=US&with_watch_monetization_types=flatrate&sort_by=popularity.desc',
    on_tv: '/tv/on_the_air?watch_region=US&sort_by=popularity.desc',
};

async function fetchTrailerCandidates(
    tab: TrailerTabKey,
    mediaType: 'all' | 'movie' | 'tv'
): Promise<TaggedTMDBItem[]> {
    if (mediaType === 'all') {
        if (tab === 'popular') {
            const data = await fetchTMDB<TMDBRawListResponse>('/trending/all/day');
            return (data.results || [])
                .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
                .map((item) => ({
                    ...item,
                    resolvedMediaType: item.media_type === 'tv' ? 'tv' : 'movie',
                }));
        }

        if (tab === 'streaming') {
            const [movies, tv] = await Promise.all([
                fetchTMDB<TMDBRawListResponse>(MOVIE_ENDPOINTS.streaming).catch(() => ({ results: [] })),
                fetchTMDB<TMDBRawListResponse>(TV_ENDPOINTS.streaming).catch(() => ({ results: [] })),
            ]);
            const combined: TaggedTMDBItem[] = [
                ...(movies.results || []).map((item) => ({ ...item, resolvedMediaType: 'movie' as const })),
                ...(tv.results || []).map((item) => ({ ...item, resolvedMediaType: 'tv' as const })),
            ];
            combined.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
            return combined;
        }

        if (tab === 'on_tv') {
            const data = await fetchTMDB<TMDBRawListResponse>(TV_ENDPOINTS.on_tv);
            return (data.results || []).map((item) => ({ ...item, resolvedMediaType: 'tv' }));
        }

        if (tab === 'for_rent') {
            const data = await fetchTMDB<TMDBRawListResponse>(
                '/discover/movie?watch_region=US&with_watch_monetization_types=rent&sort_by=popularity.desc'
            );
            return (data.results || []).map((item) => ({ ...item, resolvedMediaType: 'movie' }));
        }

        // in_theaters
        const data = await fetchTMDB<TMDBRawListResponse>(MOVIE_ENDPOINTS.in_theaters);
        return (data.results || []).map((item) => ({ ...item, resolvedMediaType: 'movie' }));
    }

    const endpointMap = mediaType === 'tv' ? TV_ENDPOINTS : MOVIE_ENDPOINTS;
    const endpoint = endpointMap[tab] || endpointMap.popular;
    const data = await fetchTMDB<TMDBRawListResponse>(endpoint);
    return (data.results || []).map((item) => ({ ...item, resolvedMediaType: mediaType }));
}

export async function getLatestTrailers(
    tab: TrailerTabKey = 'popular',
    mediaType: 'all' | 'movie' | 'tv' = 'movie',
    limit = 12
): Promise<TrailerItem[]> {
    try {
        const rawItems = (await fetchTrailerCandidates(tab, mediaType)).slice(0, 16);

        const trailerItemsWithNulls = await Promise.all(
            rawItems.map(async (item): Promise<TrailerItem | null> => {
                const itemMediaType = item.resolvedMediaType;

                try {
                    const videoData = await fetchTMDB<TMDBVideosResponse>(`/${itemMediaType}/${item.id}/videos`);
                    const ytVideos = (videoData.results || []).filter((v) => v.site === 'YouTube');

                    if (!ytVideos.length) return null;

                    // Prioritize official trailers, then any trailers, then official teasers, then any teaser
                    const trailersAndTeasers = ytVideos.filter((v) =>
                        ['Trailer', 'Teaser'].includes(v.type)
                    );

                    // Sort by published_at desc if available
                    trailersAndTeasers.sort(
                        (a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime()
                    );

                    const bestVideo =
                        trailersAndTeasers.find((v) => v.official && v.type === 'Trailer') ||
                        trailersAndTeasers.find((v) => v.type === 'Trailer') ||
                        trailersAndTeasers.find((v) => v.official && v.type === 'Teaser') ||
                        trailersAndTeasers[0] ||
                        ytVideos[0];

                    if (!bestVideo) return null;

                    const title = item.title || item.name || 'Untitled';
                    const backdropUrl = item.backdrop_path
                        ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}`
                        : `https://img.youtube.com/vi/${bestVideo.key}/hqdefault.jpg`;

                    const mappedTrailers: TrailerVideo[] = ytVideos.map((v) => ({
                        id: v.id,
                        key: v.key,
                        name: v.name,
                        site: v.site,
                        type: v.type,
                        official: v.official,
                    }));

                    return {
                        id: String(item.id),
                        title,
                        subtitle: bestVideo.name || 'Official Trailer',
                        backdropUrl,
                        mediaType: itemMediaType,
                        videoKey: bestVideo.key,
                        videoName: bestVideo.name,
                        trailers: mappedTrailers,
                    };
                } catch {
                    return null;
                }
            })
        );

        const validTrailers = trailerItemsWithNulls.filter((item): item is TrailerItem => item !== null);
        return validTrailers.slice(0, limit);
    } catch (error) {
        console.error(`Failed to fetch latest trailers for mediaType ${mediaType}, tab ${tab}:`, error);
        return [];
    }
}
