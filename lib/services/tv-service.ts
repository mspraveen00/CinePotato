import { fetchTMDB } from '@/lib/api/tmdb';
import { fetchOMDb } from '@/lib/api/omdb';
import { fetchWikidataAwards, fetchWikipediaUrl } from '@/lib/api/wikidata';
import { fetchTitleSoundtracks } from '@/lib/api/soundtrack';
import { TitleDetail, EpisodeDetail, CastMember, CrewMember, OMDbRatings, TrailerVideo, WatchProvidersData, WatchProvidersByCountry, WatchProviderItem, RecommendationItem, KeywordItem } from '@/types/title';
import { generateMockTVDetail, generateMockItems } from '@/lib/mock-data';
import { mapTMDBVideos, mapTMDBMediaImages, mapTMDBReviews, RawTMDBReview } from '@/lib/utils/tmdb-media';

interface TMDBTVShow {
    id: number;
    name: string;
    original_name?: string;
    overview: string;
    first_air_date: string;
    episode_run_time: number[];
    genres: { id: number; name: string }[];
    vote_average: number;
    poster_path: string;
    backdrop_path: string;
    original_language: string;
    status?: string;
    type?: string;
    homepage?: string | null;
    number_of_seasons?: number;
    number_of_episodes?: number;
    next_episode_to_air?: {
        name: string;
        episode_number: number;
        season_number: number;
        air_date: string | null;
        runtime: number | null;
    } | null;
    last_episode_to_air?: {
        name: string;
        episode_number: number;
        season_number: number;
        air_date: string | null;
        runtime: number | null;
    } | null;
    networks?: { id: number; name: string; logo_path: string | null; origin_country: string }[];
    production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[];
    production_countries?: { iso_3166_1: string; name: string }[];
    spoken_languages?: { english_name: string; iso_639_1: string; name: string }[];
    created_by: {
        id: number;
        name: string;
        profile_path: string | null;
    }[];
    seasons: {
        id: number;
        name: string;
        season_number: number;
        episode_count: number;
        air_date: string | null;
        poster_path: string | null;
        overview: string;
    }[];
    external_ids: {
        imdb_id: string | null;
        wikidata_id?: string | null;
        facebook_id?: string | null;
        instagram_id?: string | null;
        twitter_id?: string | null;
    };
}

interface TMDBVideoResult {
    id: string;
    key: string;
    name: string;
    site: string;
    type: string;
    official: boolean;
    published_at: string;
}

interface TMDBVideosResponse {
    results: TMDBVideoResult[];
}

interface TMDBContentRatingsResponse {
    results: {
        iso_3166_1: string;
        rating: string;
    }[];
}

interface TMDBWatchProviderItem {
    logo_path: string;
    provider_id: number;
    provider_name: string;
    display_priority: number;
}

interface TMDBWatchProvidersResponse {
    results: Record<string, {
        link?: string;
        flatrate?: TMDBWatchProviderItem[];
        rent?: TMDBWatchProviderItem[];
        buy?: TMDBWatchProviderItem[];
        free?: TMDBWatchProviderItem[];
        ads?: TMDBWatchProviderItem[];
    }>;
}

interface TMDBRecommendationTV {
    id: number;
    name: string;
    poster_path: string | null;
    backdrop_path: string | null;
    vote_average: number;
    first_air_date?: string;
}

interface TMDBTVRecommendationsResponse {
    results: TMDBRecommendationTV[];
}

interface TMDBTVKeywordsResponse {
    results: { id: number; name: string }[];
}

interface TMDBImage {
    aspect_ratio: number;
    height: number;
    iso_639_1: string | null;
    file_path: string;
    vote_average: number;
    vote_count: number;
    width: number;
}

interface TMDBImagesResponse {
    backdrops: TMDBImage[];
    logos: TMDBImage[];
    posters: TMDBImage[];
}

interface TMDBCastMember {
    id: number;
    name: string;
    character: string;
    profile_path: string | null;
    order: number;
}

interface TMDBCrewMember {
    id: number;
    name: string;
    job: string;
    department: string;
    profile_path: string | null;
}

interface TMDBCreditsResponse {
    cast: TMDBCastMember[];
    crew: TMDBCrewMember[];
}

interface TMDBAggregateCastMember {
    id: number;
    name: string;
    profile_path: string | null;
    order: number;
    total_episode_count: number;
    roles: { character: string; episode_count: number }[];
}

interface TMDBAggregateCrewMember {
    id: number;
    name: string;
    profile_path: string | null;
    total_episode_count: number;
    jobs: { job: string; episode_count: number }[];
}

interface TMDBAggregateCreditsResponse {
    cast: TMDBAggregateCastMember[];
    crew: TMDBAggregateCrewMember[];
}

