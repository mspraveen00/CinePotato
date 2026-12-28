import { NextRequest, NextResponse } from 'next/server';
import { getLatestTrailers } from '@/lib/services/trailer-service';
import { TrailerTabKey } from '@/types/trailers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const tab = (searchParams.get('tab') as TrailerTabKey) || 'popular';
    const typeParam = searchParams.get('type') || searchParams.get('mediaType') || 'movie';
    const mediaType: 'all' | 'movie' | 'tv' =
        typeParam === 'all' ? 'all' : typeParam === 'tv' ? 'tv' : 'movie';

    const validAllTabs: TrailerTabKey[] = ['popular', 'streaming', 'on_tv', 'for_rent', 'in_theaters'];
    const validMovieTabs: TrailerTabKey[] = ['popular', 'in_theaters', 'streaming'];
    const validTVTabs: TrailerTabKey[] = ['popular', 'streaming', 'on_tv'];

    const allowedTabs =
        mediaType === 'all' ? validAllTabs : mediaType === 'tv' ? validTVTabs : validMovieTabs;
    const activeTab = allowedTabs.includes(tab) ? tab : 'popular';

    try {
        const trailers = await getLatestTrailers(activeTab, mediaType);
        return NextResponse.json(trailers, {
            headers: {
                'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
            },
        });
    } catch (error) {
        console.error('API /api/trailers error:', error);
        return NextResponse.json({ error: 'Failed to fetch trailers' }, { status: 500 });
    }
}
