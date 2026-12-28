import { TrailerVideo } from './title';

export type MovieTrailerTabKey = 'popular' | 'in_theaters' | 'streaming';
export type TVTrailerTabKey = 'popular' | 'streaming' | 'on_tv';
export type AllTrailerTabKey = 'popular' | 'streaming' | 'on_tv' | 'for_rent' | 'in_theaters';

export type TrailerTabKey = MovieTrailerTabKey | TVTrailerTabKey | AllTrailerTabKey;

export interface TrailerTabOption {
    key: TrailerTabKey;
    label: string;
}

export const ALL_TRAILER_TABS: TrailerTabOption[] = [
    { key: 'popular', label: 'Popular' },
    { key: 'streaming', label: 'Streaming' },
    { key: 'on_tv', label: 'On TV' },
    { key: 'for_rent', label: 'For Rent' },
    { key: 'in_theaters', label: 'In Theaters' },
];

export const MOVIE_TRAILER_TABS: TrailerTabOption[] = [
    { key: 'popular', label: 'Popular' },
    { key: 'in_theaters', label: 'In Theaters' },
    { key: 'streaming', label: 'Streaming' },
];

export const TV_TRAILER_TABS: TrailerTabOption[] = [
    { key: 'popular', label: 'Popular' },
    { key: 'streaming', label: 'Streaming' },
    { key: 'on_tv', label: 'On TV' },
];

export interface TrailerItem {
    id: string;
    title: string;
    subtitle: string;
    backdropUrl: string;
    mediaType: 'movie' | 'tv';
    videoKey: string;
    videoName: string;
    trailers: TrailerVideo[];
}