export async function getTVDetail(id: string): Promise<TitleDetail | null> {
    const useMock = process.env.USE_MOCK === 'true';

    if (useMock) {
        console.log(`[Mock Mode] Fetching TV details for ID: ${id}`);
        await new Promise(resolve => setTimeout(resolve, 500));
        return generateMockTVDetail(id);
    }

    try {
        console.log(`[Real Mode] Fetching TV Data for ID: ${id}`);

        const tv = await fetchTMDB<TMDBTVShow & {
            images: TMDBImagesResponse;
            credits: TMDBCreditsResponse;
            episode_groups: { results: TMDBEpisodeGroupList[] };
            videos: TMDBVideosResponse;
            content_ratings: TMDBContentRatingsResponse;
            'watch/providers'?: TMDBWatchProvidersResponse;
            recommendations?: TMDBTVRecommendationsResponse;
            similar?: TMDBTVRecommendationsResponse;
            keywords?: TMDBTVKeywordsResponse;
            reviews?: { results: RawTMDBReview[] };
            aggregate_credits?: TMDBAggregateCreditsResponse;
        }>(`/tv/${id}?append_to_response=images,credits,aggregate_credits,episode_groups,external_ids,videos,content_ratings,watch/providers,recommendations,similar,keywords,reviews`);
        const images = tv.images || { backdrops: [], logos: [], posters: [] };

        // Logo Logic
        const logos: string[] = [];

        const getBestLogo = (lang: string | null) => {
            const matches = images.logos.filter(l => l.iso_639_1 === lang);
            if (matches.length === 0) return null;
            matches.sort((a, b) => {
                if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
                return b.width - a.width;
            });
            return matches[0];
        };

        const origLang = tv.original_language;
        let originalLogo = null;

        if (origLang && origLang !== 'en') {
            originalLogo = getBestLogo(origLang);
            if (originalLogo) {
                logos.push(`https://image.tmdb.org/t/p/original${originalLogo.file_path}`);
            }
        }

        const englishLogos = images.logos.filter(l => l.iso_639_1 === 'en' || l.iso_639_1 === null)
            .sort((a, b) => {
                if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
                return b.width - a.width;
            });

        if (originalLogo) {
            if (englishLogos.length > 0) {
                logos.push(`https://image.tmdb.org/t/p/original${englishLogos[0].file_path}`);
            }
        } else {
            englishLogos.slice(0, 2).forEach(logo => {
                logos.push(`https://image.tmdb.org/t/p/original${logo.file_path}`);
            });
        }

        // Poster Logic
        const topPosters: string[] = [];

        // Always start with the primary poster if it exists
        if (tv.poster_path) {
            topPosters.push(`https://image.tmdb.org/t/p/w500${tv.poster_path}`);
        }

        // Filter available posters:
        // 1. Match original language
        // 2. English ('en')
        // 3. No language (null)
        const validLanguages = [tv.original_language, 'en', null];

        const additionalPosters = images.posters
            .filter(p => validLanguages.includes(p.iso_639_1))       // Language filter
            .filter(p => !topPosters.some(existing => existing.includes(p.file_path))) // Prevent duplicates
            .sort((a, b) => {
                // Secondary sort: vote count (to filter out random 10/10s with 1 vote)
                if (b.vote_average !== a.vote_average) return b.vote_average - a.vote_average;
                return b.vote_count - a.vote_count;
            })
            .slice(0, 3 - topPosters.length) // Take only what we need to reach 3 max
            .map(p => `https://image.tmdb.org/t/p/w500${p.file_path}`);

        topPosters.push(...additionalPosters);

        // Backdrop Logic
        const topBackdrops = images.backdrops
            .sort((a, b) => b.vote_average - a.vote_average)
            .sort((a, b) => b.vote_average - a.vote_average)
            .slice(0, 20)
            .map(b => `https://image.tmdb.org/t/p/original${b.file_path}`);

        if (topBackdrops.length === 0 && tv.backdrop_path) {
            topBackdrops.push(`https://image.tmdb.org/t/p/original${tv.backdrop_path}`);
        }

        // Runtime Logic (average or first)
        const runtime = tv.episode_run_time && tv.episode_run_time.length > 0
            ? `${tv.episode_run_time[0]}m`
            : "N/A";

        // Cast Logic (prefer aggregate_credits for full-series cast + episode counts)
        const aggregateCast = tv.aggregate_credits?.cast;
        const castMembers: CastMember[] = aggregateCast && aggregateCast.length > 0
            ? [...aggregateCast]
                .sort((a, b) => {
                    if (b.total_episode_count !== a.total_episode_count) {
                        return b.total_episode_count - a.total_episode_count;
                    }
                    return a.order - b.order;
                })
                .slice(0, 12)
                .map(actor => ({
                    id: actor.id,
                    name: actor.name,
                    character: actor.roles?.map(r => r.character).filter(Boolean).slice(0, 2).join(' / ') || '',
                    profileImageUrl: actor.profile_path ? `https://image.tmdb.org/t/p/w500${actor.profile_path}` : null,
                    episodeCount: actor.total_episode_count,
                }))
            : (tv.credits?.cast || [])
                .sort((a, b) => a.order - b.order)
                .slice(0, 10)
                .map(actor => ({
                    id: actor.id,
                    name: actor.name,
                    character: actor.character,
                    profileImageUrl: actor.profile_path ? `https://image.tmdb.org/t/p/w500${actor.profile_path}` : null,
                }));

        // 5. Crew Logic
        // For TV shows, 'created_by' is often the most important "crew" member.
        const crewMap = new Map<number, CrewMember & { jobs: Set<string> }>();

        // Add Creators first
        if (tv.created_by) {
            tv.created_by.forEach(creator => {
                crewMap.set(creator.id, {
                    id: creator.id,
                    name: creator.name,
                    job: 'Creator', // Temporary, will be joined later
                    jobs: new Set(['Creator']),
                    profileImageUrl: creator.profile_path ? `https://image.tmdb.org/t/p/w500${creator.profile_path}` : null,
                });
            });
        }

        // Add other important crew
        const topJobs = ['Executive Producer', 'Series Director', 'Director', 'Writer', 'Director of Photography', 'Original Music Composer'];

        const filteredCrew = (tv.credits?.crew || []).filter(c => topJobs.includes(c.job));

        filteredCrew.forEach(c => {
            if (!crewMap.has(c.id)) {
                crewMap.set(c.id, {
                    id: c.id,
                    name: c.name,
                    job: c.job, // Temp
                    jobs: new Set([c.job]),
                    profileImageUrl: c.profile_path ? `https://image.tmdb.org/t/p/w500${c.profile_path}` : null,
                });
            } else {
                crewMap.get(c.id)!.jobs.add(c.job);
            }
        });

        const crewMembers: CrewMember[] = Array.from(crewMap.values())
            .sort((a, b) => {
                // Prioritize Creators & Executive Producers
                const aIdx = a.jobs.has('Creator') ? 2 : a.jobs.has('Executive Producer') ? 1 : 0;
                const bIdx = b.jobs.has('Creator') ? 2 : b.jobs.has('Executive Producer') ? 1 : 0;
                if (aIdx !== bIdx) return bIdx - aIdx;
                return 0;
            })
            .slice(0, 10)
            .map(c => ({
                id: c.id,
                name: c.name,
                job: Array.from(c.jobs).join(', '),
                profileImageUrl: c.profileImageUrl,
            }));

        const mappedSeasons = (tv.seasons || [])
            .map(s => ({
                id: s.id,
                name: s.name,
                seasonNumber: s.season_number,
                episodeCount: s.episode_count,
                airDate: s.air_date,
                posterPath: s.poster_path ? `https://image.tmdb.org/t/p/w500${s.poster_path}` : null,
                overview: s.overview,
            }))
            .sort((a, b) => {
                if (a.seasonNumber === 0 && b.seasonNumber !== 0) return 1;
                if (b.seasonNumber === 0 && a.seasonNumber !== 0) return -1;
                return a.seasonNumber - b.seasonNumber;
            });

        const mappedEpisodeGroups = (tv.episode_groups?.results || [])
            .map(eg => ({
                id: eg.id,
                name: eg.name,
                description: eg.description,
                episodeCount: eg.episode_count,
                groupCount: eg.group_count,
                network: eg.network?.name || null,
                type: eg.type,
            }));

        // OMDb Ratings & Awards + Wikidata Awards (parallel)
        let omdbRatings: OMDbRatings | undefined;
        let awards: string | undefined;

        const omdbPromise = tv.external_ids?.imdb_id
            ? fetchOMDb<any>({ i: tv.external_ids.imdb_id, tomatoes: 'true' }).catch((error) => {
                  console.error(`Failed to fetch OMDb ratings for IMDb ID ${tv.external_ids.imdb_id}:`, error);
                  return null;
              })
            : Promise.resolve(null);

        const wikidataPromise = fetchWikidataAwards(tv.external_ids?.wikidata_id);
        const wikipediaPromise = fetchWikipediaUrl(tv.external_ids?.wikidata_id);
        const tvYear = tv.first_air_date ? new Date(tv.first_air_date).getFullYear() : undefined;
        const soundtracksPromise = fetchTitleSoundtracks(tv.name, tvYear);

        const [omdbData, awardsList, soundtracks, wikipediaUrl] = await Promise.all([
            omdbPromise,
            wikidataPromise,
            soundtracksPromise,
            wikipediaPromise,
        ]);

        if (omdbData && omdbData.Response === 'True') {
            omdbRatings = {};
            if (omdbData.imdbRating && omdbData.imdbRating !== 'N/A') {
                omdbRatings.imdb = omdbData.imdbRating;
            }
            if (omdbData.Metascore && omdbData.Metascore !== 'N/A') {
                omdbRatings.metacritic = omdbData.Metascore;
            }
            if (omdbData.Ratings && Array.isArray(omdbData.Ratings)) {
                const rottenTomatoes = omdbData.Ratings.find((r: any) => r.Source === 'Rotten Tomatoes');
                if (rottenTomatoes && rottenTomatoes.Value) {
                    omdbRatings.rottenTomatoes = rottenTomatoes.Value;
                }
            }
            if (omdbData.tomatoURL && omdbData.tomatoURL !== 'N/A') {
                omdbRatings.rottenTomatoesUrl = omdbData.tomatoURL;
            }
            if (omdbData.Awards && omdbData.Awards !== 'N/A') {
                awards = omdbData.Awards;
            }
        }

        // Trailer & Media Videos Logic — prioritize official YouTube trailers
        const allVideos = mapTMDBVideos(tv.videos?.results);
        const trailers: TrailerVideo[] = allVideos.slice(0, 5);
        const mediaImages = mapTMDBMediaImages(tv.images, tv.original_language);

        // Certification Logic — TV uses content_ratings endpoint
        let certification: string | undefined;
        const certPriorityCountries = ['US', 'IN', 'GB', 'AU', 'CA'];
        const contentRatingsResults = tv.content_ratings?.results || [];

        for (const country of certPriorityCountries) {
            if (certification) break;
            const countryRating = contentRatingsResults.find(r => r.iso_3166_1 === country);
            if (countryRating?.rating) {
                certification = countryRating.rating;
            }
        }

        // Watch Providers Logic
        let watchProviders: WatchProvidersData | undefined;
        const rawProviders = tv['watch/providers']?.results;
        if (rawProviders && Object.keys(rawProviders).length > 0) {
            const mappedResults: Record<string, WatchProvidersByCountry> = {};
            const mapProviderItems = (items?: TMDBWatchProviderItem[]): WatchProviderItem[] | undefined => {
                if (!items || items.length === 0) return undefined;
                return items.map(p => ({
                    id: p.provider_id,
                    name: p.provider_name,
                    logoPath: `https://image.tmdb.org/t/p/original${p.logo_path}`,
                }));
            };

            for (const [countryCode, data] of Object.entries(rawProviders)) {
                mappedResults[countryCode] = {
                    link: data.link,
                    flatrate: mapProviderItems(data.flatrate),
                    rent: mapProviderItems(data.rent),
                    buy: mapProviderItems(data.buy),
                    free: mapProviderItems(data.free),
                    ads: mapProviderItems(data.ads),
                };
            }
            watchProviders = { results: mappedResults };
        }

        // Recommendations Logic (use recommendations, fallback/supplement with similar)
        const combinedRecs = [
            ...(tv.recommendations?.results || []),
            ...(tv.similar?.results || []),
        ];
        const seenRecIds = new Set<number>();
        const recommendations: RecommendationItem[] = [];

        for (const rec of combinedRecs) {
            if (rec.id === tv.id) continue;
            if (seenRecIds.has(rec.id)) continue;
            seenRecIds.add(rec.id);
            if (!rec.poster_path) continue;

            recommendations.push({
                id: String(rec.id),
                title: rec.name,
                posterPath: `https://image.tmdb.org/t/p/w500${rec.poster_path}`,
                backdropPath: rec.backdrop_path ? `https://image.tmdb.org/t/p/original${rec.backdrop_path}` : null,
                rating: parseFloat(rec.vote_average.toFixed(1)),
                releaseYear: rec.first_air_date ? new Date(rec.first_air_date).getFullYear() : 0,
                mediaType: 'tv',
            });

            if (recommendations.length >= 20) break;
        }

        // Keywords & Reviews Logic — TV keywords are returned in `results`
        const keywords: KeywordItem[] = (tv.keywords?.results || []).map(k => ({
            id: k.id,
            name: k.name,
        }));
        const reviews = mapTMDBReviews(tv.reviews?.results);

        return {
            id: String(tv.id),
            title: tv.name, // Map name to title
            overview: tv.overview,
            backdropImages: topBackdrops,
            posterPath: tv.poster_path
                ? `https://image.tmdb.org/t/p/w500${tv.poster_path}`
                : "",
            releaseYear: tv.first_air_date ? new Date(tv.first_air_date).getFullYear() : 0,
            runtime: runtime,
            genres: tv.genres.map(g => g.name),
            rating: parseFloat(tv.vote_average.toFixed(1)),
            logos: logos.length > 0 ? logos : undefined,
            posters: topPosters.length > 0 ? topPosters : undefined,
            cast: castMembers,
            crew: crewMembers,
            seasons: mappedSeasons.length > 0 ? mappedSeasons : undefined,
            episodeGroups: mappedEpisodeGroups.length > 0 ? mappedEpisodeGroups : undefined,
            omdbRatings,
            imdbId: tv.external_ids?.imdb_id || undefined,
            mediaType: 'tv',
            trailers: trailers.length > 0 ? trailers : undefined,
            certification,
            watchProviders,
            recommendations: recommendations.length > 0 ? recommendations : undefined,
            keywords: keywords.length > 0 ? keywords : undefined,
            videos: allVideos.length > 0 ? allVideos : undefined,
            mediaImages,
            status: tv.status || undefined,
            showType: tv.type || undefined,
            originalTitle: tv.original_name && tv.original_name !== tv.name ? tv.original_name : undefined,
            releaseDate: tv.first_air_date || undefined,
            numberOfSeasons: tv.number_of_seasons,
            numberOfEpisodes: tv.number_of_episodes,
            nextEpisodeToAir: tv.next_episode_to_air
                ? {
                    name: tv.next_episode_to_air.name,
                    episodeNumber: tv.next_episode_to_air.episode_number,
                    seasonNumber: tv.next_episode_to_air.season_number,
                    airDate: tv.next_episode_to_air.air_date,
                    runtime: tv.next_episode_to_air.runtime,
                }
                : undefined,
            lastEpisodeToAir: tv.last_episode_to_air
                ? {
                    name: tv.last_episode_to_air.name,
                    episodeNumber: tv.last_episode_to_air.episode_number,
                    seasonNumber: tv.last_episode_to_air.season_number,
                    airDate: tv.last_episode_to_air.air_date,
                    runtime: tv.last_episode_to_air.runtime,
                }
                : undefined,
            spokenLanguages: tv.spoken_languages?.map(l => l.english_name || l.name).filter(Boolean),
            productionCountries: tv.production_countries?.map(c => c.name).filter(Boolean),
            networks: tv.networks?.map(n => ({
                id: n.id,
                name: n.name,
                logoPath: n.logo_path ? `https://image.tmdb.org/t/p/w500${n.logo_path}` : null,
                originCountry: n.origin_country,
            })),
            productionCompanies: tv.production_companies?.map(pc => ({
                id: pc.id,
                name: pc.name,
                logoPath: pc.logo_path ? `https://image.tmdb.org/t/p/w500${pc.logo_path}` : null,
                originCountry: pc.origin_country,
            })),
            awards,
            awardsList: awardsList.length > 0 ? awardsList : undefined,
            reviews: reviews.length > 0 ? reviews : undefined,
            soundtracks: soundtracks.length > 0 ? soundtracks : undefined,
            externalLinks: {
                homepage: tv.homepage || undefined,
                imdbId: tv.external_ids?.imdb_id || undefined,
                tmdbUrl: `https://www.themoviedb.org/tv/${tv.id}`,
                wikipediaUrl,
                wikidataId: tv.external_ids?.wikidata_id || undefined,
                instagramId: tv.external_ids?.instagram_id || undefined,
                twitterId: tv.external_ids?.twitter_id || undefined,
                facebookId: tv.external_ids?.facebook_id || undefined,
            },
        };

    } catch (error) {
        console.error(`Failed to fetch TV details for ID ${id}:`, error);
        return null;
    }
}

