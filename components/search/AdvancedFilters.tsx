import { useMemo } from 'react';
import { SearchFilters, SearchCategory, SearchMetadata } from '@/types/search';
import { RatingSlider } from './RatingSlider';
import { FilterChips } from './FilterChips';
import { SearchableMultiSelect } from './SearchableMultiSelect';
import { searchFilterCompanies, searchFilterKeywords } from '@/lib/services/search-service';
import { RotateCcw, Check, Search } from 'lucide-react';
import { motion } from 'framer-motion';

interface AdvancedFiltersProps {
    filters: SearchFilters;
    onChange: (filters: SearchFilters) => void;
    onReset: () => void;
    onApply: () => void;
    activeMediaType: SearchCategory;
    metadata: SearchMetadata | null;
    isMetadataLoading?: boolean;
}

const DECADE_OPTIONS: { label: string; value: number }[] = [
    { label: '2020s', value: 2020 },
    { label: '2010s', value: 2010 },
    { label: '2000s', value: 2000 },
    { label: '1990s', value: 1990 },
    { label: '1980s', value: 1980 },
    { label: '1970s', value: 1970 },
    { label: '1960s', value: 1960 },
    { label: '1950s', value: 1950 },
    { label: 'Pre-1950', value: 1900 },
];

const STREAMING_PROVIDER_OPTIONS: { label: string; value: string }[] = [
    { label: 'Netflix', value: '8' },
    { label: 'Prime Video', value: '9' },
    { label: 'Disney+', value: '337' },
    { label: 'Hulu', value: '15' },
    { label: 'HBO Max', value: '1899' },
    { label: 'Apple TV', value: '350' },
    { label: 'Paramount+', value: '2303' },
    { label: 'Peacock', value: '386' },
    { label: 'Crunchyroll', value: '283' },
    { label: 'MUBI', value: '11' },
];

const WATCH_REGION_OPTIONS: { label: string; value: string }[] = [
    { label: 'US', value: 'US' },
    { label: 'IN', value: 'IN' },
    { label: 'GB', value: 'GB' },
    { label: 'CA', value: 'CA' },
    { label: 'AU', value: 'AU' },
    { label: 'DE', value: 'DE' },
    { label: 'FR', value: 'FR' },
    { label: 'JP', value: 'JP' },
    { label: 'KR', value: 'KR' },
    { label: 'BR', value: 'BR' },
    { label: 'ES', value: 'ES' },
    { label: 'IT', value: 'IT' },
];

const RUNTIME_PRESETS = [
    { id: 'under_90', label: '< 90m', min: undefined, max: 89 },
    { id: '90_120', label: '90–120m', min: 90, max: 120 },
    { id: '120_180', label: '120–180m', min: 120, max: 180 },
    { id: 'over_180', label: '> 180m', min: 181, max: undefined },
] as const;

const FALLBACK_LANGUAGES = [
    { label: 'English', value: 'en', sublabel: 'EN' },
    { label: 'Spanish', value: 'es', sublabel: 'ES' },
    { label: 'French', value: 'fr', sublabel: 'FR' },
    { label: 'German', value: 'de', sublabel: 'DE' },
    { label: 'Japanese', value: 'ja', sublabel: 'JA' },
    { label: 'Korean', value: 'ko', sublabel: 'KO' },
    { label: 'Hindi', value: 'hi', sublabel: 'HI' },
    { label: 'Tamil', value: 'ta', sublabel: 'TA' },
    { label: 'Telugu', value: 'te', sublabel: 'TE' },
    { label: 'Malayalam', value: 'ml', sublabel: 'ML' },
    { label: 'Bengali', value: 'bn', sublabel: 'BN' },
    { label: 'Italian', value: 'it', sublabel: 'IT' },
    { label: 'Portuguese', value: 'pt', sublabel: 'PT' },
    { label: 'Chinese', value: 'zh', sublabel: 'ZH' },
    { label: 'Russian', value: 'ru', sublabel: 'RU' },
    { label: 'Arabic', value: 'ar', sublabel: 'AR' },
];

