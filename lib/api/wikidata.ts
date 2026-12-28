import { AwardItem, TechnicalDetails } from '@/types/title';

interface WikidataSparqlResponse<T> {
    results?: {
        bindings?: T[];
    };
}

interface AwardBinding {
    awardLabel?: { value?: string };
    type?: { value?: string };
    year?: { value?: string };
}

interface TechnicalBinding {
    aspectRatioLabel?: { value?: string };
    colorLabel?: { value?: string };
    locationLabel?: { value?: string };
}

async function runWikidataSparql<T>(query: string): Promise<T[]> {
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;

    try {
        const res = await fetch(url, {
            signal: AbortSignal.timeout(4000),
            headers: {
                Accept: 'application/sparql-results+json',
                'User-Agent': 'CinePotato/1.0 (https://github.com/CinePotato)',
            },
            next: { revalidate: 86400 },
        });

        if (!res.ok) return [];
        const data = (await res.json()) as WikidataSparqlResponse<T>;
        return data.results?.bindings ?? [];
    } catch {
        return [];
    }
}

/**
 * Fetches structured awards (wins and nominations) from Wikidata SPARQL for a given Q-ID.
 * Returns an empty array on timeout or error so title pages never fail to render.
 */
export async function fetchWikidataAwards(wikidataId?: string | null): Promise<AwardItem[]> {
    if (!wikidataId || !/^Q\d+$/.test(wikidataId)) {
        return [];
    }

    const query = `
        SELECT ?awardLabel ?type (MIN(YEAR(?date)) AS ?year) WHERE {
            {
                wd:${wikidataId} p:P166 ?stmt .
                ?stmt ps:P166 ?award .
                BIND("won" AS ?type)
                OPTIONAL { ?stmt pq:P585 ?date . }
            }
            UNION
            {
                wd:${wikidataId} p:P1411 ?stmt .
                ?stmt ps:P1411 ?award .
                BIND("nominated" AS ?type)
                OPTIONAL { ?stmt pq:P585 ?date . }
            }
            SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
        }
        GROUP BY ?awardLabel ?type
        ORDER BY DESC(?type) DESC(?year) ?awardLabel
        LIMIT 40
    `.trim();

    const bindings = await runWikidataSparql<AwardBinding>(query);
    const seen = new Set<string>();
    const awards: AwardItem[] = [];

    for (const row of bindings) {
        const name = row.awardLabel?.value?.trim();
        const type = row.type?.value === 'won' ? 'won' : 'nominated';
        const year = row.year?.value?.trim();

        if (!name || /^Q\d+$/.test(name)) continue;

        const dedupeKey = `${type}:${name.toLowerCase()}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        awards.push({
            name,
            status: type,
            year: year && /^\d{4}$/.test(year) ? year : undefined,
        });
    }

    return awards;
}

/**
 * Fetches technical metadata (aspect ratio, color, filming locations) from Wikidata SPARQL.
 */
export async function fetchWikidataTechnical(wikidataId?: string | null): Promise<TechnicalDetails | undefined> {
    if (!wikidataId || !/^Q\d+$/.test(wikidataId)) {
        return undefined;
    }

    const query = `
        SELECT ?aspectRatioLabel ?colorLabel ?locationLabel WHERE {
            OPTIONAL { wd:${wikidataId} wdt:P2061 ?aspectRatio . }
            OPTIONAL { wd:${wikidataId} wdt:P462 ?color . }
            OPTIONAL { wd:${wikidataId} wdt:P915 ?location . }
            SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
        }
        LIMIT 25
    `.trim();

    const bindings = await runWikidataSparql<TechnicalBinding>(query);
    if (bindings.length === 0) return undefined;

    let aspectRatio: string | undefined;
    let color: string | undefined;
    const locations = new Set<string>();

    for (const row of bindings) {
        const ar = row.aspectRatioLabel?.value?.trim();
        if (!aspectRatio && ar && !/^Q\d+$/.test(ar)) {
            aspectRatio = ar;
        }

        const c = row.colorLabel?.value?.trim();
        if (!color && c && !/^Q\d+$/.test(c)) {
            color = c.charAt(0).toUpperCase() + c.slice(1);
        }

        const loc = row.locationLabel?.value?.trim();
        if (loc && !/^Q\d+$/.test(loc) && locations.size < 5) {
            locations.add(loc);
        }
    }

    if (!aspectRatio && !color && locations.size === 0) {
        return undefined;
    }

    return {
        aspectRatio,
        color,
        filmingLocations: locations.size > 0 ? Array.from(locations) : undefined,
    };
}

/**
 * Resolves the exact English Wikipedia URL for a Wikidata Q-ID via wbgetentities sitelinks.
 */
export async function fetchWikipediaUrl(wikidataId?: string | null): Promise<string | undefined> {
    if (!wikidataId || !/^Q\d+$/.test(wikidataId)) {
        return undefined;
    }

    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${wikidataId}&props=sitelinks/urls&sitefilter=enwiki&format=json`;

    try {
        const res = await fetch(url, {
            signal: AbortSignal.timeout(3000),
            headers: {
                'User-Agent': 'CinePotato/1.0 (https://github.com/CinePotato)',
                Accept: 'application/json',
            },
            next: { revalidate: 86400 },
        });
        if (!res.ok) return undefined;

        const data = (await res.json()) as {
            entities?: Record<string, { sitelinks?: { enwiki?: { url?: string } } }>;
        };
        return data.entities?.[wikidataId]?.sitelinks?.enwiki?.url;
    } catch {
        return undefined;
    }
}