// -----------------------------------------------------------------------------
// Explore Shelf Data Fetching
// -----------------------------------------------------------------------------

import { ExploreItem } from '@/lib/constants/explore';

interface TMDBListResponse {
    results: TMDBTVShow[];
}

export async function getExploreTVs(shelfId: string, limit: number = 10): Promise<ExploreItem[]> {
    const useMock = process.env.USE_MOCK === 'true';

    // We keep emmy_winners as mock for now
    if (useMock || shelfId === 'emmy_winners') {
        return generateMockItems(limit, 'tv');
    }

    try {
        let endpoint = '';
        switch (shelfId) {
            case 'trending_tv':
                endpoint = '/trending/tv/week';
                break;
            case 'anticipated_tv':
                endpoint = '/tv/on_the_air';
                break;
            case 'imdb_top_250_tv':
                endpoint = '/tv/top_rated';
                break;
            default:
                return []; // Unknown shelf
        }

        const data = await fetchTMDB<TMDBListResponse>(endpoint);

        return data.results.slice(0, limit).map(tv => ({
            id: String(tv.id),
            title: tv.name,
            posterUrl: tv.poster_path ? `https://image.tmdb.org/t/p/w500${tv.poster_path}` : '',
            rating: parseFloat(tv.vote_average.toFixed(1)),
            year: tv.first_air_date ? new Date(tv.first_air_date).getFullYear() : 0,
        }));
    } catch (error) {
        console.error(`Failed to fetch explore TV shows for shelf ${shelfId}:`, error);
        return [];
    }
}