const FALLBACK_COUNTRIES = [
    { label: 'United States of America', value: 'US', sublabel: 'US' },
    { label: 'United Kingdom', value: 'GB', sublabel: 'GB' },
    { label: 'India', value: 'IN', sublabel: 'IN' },
    { label: 'Canada', value: 'CA', sublabel: 'CA' },
    { label: 'France', value: 'FR', sublabel: 'FR' },
    { label: 'Germany', value: 'DE', sublabel: 'DE' },
    { label: 'Japan', value: 'JP', sublabel: 'JP' },
    { label: 'South Korea', value: 'KR', sublabel: 'KR' },
    { label: 'Australia', value: 'AU', sublabel: 'AU' },
    { label: 'Spain', value: 'ES', sublabel: 'ES' },
    { label: 'Italy', value: 'IT', sublabel: 'IT' },
];

const FALLBACK_MOVIE_GENRES = [
    { label: 'Action', value: 28 },
    { label: 'Adventure', value: 12 },
    { label: 'Animation', value: 16 },
    { label: 'Comedy', value: 35 },
    { label: 'Crime', value: 80 },
    { label: 'Documentary', value: 99 },
    { label: 'Drama', value: 18 },
    { label: 'Family', value: 10751 },
    { label: 'Fantasy', value: 14 },
    { label: 'History', value: 36 },
    { label: 'Horror', value: 27 },
    { label: 'Music', value: 10402 },
    { label: 'Mystery', value: 9648 },
    { label: 'Romance', value: 10749 },
    { label: 'Science Fiction', value: 878 },
    { label: 'TV Movie', value: 10770 },
    { label: 'Thriller', value: 53 },
    { label: 'War', value: 10752 },
    { label: 'Western', value: 37 },
];

const FALLBACK_TV_GENRES = [
    { label: 'Action & Adventure', value: 10759 },
    { label: 'Animation', value: 16 },
    { label: 'Comedy', value: 35 },
    { label: 'Crime', value: 80 },
    { label: 'Documentary', value: 99 },
    { label: 'Drama', value: 18 },
    { label: 'Family', value: 10751 },
    { label: 'Kids', value: 10762 },
    { label: 'Mystery', value: 9648 },
    { label: 'News', value: 10763 },
    { label: 'Reality', value: 10764 },
    { label: 'Sci-Fi & Fantasy', value: 10765 },
    { label: 'Soap', value: 10766 },
    { label: 'Talk', value: 10767 },
    { label: 'War & Politics', value: 10768 },
    { label: 'Western', value: 37 },
];

const FALLBACK_GAME_GENRES = [
    { label: 'Role-playing (RPG)', value: 12 },
    { label: 'Shooter', value: 5 },
    { label: 'Adventure', value: 31 },
    { label: 'Strategy', value: 15 },
    { label: 'Platform', value: 8 },
    { label: 'Fighting', value: 4 },
    { label: 'Puzzle', value: 9 },
    { label: 'Racing', value: 10 },
    { label: 'Sport', value: 14 },
    { label: 'Simulator', value: 13 },
    { label: 'Indie', value: 32 },
    { label: 'Arcade', value: 33 },
];

