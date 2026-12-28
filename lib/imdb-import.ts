import type { ListItem } from '@/lib/store/user-lists-store';

export interface ImdbCsvRow {
    constId: string; // e.g. tt0111161
    title: string;
    originalTitle?: string;
    titleType: string; // e.g. movie, tvSeries, tvEpisode, tvMiniSeries, tvMovie, short
    year?: number;
    yourRating?: number; // 1-10
    dateRated?: string; // YYYY-MM-DD (ratings CSV) or Created (list CSV)
    addedAt: number; // ms timestamp
    imdbRating?: number;
    runtimeMins?: number;
    genres?: string[];
    url?: string;
}

export type DetectedCsvKind = 'ratings' | 'watchlist' | 'custom';

export interface ParsedImdbCsv {
    rows: ImdbCsvRow[];
    detectedKind: DetectedCsvKind;
    counts: {
        total: number;
        movies: number;
        series: number;
        episodes: number;
        other: number;
    };
    skippedNonTitleRows: number;
}

export interface ImdbBatchResponse {
    matched: Array<{
        imdbId: string;
        item: ListItem;
        sourceRow: ImdbCsvRow;
    }>;
    unmatched: ImdbCsvRow[];
}

/**
 * RFC-4180 CSV parser that handles quoted fields, embedded commas, escaped quotes (""),
 * CRLF/LF newlines, and UTF-8 BOM.
 */
function parseCsvLines(text: string): string[][] {
    const cleaned = text.replace(/^\uFEFF/, '');
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < cleaned.length; i++) {
        const char = cleaned[i];
        const nextChar = cleaned[i + 1];

        if (inQuotes) {
            if (char === '"' && nextChar === '"') {
                currentField += '"';
                i++;
            } else if (char === '"') {
                inQuotes = false;
            } else {
                currentField += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === ',') {
                currentRow.push(currentField);
                currentField = '';
            } else if (char === '\r' && nextChar === '\n') {
                currentRow.push(currentField);
                rows.push(currentRow);
                currentRow = [];
                currentField = '';
                i++;
            } else if (char === '\n' || char === '\r') {
                currentRow.push(currentField);
                rows.push(currentRow);
                currentRow = [];
                currentField = '';
            } else {
                currentField += char;
            }
        }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
        currentRow.push(currentField);
        rows.push(currentRow);
    }

    return rows.filter(r => r.some(cell => cell.trim().length > 0));
}

function normalizeHeader(header: string): string {
    return header.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function parseImdbDate(dateStr?: string): number {
    if (!dateStr) return Date.now();
    const trimmed = dateStr.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const day = Number(match[3]);
        // Use noon UTC so display never shifts a day backward/forward in local timezones
        return Date.UTC(year, month, day, 12, 0, 0);
    }
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? Date.now() : parsed;
}

export function formatRuntime(mins?: number): string | undefined {
    if (!mins || !Number.isFinite(mins) || mins <= 0) return undefined;
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
}

export function classifyTitleType(titleType: string): 'movie' | 'tv' | 'episode' | 'other' {
    const t = titleType.trim().toLowerCase();
    if (t.includes('episode')) return 'episode';
    if (
        t === 'tvseries' ||
        t === 'tv series' ||
        t === 'tvminiseries' ||
        t === 'tv mini series' ||
        t === 'tv mini-series' ||
        t === 'podcastseries' ||
        t === 'podcast series'
    ) {
        return 'tv';
    }
    if (
        t === 'movie' ||
        t === 'tvmovie' ||
        t === 'tv movie' ||
        t === 'tvspecial' ||
        t === 'tv special' ||
        t === 'short' ||
        t === 'video'
    ) {
        return 'movie';
    }
    if (t.includes('game')) return 'other';
    return 'movie';
}

