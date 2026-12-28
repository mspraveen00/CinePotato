import { TrailerVideo } from './title';

export type MovieTrailerTabKey = 'popular' | 'in_theaters' | 'streaming';
export type TVTrailerTabKey = 'popular' | 'streaming' | 'on_tv';

export type TrailerTabKey = MovieTrailerTabKey | TVTrailerTabKey;

export interface TrailerTabOption {
    key: TrailerTabKey;
    label: string;
}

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