// -----------------------------------------------------------------------------
// Season Detail Fetching
// -----------------------------------------------------------------------------

import { Episode } from '@/types/title';

interface TMDBEpisode {
    id: number;
    name: string;
    overview: string;
    vote_average: number;
    air_date: string | null;
    episode_number: number;
    season_number: number;
    runtime: number | null;
    still_path: string | null;
}

interface TMDBSeasonResponse {
    _id: string;
    id: number;
    name: string;
    overview: string;
    poster_path: string | null;
    season_number: number;
    episodes: TMDBEpisode[];
}

export async function getSeasonDetail(tvId: string, seasonNumber: number): Promise<Episode[]> {
    const useMock = process.env.USE_MOCK === 'true';

    if (useMock) {
        // Return mostly empty array for mock mode to prevent layout breaks
        console.log(`[Mock Mode] Fetching season details for TV ID: ${tvId}, Season: ${seasonNumber}`);
        await new Promise(resolve => setTimeout(resolve, 300));
        return [];
    }

    try {
        console.log(`[Real Mode] Fetching Season Data for TV ID: ${tvId}, Season: ${seasonNumber}`);
        const data = await fetchTMDB<TMDBSeasonResponse>(`/tv/${tvId}/season/${seasonNumber}`);

        return (data.episodes || []).map(ep => ({
            id: ep.id,
            name: ep.name,
            episodeNumber: ep.episode_number,
            seasonNumber: ep.season_number,
            overview: ep.overview,
            airDate: ep.air_date,
            runtime: ep.runtime,
            stillPath: ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : null,
            rating: parseFloat(ep.vote_average.toFixed(1))
        }));
    } catch (error) {
        console.error(`Failed to fetch season details for TV ID: ${tvId}, Season: ${seasonNumber}:`, error);
        return [];
    }
}