export function parseImdbCsv(csvText: string, fileName?: string): ParsedImdbCsv {
    const table = parseCsvLines(csvText);
    if (table.length < 2) {
        throw new Error('This CSV file appears to be empty or has no data rows.');
    }

    const headerRow = table[0].map(normalizeHeader);
    const findCol = (...candidates: string[]): number => {
        for (const c of candidates) {
            const idx = headerRow.indexOf(c);
            if (idx !== -1) return idx;
        }
        return -1;
    };

    const constIdx = findCol('const', 'imdb id', 'tconst');
    if (constIdx === -1) {
        throw new Error('Could not find an IMDb ID ("Const") column. Make sure you exported the CSV from IMDb (⋮ Actions → Export).');
    }

    const titleIdx = findCol('title');
    const origTitleIdx = findCol('original title');
    const typeIdx = findCol('title type', 'type');
    const yearIdx = findCol('year');
    const yourRatingIdx = findCol('your rating', 'rating');
    const dateRatedIdx = findCol('date rated');
    const createdIdx = findCol('created', 'date added');
    const imdbRatingIdx = findCol('imdb rating');
    const runtimeIdx = findCol('runtime mins', 'runtime');
    const genresIdx = findCol('genres');
    const urlIdx = findCol('url');

    const rows: ImdbCsvRow[] = [];
    let skippedNonTitleRows = 0;
    let ratedCount = 0;

    const counts = {
        total: 0,
        movies: 0,
        series: 0,
        episodes: 0,
        other: 0,
    };

    for (let r = 1; r < table.length; r++) {
        const cols = table[r];
        const constId = (cols[constIdx] || '').trim();

        // Only process title IDs (tt...)
        if (!/^tt\d+$/i.test(constId)) {
            skippedNonTitleRows++;
            continue;
        }

        const titleType = typeIdx !== -1 ? (cols[typeIdx] || '').trim() : '';
        const classified = classifyTitleType(titleType);

        // Skip video games etc. if present
        if (classified === 'other') {
            skippedNonTitleRows++;
            continue;
        }

        const rawRating = yourRatingIdx !== -1 ? (cols[yourRatingIdx] || '').trim() : '';
        const parsedRating = rawRating ? Number(rawRating) : undefined;
        const yourRating = parsedRating !== undefined && Number.isFinite(parsedRating) && parsedRating >= 1 && parsedRating <= 10
            ? Math.round(parsedRating * 10) / 10
            : undefined;
        if (yourRating !== undefined) ratedCount++;

        const dateRated = (dateRatedIdx !== -1 && (cols[dateRatedIdx] || '').trim())
            ? (cols[dateRatedIdx] || '').trim()
            : (createdIdx !== -1 ? (cols[createdIdx] || '').trim() : undefined);

        const rawYear = yearIdx !== -1 ? (cols[yearIdx] || '').trim() : '';
        const yearNum = rawYear ? parseInt(rawYear, 10) : undefined;

        const rawImdbRating = imdbRatingIdx !== -1 ? (cols[imdbRatingIdx] || '').trim() : '';
        const imdbRating = rawImdbRating && Number.isFinite(Number(rawImdbRating))
            ? Number(rawImdbRating)
            : undefined;

        const rawRuntime = runtimeIdx !== -1 ? (cols[runtimeIdx] || '').trim() : '';
        const runtimeMins = rawRuntime && Number.isFinite(Number(rawRuntime))
            ? Number(rawRuntime)
            : undefined;

        const rawGenres = genresIdx !== -1 ? (cols[genresIdx] || '').trim() : '';
        const genres = rawGenres
            ? rawGenres.split(',').map(g => g.trim()).filter(Boolean)
            : undefined;

        const title = titleIdx !== -1 ? (cols[titleIdx] || '').trim() : constId;
        const originalTitle = origTitleIdx !== -1 ? (cols[origTitleIdx] || '').trim() || undefined : undefined;
        const url = urlIdx !== -1 ? (cols[urlIdx] || '').trim() || undefined : undefined;

        rows.push({
            constId: constId.toLowerCase(),
            title: title || originalTitle || constId,
            originalTitle,
            titleType,
            year: yearNum && Number.isFinite(yearNum) ? yearNum : undefined,
            yourRating,
            dateRated,
            addedAt: parseImdbDate(dateRated),
            imdbRating,
            runtimeMins,
            genres,
            url,
        });

        counts.total++;
        if (classified === 'movie') counts.movies++;
        else if (classified === 'tv') counts.series++;
        else if (classified === 'episode') counts.episodes++;
    }

    if (rows.length === 0) {
        throw new Error('No movie, TV series, or episode rows with IMDb IDs (tt...) were found in this CSV.');
    }

    const lowerFile = (fileName || '').toLowerCase();
    let detectedKind: DetectedCsvKind = 'custom';
    if (lowerFile.includes('rating') || (dateRatedIdx !== -1 && ratedCount > 0)) {
        detectedKind = 'ratings';
    } else if (lowerFile.includes('watchlist')) {
        detectedKind = 'watchlist';
    }

    return {
        rows,
        detectedKind,
        counts,
        skippedNonTitleRows,
    };
}

export function formatShortDate(timestamp?: number): string {
    if (!timestamp) return '';
    try {
        return new Date(timestamp).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    } catch {
        return '';
    }
}
