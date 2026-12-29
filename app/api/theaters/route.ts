import { NextRequest, NextResponse } from "next/server";
import { getRecentTheatricalReleases } from "@/lib/services/in-theaters-service";
import { DEFAULT_THEATRICAL_COUNTRY_CODE } from "@/lib/constants/theaters";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const rawRegion = (
        request.nextUrl.searchParams.get("region") || DEFAULT_THEATRICAL_COUNTRY_CODE
    ).toUpperCase();
    const region = /^[A-Z]{2}$/.test(rawRegion)
        ? rawRegion
        : DEFAULT_THEATRICAL_COUNTRY_CODE;

    const rawLang = (request.nextUrl.searchParams.get("lang") || "all").toLowerCase();
    const language = /^[a-z]{2}$/.test(rawLang) ? rawLang : "all";

    try {
        const items = await getRecentTheatricalReleases({
            region,
            language,
            limit: 20,
        });

        return NextResponse.json(items, {
            headers: {
                "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
            },
        });
    } catch (error) {
        console.error("API /api/theaters error:", error);
        return NextResponse.json(
            { error: "Failed to fetch recent theatrical releases" },
            { status: 500 }
        );
    }
}
