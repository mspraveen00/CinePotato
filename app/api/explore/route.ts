import { NextRequest, NextResponse } from 'next/server';
import {
    getTMDBTrendingAll,
    getTMDBWhatsPopular,
} from '@/lib/services/explore-home-service';
import { PopularTab, TrendingWindow } from '@/lib/constants/explore';

export const dynamic = 'force-dynamic';

const VALID_POPULAR_TABS: PopularTab[] = ['streaming', 'on_tv', 'for_rent', 'in_theaters'];
const VALID_TRENDING_WINDOWS: TrendingWindow[] = ['day', 'week'];

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const section = searchParams.get('section');
    const tab = searchParams.get('tab') || '';

    try {
        if (section === 'trending') {
            const windowParam: TrendingWindow = VALID_TRENDING_WINDOWS.includes(tab as TrendingWindow)
                ? (tab as TrendingWindow)
                : 'day';
            const items = await getTMDBTrendingAll(windowParam);
            return NextResponse.json(items, {
                headers: {
                    'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
                },
            });
        }

        if (section === 'popular') {
            const popularTab: PopularTab = VALID_POPULAR_TABS.includes(tab as PopularTab)
                ? (tab as PopularTab)
                : 'in_theaters';
            const items = await getTMDBWhatsPopular(popularTab);
            return NextResponse.json(items, {
                headers: {
                    'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
                },
            });
        }

        return NextResponse.json({ error: 'Invalid section' }, { status: 400 });
    } catch (error) {
        console.error('API /api/explore error:', error);
        return NextResponse.json({ error: 'Failed to fetch explore data' }, { status: 500 });
    }
}
