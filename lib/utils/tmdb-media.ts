import { MediaImage, MediaImages, TrailerVideo } from '@/types/title';

export interface RawTMDBVideo {
    id: string;
    key: string;
    name: string;
    site: string;
    type: string;
    official: boolean;
    published_at: string;
}

export interface RawTMDBImage {
    aspect_ratio: number;
    height: number;
    iso_639_1: string | null;
    file_path: string;
    vote_average: number;
    vote_count: number;
    width: number;
}

export interface RawTMDBImages {
    backdrops: RawTMDBImage[];
    logos: RawTMDBImage[];
    posters: RawTMDBImage[];
}

const VIDEO_TYPE_ORDER = [
    'Trailer',
    'Teaser',
    'Clip',
    'Featurette',
    'Behind the Scenes',
    'Bloopers',
    'Opening Credits',
];

/**
 * Maps and sorts all YouTube videos from TMDB for the Media section,
 * prioritizing official videos, trailer-first type order, and newest publish date.
 */
export function mapTMDBVideos(rawVideos?: RawTMDBVideo[]): TrailerVideo[] {
    if (!rawVideos || rawVideos.length === 0) return [];

    return rawVideos
        .filter((v) => v.site === 'YouTube' && Boolean(v.key))
        .sort((a, b) => {
            if (a.official !== b.official) return a.official ? -1 : 1;
            const aIdx = VIDEO_TYPE_ORDER.indexOf(a.type);
            const bIdx = VIDEO_TYPE_ORDER.indexOf(b.type);
            const aPriority = aIdx === -1 ? 999 : aIdx;
            const bPriority = bIdx === -1 ? 999 : bIdx;
            if (aPriority !== bPriority) return aPriority - bPriority;
            return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
        })
        .map((v) => ({
            id: v.id,
            key: v.key,
            name: v.name,
            site: v.site,
            type: v.type,
            official: v.official,
            publishedAt: v.published_at,
        }));
}

/**
 * Maps TMDB backdrops, posters, and logos into MediaImages for the Media section,
 * preferring original language, English, and language-neutral assets.
 */
export function mapTMDBMediaImages(
    rawImages: RawTMDBImages | undefined,
    originalLanguage: string
): MediaImages | undefined {
    if (!rawImages) return undefined;

    const getLangRank = (lang: string | null) => {
        if (lang === originalLanguage) return 0;
        if (lang === 'en') return 1;
        if (lang === null) return 2;
        return 3;
    };

    const toMediaImage = (img: RawTMDBImage): MediaImage => ({
        url: `https://image.tmdb.org/t/p/original${img.file_path}`,
        aspectRatio: img.aspect_ratio,
        width: img.width,
        height: img.height,
        language: img.iso_639_1,
    });

    const backdrops = [...(rawImages.backdrops || [])]
        .sort((a, b) => {
            if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
            return b.vote_count - a.vote_count;
        })
        .slice(0, 24)
        .map(toMediaImage);

    const posters = [...(rawImages.posters || [])]
        .sort((a, b) => {
            const langDiff = getLangRank(a.iso_639_1) - getLangRank(b.iso_639_1);
            if (langDiff !== 0) return langDiff;
            if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
            return b.vote_count - a.vote_count;
        })
        .slice(0, 24)
        .map(toMediaImage);

    const logos = [...(rawImages.logos || [])]
        .sort((a, b) => {
            const langDiff = getLangRank(a.iso_639_1) - getLangRank(b.iso_639_1);
            if (langDiff !== 0) return langDiff;
            if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
            return b.width - a.width;
        })
        .slice(0, 16)
        .map(toMediaImage);

    if (backdrops.length === 0 && posters.length === 0 && logos.length === 0) {
        return undefined;
    }

    return { backdrops, posters, logos };
}