function MatchModeToggle({
    value,
    onChange,
}: {
    value: 'any' | 'all';
    onChange: (next: 'any' | 'all') => void;
}) {
    return (
        <div className="inline-flex items-center bg-neutral-800 rounded-full p-0.5 border border-white/5 text-[10px] font-medium">
            <button
                type="button"
                onClick={() => onChange('any')}
                className={`px-2 py-0.5 rounded-full transition-colors ${
                    value === 'any' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
            >
                Any
            </button>
            <button
                type="button"
                onClick={() => onChange('all')}
                className={`px-2 py-0.5 rounded-full transition-colors ${
                    value === 'all' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                }`}
            >
                All
            </button>
        </div>
    );
}

export function AdvancedFilters({
    filters,
    onChange,
    onReset,
    onApply,
    activeMediaType,
    metadata,
    isMetadataLoading,
}: AdvancedFiltersProps) {
    const updateFilter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
        onChange({ ...filters, [key]: value });
    };

    const isAll = activeMediaType === 'all';
    const isGame = activeMediaType === 'game';
    const isTV = activeMediaType === 'tv';
    const isMovie = activeMediaType === 'movie';
    const isPerson = activeMediaType === 'person';

    const ratingEnabled = filters.minRating !== undefined;
    const handleRatingToggle = (enabled: boolean) => {
        updateFilter('minRating', enabled ? 7 : undefined);
    };

    const selectedDecades = filters.releaseDecades || [];
    const multipleDecadesSelected = selectedDecades.length > 1;
    const singleDecade = selectedDecades.length === 1 ? selectedDecades[0] : undefined;

    const yearOptions = useMemo(() => {
        const currentYear = new Date().getFullYear();
        if (multipleDecadesSelected) return [];

        let startYear = currentYear + 1;
        let endYear = 1900;

        if (singleDecade !== undefined) {
            if (singleDecade === 1900) {
                startYear = 1949;
                endYear = 1900;
            } else if (singleDecade === 2020) {
                startYear = currentYear + 1;
                endYear = 2020;
            } else {
                startYear = singleDecade + 9;
                endYear = singleDecade;
            }
        }

        const years: number[] = [];
        for (let y = startYear; y >= endYear; y--) {
            years.push(y);
        }
        return years;
    }, [multipleDecadesSelected, singleDecade]);

    const handleDecadesChange = (values: (string | number)[]) => {
        const nextDecades = values.map(v => Number(v)).sort((a, b) => b - a);
        const nextFilters: SearchFilters = {
            ...filters,
            releaseDecades: nextDecades.length > 0 ? nextDecades : undefined,
        };

        // Specific year is invalid when multiple decades are selected,
        // or when the selected year falls outside a newly selected single decade.
        if (nextDecades.length > 1) {
            nextFilters.releaseYear = undefined;
        } else if (nextDecades.length === 1 && nextFilters.releaseYear) {
            const d = nextDecades[0];
            const y = nextFilters.releaseYear;
            const inDecade = d === 1900 ? y >= 1900 && y <= 1949 : y >= d && y <= d + 9;
            if (!inDecade) {
                nextFilters.releaseYear = undefined;
            }
        }

        onChange(nextFilters);
    };

    const genreOptions = useMemo(() => {
        if (isGame) return metadata?.gameGenres?.length ? metadata.gameGenres : FALLBACK_GAME_GENRES;
        if (isTV) return metadata?.tvGenres?.length ? metadata.tvGenres : FALLBACK_TV_GENRES;
        if (isAll) {
            const movieGenres = metadata?.movieGenres?.length ? metadata.movieGenres : FALLBACK_MOVIE_GENRES;
            const tvGenres = metadata?.tvGenres?.length ? metadata.tvGenres : FALLBACK_TV_GENRES;
            const seen = new Set<number>();
            const merged: { label: string; value: number }[] = [];
            for (const g of [...movieGenres, ...tvGenres]) {
                if (seen.has(g.value)) continue;
                seen.add(g.value);
                merged.push(g);
            }
            return merged.sort((a, b) => a.label.localeCompare(b.label));
        }
        return metadata?.movieGenres?.length ? metadata.movieGenres : FALLBACK_MOVIE_GENRES;
    }, [isAll, isGame, isTV, metadata]);

    const languageOptions = metadata?.languages?.length ? metadata.languages : FALLBACK_LANGUAGES;
    const countryOptions = metadata?.countries?.length ? metadata.countries : FALLBACK_COUNTRIES;

    const selectedRuntimePreset = useMemo(() => {
        const match = RUNTIME_PRESETS.find(
            p => p.min === filters.runtimeMin && p.max === filters.runtimeMax
        );
        return match ? [match.id] : [];
    }, [filters.runtimeMin, filters.runtimeMax]);

    const handleRuntimePresetChange = (values: (string | number)[]) => {
        const id = values[0] as string | undefined;
        if (!id) {
            onChange({ ...filters, runtimeMin: undefined, runtimeMax: undefined });
            return;
        }
        const preset = RUNTIME_PRESETS.find(p => p.id === id);
        if (preset) {
            onChange({ ...filters, runtimeMin: preset.min, runtimeMax: preset.max });
        }
    };

    if (isPerson) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-5xl mx-auto mt-4 bg-neutral-900/60 backdrop-blur-xl border border-white/10 rounded-2xl p-5 sm:p-6 shadow-2xl"
        >
            <div className="flex items-center justify-between mb-6 border-b border-white/5 pb-4">
                <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-white">Advanced Search</h2>
                    <p className="text-xs text-neutral-400 mt-0.5">
                        Filter the full {isAll ? 'movies & TV series' : isGame ? 'IGDB game' : isTV ? 'TMDB TV' : 'TMDB movie'} catalog — with or without a title query.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onReset}
                    className="flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white transition-colors px-3 py-1.5 hover:bg-white/10 rounded-full flex-shrink-0"
                >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
                {/* Column 1: Primary Filters */}
                <div className="space-y-7">
                    {/* Your Watch Status */}
                    <div>
                        <label className="text-sm font-medium text-neutral-300 mb-3 block">Your Lists</label>
                        <div className="flex flex-col gap-2">
                            <label className="flex items-center gap-2.5 cursor-pointer group">
                                <div
                                    className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                                        filters.userStatus === 'unseen'
                                            ? 'bg-purple-600 border-purple-600'
                                            : 'border-neutral-600 group-hover:border-neutral-400'
                                    }`}
                                >
                                    {filters.userStatus === 'unseen' && <Check className="w-3.5 h-3.5 text-white" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={filters.userStatus === 'unseen'}
                                    onChange={() =>
                                        updateFilter('userStatus', filters.userStatus === 'unseen' ? undefined : 'unseen')
                                    }
                                />
                                <span className="text-sm text-neutral-300 group-hover:text-white transition-colors">
                                    Exclude titles I&apos;ve seen
                                </span>
                            </label>

                            <label className="flex items-center gap-2.5 cursor-pointer group">
                                <div
                                    className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                                        filters.userStatus === 'seen'
                                            ? 'bg-purple-600 border-purple-600'
                                            : 'border-neutral-600 group-hover:border-neutral-400'
                                    }`}
                                >
                                    {filters.userStatus === 'seen' && <Check className="w-3.5 h-3.5 text-white" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={filters.userStatus === 'seen'}
                                    onChange={() =>
                                        updateFilter('userStatus', filters.userStatus === 'seen' ? undefined : 'seen')
                                    }
                                />
                                <span className="text-sm text-neutral-300 group-hover:text-white transition-colors">
                                    Restrict to titles I&apos;ve seen
                                </span>
                            </label>
                        </div>
                    </div>

                    {/* Minimum Rating */}
                    <div className="pb-2">
                        <RatingSlider
                            value={filters.minRating ?? 7}
                            onChange={(v) => updateFilter('minRating', v)}
                            enabled={ratingEnabled}
                            onToggle={handleRatingToggle}
                        />
                    </div>

                    {/* Genres */}
                    <div>
                        <div className="flex items-center justify-between mb-3">
                            <label className="text-sm font-medium text-neutral-300">Genres</label>
                            {(filters.genres?.length || 0) > 1 && (
                                <MatchModeToggle
                                    value={filters.genreMatch || 'any'}
                                    onChange={(mode) => updateFilter('genreMatch', mode)}
                                />
                            )}
                        </div>
                        <FilterChips
                            variant="wrap"
                            options={genreOptions}
                            selected={filters.genres || []}
                            onChange={(v) => updateFilter('genres', v.map(Number))}
                        />
                    </div>

                    {/* Keywords (Real Async Autocomplete) */}
                    <SearchableMultiSelect
                        label="Keywords"
                        placeholder={isGame ? "Search game keywords (e.g. cyberpunk)..." : "Search keywords (e.g. time travel, heist)..."}
                        searchPlaceholder="Type a keyword..."
                        selected={filters.keywords || []}
                        selectedOptions={filters.keywordOptions}
                        onSearch={(q) => searchFilterKeywords(q, activeMediaType)}
                        onChange={(vals, opts) => {
                            onChange({
                                ...filters,
                                keywords: vals.length > 0 ? vals : undefined,
                                keywordOptions: opts.length > 0 ? opts : undefined,
                            });
                        }}
                        emptyText="No matching keywords found"
                        headerRight={
                            (filters.keywords?.length || 0) > 1 ? (
                                <MatchModeToggle
                                    value={filters.keywordMatch || 'all'}
                                    onChange={(mode) => updateFilter('keywordMatch', mode)}
                                />
                            ) : undefined
                        }
                    />

                    {/* Total Votes */}
                    <div>
                        <label className="text-sm font-medium text-neutral-300 mb-3 block">
                            {isGame ? 'Minimum Ratings Count' : 'Minimum Votes'}
                        </label>
                        <FilterChips
                            options={
                                isGame
                                    ? [
                                          { label: '10+', value: 10 },
                                          { label: '50+', value: 50 },
                                          { label: '100+', value: 100 },
                                          { label: '500+', value: 500 },
                                          { label: '1k+', value: 1000 },
                                      ]
                                    : [
                                          { label: '100+', value: 100 },
                                          { label: '1k+', value: 1000 },
                                          { label: '5k+', value: 5000 },
                                          { label: '10k+', value: 10000 },
                                          { label: '50k+', value: 50000 },
                                          { label: '100k+', value: 100000 },
                                      ]
                            }
                            selected={filters.minVotes ? [filters.minVotes] : []}
                            onChange={(v) => updateFilter('minVotes', v[0] as number | undefined)}
                            multiSelect={false}
                        />
                    </div>

                    {/* Decades (Multi-select) & Specific Year */}
                    <div className="space-y-4">
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <label className="text-sm font-medium text-neutral-300">
                                    Decades <span className="text-xs text-neutral-500 font-normal">(multi-select)</span>
                                </label>
                                {selectedDecades.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onChange({
                                                ...filters,
                                                releaseDecades: undefined,
                                                releaseYear: undefined,
                                            })
                                        }
                                        className="text-[11px] text-neutral-400 hover:text-white transition-colors"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                            <FilterChips
                                options={DECADE_OPTIONS}
                                selected={selectedDecades}
                                onChange={handleDecadesChange}
                                multiSelect={true}
                            />
                        </div>

                        <div className={multipleDecadesSelected ? 'opacity-45' : 'opacity-100'}>
                            <div className="flex items-center justify-between mb-2">
                                <label className="text-sm font-medium text-neutral-300">Specific Year</label>
                                {multipleDecadesSelected && (
                                    <span className="text-[11px] text-amber-400/90">
                                        Disabled with multiple decades
                                    </span>
                                )}
                            </div>
                            <select
                                className="w-full bg-neutral-800 border border-transparent rounded-lg text-sm text-white p-2.5 focus:outline-none focus:ring-1 focus:ring-white/20 disabled:cursor-not-allowed"
                                value={multipleDecadesSelected ? '' : filters.releaseYear || ''}
                                onChange={(e) =>
                                    updateFilter('releaseYear', e.target.value ? parseInt(e.target.value, 10) : undefined)
                                }
                                disabled={multipleDecadesSelected}
                            >
                                <option value="">
                                    {multipleDecadesSelected
                                        ? 'Disabled (multiple decades selected)'
                                        : singleDecade === 1900
                                          ? 'Any year (Pre-1950)'
                                          : singleDecade
                                            ? `Any year (${singleDecade}s)`
                                            : 'Any Year'}
                                </option>
                                {yearOptions.map(y => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Column 2: Secondary Filters */}
                <div className="space-y-7">
                    {/* Game Platforms */}
                    {isGame && (
                        <div>
                            <label className="text-sm font-medium text-neutral-300 mb-3 block">Platforms</label>
                            <FilterChips
                                options={[
                                    { label: 'PC', value: 'pc' },
                                    { label: 'PlayStation', value: 'ps' },
                                    { label: 'Xbox', value: 'xbox' },
                                    { label: 'Switch', value: 'switch' },
                                    { label: 'All Nintendo', value: 'nintendo' },
                                    { label: 'Mobile', value: 'mobile' },
                                ]}
                                selected={filters.platforms || []}
                                onChange={(v) => updateFilter('platforms', v.map(String))}
                            />
                        </div>
                    )}

                    {/* Language & Country (TMDB Full Lists) */}
                    {!isGame && (
                        <>
                            <SearchableMultiSelect
                                label={`Primary Language${metadata?.languages?.length ? ` (${metadata.languages.length})` : ''}`}
                                placeholder={isMetadataLoading ? "Loading languages..." : "Select one or more languages..."}
                                searchPlaceholder="Search language (e.g. Tamil, French, ja)..."
                                options={languageOptions}
                                selected={filters.language || []}
                                onChange={(vals) => updateFilter('language', vals.length > 0 ? vals : undefined)}
                            />

                            <SearchableMultiSelect
                                label={`Primary Country${metadata?.countries?.length ? ` (${metadata.countries.length})` : ''}`}
                                placeholder={isMetadataLoading ? "Loading countries..." : "Select one or more countries..."}
                                searchPlaceholder="Search country (e.g. India, Japan, US)..."
                                options={countryOptions}
                                selected={filters.country || []}
                                onChange={(vals) => updateFilter('country', vals.length > 0 ? vals : undefined)}
                            />
                        </>
                    )}

                    {/* Production Company / Studio (Real Async Autocomplete) */}
                    <SearchableMultiSelect
                        label={isGame ? "Developer / Publisher" : "Production Company"}
                        placeholder={isGame ? "Search studios (e.g. Rockstar, Nintendo)..." : "Search studios (e.g. A24, Warner Bros)..."}
                        searchPlaceholder="Type company name..."
                        selected={filters.company || []}
                        selectedOptions={filters.companyOptions}
                        onSearch={(q) => searchFilterCompanies(q, activeMediaType)}
                        onChange={(vals, opts) => {
                            onChange({
                                ...filters,
                                company: vals.length > 0 ? vals : undefined,
                                companyOptions: opts.length > 0 ? opts : undefined,
                            });
                        }}
                        emptyText="No matching companies found"
                    />

                    {/* Movies & TV: Streaming Providers, Runtime, Certification */}
                    {!isGame && (
                        <>
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <label className="text-sm font-medium text-neutral-300">Streaming Platforms</label>
                                    <select
                                        className="bg-neutral-800 border border-white/5 rounded-md text-xs text-neutral-300 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-white/20"
                                        value={filters.watchRegion || 'US'}
                                        onChange={(e) => updateFilter('watchRegion', e.target.value)}
                                        aria-label="Streaming region"
                                    >
                                        {WATCH_REGION_OPTIONS.map(r => (
                                            <option key={r.value} value={r.value}>
                                                {r.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <FilterChips
                                    options={STREAMING_PROVIDER_OPTIONS}
                                    selected={filters.streamingProviders || []}
                                    onChange={(v) =>
                                        updateFilter('streamingProviders', v.length > 0 ? v.map(String) : undefined)
                                    }
                                />
                            </div>

                            {/* Runtime */}
                            <div className="space-y-3">
                                <label className="text-sm font-medium text-neutral-300 block">
                                    {isTV ? 'Episode Runtime (minutes)' : 'Runtime (minutes)'}
                                </label>
                                <FilterChips
                                    options={RUNTIME_PRESETS.map(p => ({ label: p.label, value: p.id }))}
                                    selected={selectedRuntimePreset}
                                    onChange={handleRuntimePresetChange}
                                    multiSelect={false}
                                />
                                <div className="flex items-center gap-3">
                                    <input
                                        type="number"
                                        min={1}
                                        max={1000}
                                        placeholder="Min"
                                        value={filters.runtimeMin ?? ''}
                                        onChange={(e) =>
                                            updateFilter(
                                                'runtimeMin',
                                                e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : undefined
                                            )
                                        }
                                        className="w-full bg-neutral-800 border border-transparent rounded-lg px-3 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-white/20"
                                    />
                                    <span className="text-neutral-500 text-xs">to</span>
                                    <input
                                        type="number"
                                        min={1}
                                        max={1000}
                                        placeholder="Max"
                                        value={filters.runtimeMax ?? ''}
                                        onChange={(e) =>
                                            updateFilter(
                                                'runtimeMax',
                                                e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : undefined
                                            )
                                        }
                                        className="w-full bg-neutral-800 border border-transparent rounded-lg px-3 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-white/20"
                                    />
                                </div>
                            </div>

                            {/* Certification (Movies only — supported by TMDB /discover/movie) */}
                            {isMovie && (
                                <div>
                                    <label className="text-sm font-medium text-neutral-300 mb-3 block">
                                        Certification (US)
                                    </label>
                                    <FilterChips
                                        options={[
                                            { label: 'G', value: 'G' },
                                            { label: 'PG', value: 'PG' },
                                            { label: 'PG-13', value: 'PG-13' },
                                            { label: 'R', value: 'R' },
                                            { label: 'NC-17', value: 'NC-17' },
                                        ]}
                                        selected={filters.certification || []}
                                        onChange={(v) =>
                                            updateFilter('certification', v.length > 0 ? v.map(String) : undefined)
                                        }
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {filters.query?.trim() && (
                <p className="text-xs text-neutral-400 mt-6 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                    Tip: Combining a title query with filters narrows matching title search results by genre, rating, votes, year/decade, and language. Leave the search bar empty to filter the entire catalog with all filters (including keywords, studios, country, runtime, streaming, and certification).
                </p>
            )}

            <div className="mt-8 flex justify-center">
                <button
                    type="button"
                    onClick={onApply}
                    className="bg-white text-black px-8 py-3 rounded-full font-bold text-sm sm:text-base hover:bg-neutral-200 transition-colors flex items-center gap-2 shadow-lg shadow-white/10 cursor-pointer"
                >
                    <Search className="w-4 h-4" />
                    Show Results
                </button>
            </div>
        </motion.div>
    );
}