// -----------------------------------------------------------------------------
// Episode Group Detail Fetching
// -----------------------------------------------------------------------------

interface TMDBEpisodeGroupList {
    id: string;
    name: string;
    description: string;
    episode_count: number;
    group_count: number;
    network: {
        id: number;
        name: string;
    } | null;
    type: number;
}

export interface EpisodeGroupDetail {
    id: string;
    name: string;
    description: string;
    episodeCount: number;
    groupCount: number;
    network: string | null;
    type: number;
    groups: {
        id: string;
        name: string;
        order: number;
        episodes: Episode[];
    }[];
}

interface TMDBEpisodeGroupDetail {
    id: string;
    name: string;
    description: string;
    episode_count: number;
    group_count: number;
    network: {
        id: number;
        name: string;
    } | null;
    type: number;
    groups: {
        id: string;
        name: string;
        order: number;
        episodes: TMDBEpisode[];
        locked: boolean;
    }[];
}

export async function getEpisodeGroupDetail(groupId: string): Promise<EpisodeGroupDetail | null> {
    const useMock = process.env.USE_MOCK === 'true';

    if (useMock) {
        console.log(`[Mock Mode] Fetching episode group details for ID: ${groupId}`);
        await new Promise(resolve => setTimeout(resolve, 300));
        return null;
    }

    try {
        console.log(`[Real Mode] Fetching Episode Group Data for ID: ${groupId}`);
        const data = await fetchTMDB<TMDBEpisodeGroupDetail>(`/tv/episode_group/${groupId}`);

        return {
            id: data.id,
            name: data.name,
            description: data.description,
            episodeCount: data.episode_count,
            groupCount: data.group_count,
            network: data.network?.name || null,
            type: data.type,
            groups: (data.groups || []).map(g => ({
                id: g.id,
                name: g.name,
                order: g.order,
                episodes: (g.episodes || []).map(ep => ({
                    id: ep.id,
                    name: ep.name,
                    episodeNumber: ep.episode_number,
                    seasonNumber: ep.season_number,
                    overview: ep.overview,
                    airDate: ep.air_date,
                    runtime: ep.runtime,
                    stillPath: ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : null,
                    rating: parseFloat((ep.vote_average || 0).toFixed(1))
                }))
            }))
        };
    } catch (error) {
        console.error(`Failed to fetch episode group details for ID: ${groupId}:`, error);
        return null;
    }
}

