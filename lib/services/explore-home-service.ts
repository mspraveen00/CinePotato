import { fetchTMDB } from '@/lib/api/tmdb';
import { MixedExploreItem, PopularTab, TrendingWindow } from '@/lib/constants/explore';

interface TMDBListItem {
    id: number;
    title?: string;
    name?: string;
    poster_path?: string | null;
    vote_average?: number;
    release_date?: string;
    first_air_date?: string;
    media_type?: string;
    popularity?: number;
}

interface TMDBListResponse {
    results: TMDBListItem[];
}

function mapToMixedItem(item: TMDBListItem, fallbackType: 'movie' | 'tv'): MixedExploreItem {
    const resolvedType: 'movie' | 'tv' = item.media_type === 'tv' ? 'tv' : item.media_type === 'movie' ? 'movie' : fallbackType;
    const rawDate = item.release_date || item.first_air_date || '';
    const year = rawDate ? parseInt(rawDate.slice(0, 4), 10) || 0 : 0;

    return {
        id: String(item.id),
        title: item.title || item.name || 'Untitled',
        posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
        rating: item.vote_average ? parseFloat(item.vote_average.toFixed(1)) : 0,
        year,
        mediaType: resolvedType,
        popularity: item.popularity || 0,
    };
}

function mergeAndSortByPopularity(items: MixedExploreItem[], limit: number): MixedExploreItem[] {
    const seen = new Set<string>();
    const deduped: MixedExploreItem[] = [];

    for (const item of items) {
        const key = `${item.mediaType}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(item);
    }

    deduped.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return deduped.slice(0, limit);
}

export async function getTMDBTrendingAll(
    timeWindow: TrendingWindow = 'day',
    limit = 20
): Promise<MixedExploreItem[]> {
    try {
        const data = await fetchTMDB<TMDBListResponse>(`/trending/all/${timeWindow}?language=en-US`);
        return (data.results || [])
            .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
            .slice(0, limit)
            .map((item) => mapToMixedItem(item, item.media_type === 'tv' ? 'tv' : 'movie'));
    } catch (error) {
        console.error(`Failed to fetch TMDB trending/all/${timeWindow}:`, error);
        return [];
    }
}

export async function getTMDBWhatsPopular(
    tab: PopularTab = 'streaming',
    limit = 20
): Promise<MixedExploreItem[]> {
    try {
        if (tab === 'streaming') {
            const [movies, tv] = await Promise.all([
                fetchTMDB<TMDBListResponse>(
                    '/discover/movie?watch_region=US&with_watch_monetization_types=flatrate&sort_by=popularity.desc&language=en-US'
                ).catch(() => ({ results: [] })),
                fetchTMDB<TMDBListResponse>(
                    '/discover/tv?watch_region=US&with_watch_monetization_types=flatrate&sort_by=popularity.desc&language=en-US'
                ).catch(() => ({ results: [] })),
            ]);

            const combined = [
                ...(movies.results || []).map((item) => mapToMixedItem(item, 'movie')),
                ...(tv.results || []).map((item) => mapToMixedItem(item, 'tv')),
            ];
            return mergeAndSortByPopularity(combined, limit);
        }

        if (tab === 'on_tv') {
            const data = await fetchTMDB<TMDBListResponse>('/tv/on_the_air?watch_region=US&language=en-US');
            return (data.results || []).slice(0, limit).map((item) => mapToMixedItem(item, 'tv'));
        }

        if (tab === 'for_rent') {
            const data = await fetchTMDB<TMDBListResponse>(
                '/discover/movie?watch_region=US&with_watch_monetization_types=rent&sort_by=popularity.desc&language=en-US'
            );
            return (data.results || []).slice(0, limit).map((item) => mapToMixedItem(item, 'movie'));
        }

        // in_theaters
        const data = await fetchTMDB<TMDBListResponse>('/movie/now_playing?region=US&language=en-US');
        return (data.results || []).slice(0, limit).map((item) => mapToMixedItem(item, 'movie'));
    } catch (error) {
        console.error(`Failed to fetch TMDB popular (${tab}):`, error);
        return [];
    }
}
