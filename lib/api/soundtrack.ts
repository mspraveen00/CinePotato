import { SoundtrackAlbum, SoundtrackTrack } from '@/types/title';

interface ITunesSearchResult {
    wrapperType?: string;
    collectionId?: number;
    collectionName?: string;
    artistName?: string;
    artworkUrl100?: string;
    releaseDate?: string;
    collectionViewUrl?: string;
    trackCount?: number;
    trackId?: number;
    trackNumber?: number;
    trackName?: string;
    trackTimeMillis?: number;
    previewUrl?: string;
    trackViewUrl?: string;
}

interface ITunesResponse {
    results?: ITunesSearchResult[];
}

function normalizeTitle(str: string): string {
    return str
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function scoreAlbumMatch(albumName: string, targetTitle: string, albumYear?: number, targetYear?: number): number {
    const normAlbum = normalizeTitle(albumName);
    const normTarget = normalizeTitle(targetTitle);
    if (!normAlbum.includes(normTarget)) return -1;

    let score = 10;
    if (normAlbum.includes('soundtrack') || normAlbum.includes('score')) score += 5;
    if (normAlbum.includes('original motion picture') || normAlbum.includes('original television')) score += 4;
    if (albumYear && targetYear && Math.abs(albumYear - targetYear) <= 1) score += 3;
    return score;
}

export async function fetchItunesSoundtrack(title: string, year?: number): Promise<SoundtrackAlbum | null> {
    if (!title) return null;

    try {
        const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(`${title} soundtrack`)}&media=music&entity=album&limit=8`;
        const searchRes = await fetch(searchUrl, {
            signal: AbortSignal.timeout(4000),
            next: { revalidate: 86400 },
        });
        if (!searchRes.ok) return null;

        const searchData = (await searchRes.json()) as ITunesResponse;
        const candidates = (searchData.results ?? []).filter((r) => r.collectionId && r.collectionName);

        let bestAlbum: ITunesSearchResult | null = null;
        let bestScore = -1;

        for (const album of candidates) {
            const albumYear = album.releaseDate ? new Date(album.releaseDate).getFullYear() : undefined;
            const score = scoreAlbumMatch(album.collectionName!, title, albumYear, year);
            if (score > bestScore) {
                bestScore = score;
                bestAlbum = album;
            }
        }

        if (!bestAlbum?.collectionId) return null;

        const lookupUrl = `https://itunes.apple.com/lookup?id=${bestAlbum.collectionId}&entity=song`;
        const lookupRes = await fetch(lookupUrl, {
            signal: AbortSignal.timeout(4000),
            next: { revalidate: 86400 },
        });
        if (!lookupRes.ok) return null;

        const lookupData = (await lookupRes.json()) as ITunesResponse;
        const tracks: SoundtrackTrack[] = (lookupData.results ?? [])
            .filter((item) => item.wrapperType === 'track' && item.trackName)
            .map((t, idx) => ({
                id: String(t.trackId ?? idx),
                trackNumber: t.trackNumber ?? idx + 1,
                title: t.trackName!,
                artist: t.artistName || bestAlbum.artistName || 'Various Artists',
                durationMs: t.trackTimeMillis,
                previewUrl: t.previewUrl,
                externalUrl: t.trackViewUrl,
            }));

        if (tracks.length === 0) return null;

        return {
            source: 'itunes',
            albumTitle: bestAlbum.collectionName || `${title} Soundtrack`,
            artist: bestAlbum.artistName || 'Various Artists',
            artworkUrl: bestAlbum.artworkUrl100?.replace('100x100bb', '300x300bb'),
            releaseYear: bestAlbum.releaseDate ? String(new Date(bestAlbum.releaseDate).getFullYear()) : undefined,
            externalUrl: bestAlbum.collectionViewUrl,
            tracks,
        };
    } catch {
        return null;
    }
}

export async function fetchTitleSoundtracks(title: string, year?: number): Promise<SoundtrackAlbum[]> {
    const itunes = await fetchItunesSoundtrack(title, year);
    return itunes ? [itunes] : [];
}