// -----------------------------------------------------------------------------
// Episode Detail Fetching
// -----------------------------------------------------------------------------

interface TMDBEpisodeFullResponse {
    id: number;
    name: string;
    overview: string;
    vote_average: number;
    vote_count: number;
    air_date: string | null;
    episode_number: number;
    season_number: number;
    runtime: number | null;
    still_path: string | null;
    episode_type?: string;
    production_code?: string;
    images?: {
        stills?: TMDBImage[];
    };
    credits?: {
        cast?: TMDBCastMember[];
        crew?: TMDBCrewMember[];
        guest_stars?: TMDBCastMember[];
    };
    videos?: TMDBVideosResponse;
    external_ids?: {
        imdb_id: string | null;
        tvdb_id?: number | null;
    };
}

export async function getEpisodeDetail(tvId: string, seasonNumber: number, episodeNumber: number): Promise<EpisodeDetail | null> {
    const useMock = process.env.USE_MOCK === 'true';

    if (useMock) {
        console.log(`[Mock Mode] Fetching episode details for TV ID: ${tvId}, S${seasonNumber}E${episodeNumber}`);
        await new Promise(resolve => setTimeout(resolve, 300));
        return null;
    }

    try {
        console.log(`[Real Mode] Fetching Episode Data for TV ID: ${tvId}, S${seasonNumber}E${episodeNumber}`);

        // Fetch episode data, parent TV details, and season episodes in parallel
        const [epData, tvDetail, seasonEpisodes] = await Promise.all([
            fetchTMDB<TMDBEpisodeFullResponse>(
                `/tv/${tvId}/season/${seasonNumber}/episode/${episodeNumber}?append_to_response=images,credits,videos,external_ids`
            ),
            getTVDetail(tvId),
            getSeasonDetail(tvId, seasonNumber)
        ]);

        if (!epData || !tvDetail) {
            return null;
        }

        const currentSeason = tvDetail.seasons?.find(s => s.seasonNumber === seasonNumber);
        const seasonName = currentSeason?.name || `Season ${seasonNumber}`;
        const seasonPosterPath = currentSeason?.posterPath || null;

        // Determine Prev and Next episodes in current season
        const currentIndex = seasonEpisodes.findIndex(e => e.episodeNumber === episodeNumber);
        const prevEpisode = currentIndex > 0 ? seasonEpisodes[currentIndex - 1] : null;
        const nextEpisode = currentIndex !== -1 && currentIndex < seasonEpisodes.length - 1 ? seasonEpisodes[currentIndex + 1] : null;

        // Stills / Backdrops
        const stills: string[] = [];
        if (epData.still_path) {
            stills.push(`https://image.tmdb.org/t/p/original${epData.still_path}`);
        }
        (epData.images?.stills || [])
            .sort((a, b) => b.vote_average - a.vote_average)
            .forEach(s => {
                const fullUrl = `https://image.tmdb.org/t/p/original${s.file_path}`;
                if (!stills.includes(fullUrl)) {
                    stills.push(fullUrl);
                }
            });

        const backdropImages = stills.length > 0 ? stills : (tvDetail.backdropImages || []);

        // Posters (Season poster, episode still, and series poster)
        const posters: string[] = [];
        if (seasonPosterPath) {
            posters.push(seasonPosterPath);
        }
        if (epData.still_path) {
            posters.push(`https://image.tmdb.org/t/p/w500${epData.still_path}`);
        }
        if (tvDetail.posterPath && !posters.includes(tvDetail.posterPath)) {
            posters.push(tvDetail.posterPath);
        }
        const primaryPoster = posters[0] || (epData.still_path ? `https://image.tmdb.org/t/p/w500${epData.still_path}` : tvDetail.posterPath);

        // Runtime formatting
        const runtimeMinutes = epData.runtime ?? (tvDetail.runtime ? parseInt(tvDetail.runtime, 10) : null);
        let runtimeStr = "N/A";
        if (runtimeMinutes && !isNaN(runtimeMinutes)) {
            const h = Math.floor(runtimeMinutes / 60);
            const m = runtimeMinutes % 60;
            runtimeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
        }

        // Guest Stars
        const guestStars: CastMember[] = (epData.credits?.guest_stars || [])
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
            .map(actor => ({
                id: actor.id,
                name: actor.name,
                character: actor.character,
                profileImageUrl: actor.profile_path ? `https://image.tmdb.org/t/p/w500${actor.profile_path}` : null,
            }));

        // Regular Cast in Episode
        const regularCast: CastMember[] = (epData.credits?.cast || [])
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
            .slice(0, 15)
            .map(actor => ({
                id: actor.id,
                name: actor.name,
                character: actor.character,
                profileImageUrl: actor.profile_path ? `https://image.tmdb.org/t/p/w500${actor.profile_path}` : null,
            }));

        const combinedCast = [...guestStars, ...regularCast];

        // Crew
        const crewMap = new Map<number, CrewMember & { jobs: Set<string> }>();
        const episodeCrew = epData.credits?.crew || [];
        const prioritizedJobs = ['Director', 'Writer', 'Teleplay by', 'Story by', 'Director of Photography', 'Editor', 'Original Music Composer'];

        episodeCrew.forEach(c => {
            if (!crewMap.has(c.id)) {
                crewMap.set(c.id, {
                    id: c.id,
                    name: c.name,
                    job: c.job,
                    jobs: new Set([c.job]),
                    profileImageUrl: c.profile_path ? `https://image.tmdb.org/t/p/w500${c.profile_path}` : null,
                });
            } else {
                crewMap.get(c.id)!.jobs.add(c.job);
            }
        });

        const crewMembers: CrewMember[] = Array.from(crewMap.values())
            .sort((a, b) => {
                const aHasTop = Array.from(a.jobs).some(j => prioritizedJobs.includes(j)) ? 1 : 0;
                const bHasTop = Array.from(b.jobs).some(j => prioritizedJobs.includes(j)) ? 1 : 0;
                return bHasTop - aHasTop;
            })
            .map(c => ({
                id: c.id,
                name: c.name,
                job: Array.from(c.jobs).join(', '),
                profileImageUrl: c.profileImageUrl,
            }));

        // Videos
        let trailers: TrailerVideo[] = (epData.videos?.results || [])
            .filter(v => v.site === 'YouTube' && ['Trailer', 'Teaser', 'Clip', 'Featurette', 'Behind the Scenes'].includes(v.type))
            .map(v => ({
                id: v.id,
                key: v.key,
                name: v.name,
                site: v.site,
                type: v.type,
                official: v.official,
            }));

        if (trailers.length === 0 && tvDetail.trailers) {
            trailers = tvDetail.trailers;
        }

        // OMDb Ratings Logic for this Episode
        let omdbRatings: OMDbRatings | undefined;
        let certification = tvDetail.certification;

        if (epData.external_ids?.imdb_id) {
            try {
                const omdbData = await fetchOMDb<any>({ i: epData.external_ids.imdb_id, tomatoes: 'true' });
                if (omdbData && omdbData.Response === 'True') {
                    omdbRatings = {};
                    if (omdbData.imdbRating && omdbData.imdbRating !== 'N/A') {
                        omdbRatings.imdb = omdbData.imdbRating;
                    }
                    if (omdbData.Metascore && omdbData.Metascore !== 'N/A') {
                        omdbRatings.metacritic = omdbData.Metascore;
                    }
                    if (omdbData.Ratings && Array.isArray(omdbData.Ratings)) {
                        const rottenTomatoes = omdbData.Ratings.find((r: any) => r.Source === 'Rotten Tomatoes');
                        if (rottenTomatoes && rottenTomatoes.Value) {
                            omdbRatings.rottenTomatoes = rottenTomatoes.Value;
                        }
                    }
                    if (omdbData.tomatoURL && omdbData.tomatoURL !== 'N/A') {
                        omdbRatings.rottenTomatoesUrl = omdbData.tomatoURL;
                    }
                    if (omdbData.Rated && omdbData.Rated !== 'N/A') {
                        certification = omdbData.Rated;
                    }
                }
            } catch (error) {
                console.error(`Failed to fetch OMDb ratings for episode ${epData.external_ids.imdb_id}:`, error);
            }
        }

        const episodeTitleDetail: EpisodeDetail = {
            id: String(epData.id),
            title: epData.name || `Episode ${epData.episode_number}`,
            overview: epData.overview || tvDetail.overview || '',
            backdropImages,
            posterPath: primaryPoster,
            posters,
            logos: tvDetail.logos,
            releaseYear: epData.air_date ? new Date(epData.air_date).getFullYear() : tvDetail.releaseYear,
            airDate: epData.air_date,
            runtime: runtimeStr,
            genres: tvDetail.genres || [],
            rating: parseFloat((epData.vote_average || 0).toFixed(1)),
            cast: combinedCast,
            guestStars,
            regularCast,
            crew: crewMembers,
            trailers,
            certification,
            omdbRatings,
            imdbId: epData.external_ids?.imdb_id || undefined,
            mediaType: 'episode',
            episodeNumber: epData.episode_number,
            seasonNumber: epData.season_number,
            seriesId: tvId,
            seriesTitle: tvDetail.title,
            seasonName,
            seasonPosterPath,
            stillPath: epData.still_path ? `https://image.tmdb.org/t/p/w500${epData.still_path}` : null,
            stills,
            episodeType: epData.episode_type,
            productionCode: epData.production_code,
            prevEpisode,
            nextEpisode,
            seasonEpisodes,
            watchProviders: tvDetail.watchProviders,
            tmdbUrl: `https://www.themoviedb.org/tv/${tvId}/season/${seasonNumber}/episode/${episodeNumber}`,
        };

        return episodeTitleDetail;
    } catch (error) {
        console.error(`Failed to fetch episode details for TV ID: ${tvId}, S${seasonNumber}E${episodeNumber}:`, error);
        return null;
    }
}
