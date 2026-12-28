"use client"

import * as React from "react"
import { SearchBar } from "@/components/search/SearchBar"
import { MediaTypeSwitch } from "@/components/search/MediaTypeSwitch"
import { AdvancedFilters } from "@/components/search/AdvancedFilters"
import { SearchResults } from "@/components/search/SearchResults"
import { SortControl } from "@/components/search/SortControl"
import { RecentSearches } from "@/components/search/RecentSearches"
import {
    MediaType,
    SearchCategory,
    SearchFilters,
    SearchMetadata,
    SearchResult,
    SortOption,
} from "@/types/search"
import {
    advancedSearch,
    getSearchMetadata,
    searchTitles,
} from "@/lib/services/search-service"
import { useUserLists } from "@/lib/store/user-lists-store"
import {
    ChevronDown,
    ChevronUp,
    History,
    Loader2,
    SlidersHorizontal,
    X,
} from "lucide-react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"

const SESSION_STORAGE_KEY = "cinepotato_advanced_search_state_v1"

interface ActiveChip {
    id: string
    label: string
    onRemove: () => void
}

function sortResultsClient(items: SearchResult[], sort: SortOption): SearchResult[] {
    if (sort === "relevance") return items
    const copy = [...items]
    copy.sort((a, b) => {
        switch (sort) {
            case "rating_desc":
                return (b.rating || 0) - (a.rating || 0) || (b.voteCount || 0) - (a.voteCount || 0)
            case "rating_asc":
                return (a.rating || 0) - (b.rating || 0) || (b.voteCount || 0) - (a.voteCount || 0)
            case "popularity_desc":
                return (b.popularity || 0) - (a.popularity || 0)
            case "popularity_asc":
                return (a.popularity || 0) - (b.popularity || 0)
            case "votes_desc":
                return (b.voteCount || 0) - (a.voteCount || 0)
            case "votes_asc":
                return (a.voteCount || 0) - (b.voteCount || 0)
            case "date_desc":
                return (b.releaseDate || "0000-00-00").localeCompare(a.releaseDate || "0000-00-00")
            case "date_asc":
                return (a.releaseDate || "9999-99-99").localeCompare(b.releaseDate || "9999-99-99")
            default:
                return 0
        }
    })
    return copy
}

function formatDecadeLabel(decade: number): string {
    return decade === 1900 ? "Pre-1950" : `${decade}s`
}

const STREAMING_LABELS: Record<string, string> = {
    "8": "Netflix",
    "9": "Prime Video",
    "337": "Disney+",
    "15": "Hulu",
    "1899": "HBO Max",
    "350": "Apple TV",
    "2303": "Paramount+",
    "386": "Peacock",
    "283": "Crunchyroll",
    "11": "MUBI",
}

const FALLBACK_MOVIE_GENRE_NAMES: Record<string, string> = {
    "28": "Action",
    "12": "Adventure",
    "16": "Animation",
    "35": "Comedy",
    "80": "Crime",
    "99": "Documentary",
    "18": "Drama",
    "10751": "Family",
    "14": "Fantasy",
    "36": "History",
    "27": "Horror",
    "10402": "Music",
    "9648": "Mystery",
    "10749": "Romance",
    "878": "Science Fiction",
    "10770": "TV Movie",
    "53": "Thriller",
    "10752": "War",
    "37": "Western",
}

const FALLBACK_TV_GENRE_NAMES: Record<string, string> = {
    "10759": "Action & Adventure",
    "16": "Animation",
    "35": "Comedy",
    "80": "Crime",
    "99": "Documentary",
    "18": "Drama",
    "10751": "Family",
    "10762": "Kids",
    "9648": "Mystery",
    "10763": "News",
    "10764": "Reality",
    "10765": "Sci-Fi & Fantasy",
    "10766": "Soap",
    "10767": "Talk",
    "10768": "War & Politics",
    "37": "Western",
}

const FALLBACK_GAME_GENRE_NAMES: Record<string, string> = {
    "12": "Role-playing (RPG)",
    "5": "Shooter",
    "31": "Adventure",
    "15": "Strategy",
    "8": "Platform",
    "4": "Fighting",
    "9": "Puzzle",
    "10": "Racing",
    "14": "Sport",
    "13": "Simulator",
    "32": "Indie",
    "33": "Arcade",
}

function getFallbackGenreName(gid: string | number, mediaType?: MediaType): string {
    const key = String(gid)
    if (mediaType === "game") return FALLBACK_GAME_GENRE_NAMES[key] || `Genre ${key}`
    if (mediaType === "tv") return FALLBACK_TV_GENRE_NAMES[key] || FALLBACK_MOVIE_GENRE_NAMES[key] || `Genre ${key}`
    return FALLBACK_MOVIE_GENRE_NAMES[key] || FALLBACK_TV_GENRE_NAMES[key] || `Genre ${key}`
}

function getDisplayLanguageName(code: string): string {
    try {
        const displayNames = new Intl.DisplayNames(["en"], { type: "language" })
        return displayNames.of(code) || code.toUpperCase()
    } catch {
        return code.toUpperCase()
    }
}

function getDisplayCountryName(code: string): string {
    try {
        const displayNames = new Intl.DisplayNames(["en"], { type: "region" })
        return displayNames.of(code) || code
    } catch {
        return code
    }
}

function createEmptyFilters(query: string, mediaType: SearchCategory): SearchFilters {
    return {
        query,
        mediaTypes: mediaType === "all" || mediaType === "person" ? [] : [mediaType],
    }
}

function stripTypeSpecificFilters(prev: SearchFilters, nextType: SearchCategory, query: string): SearchFilters {
    return {
        query,
        mediaTypes: nextType === "all" || nextType === "person" ? [] : [nextType],
        userStatus: prev.userStatus,
        minRating: prev.minRating,
        maxRating: prev.maxRating,
        minVotes: prev.minVotes,
        releaseDecades: prev.releaseDecades,
        releaseYear: prev.releaseYear,
        language: nextType === "game" ? undefined : prev.language,
        country: nextType === "game" ? undefined : prev.country,
        watchRegion: nextType === "game" ? undefined : prev.watchRegion,
    }
}

const VALID_SEARCH_CATEGORIES: SearchCategory[] = ["all", "movie", "tv", "game", "person"]

function SearchPageContent() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    const { lists } = useUserLists()

    const initialQuery = searchParams.get("q") || ""
    const initialMode = searchParams.get("mode") === "advanced" ? "advanced" : "recent"
    const urlTypeParam = searchParams.get("type") as SearchCategory | null
    const activeType: SearchCategory =
        urlTypeParam && VALID_SEARCH_CATEGORIES.includes(urlTypeParam)
            ? urlTypeParam
            : "all"

    const [query, setQuery] = React.useState(initialQuery)
    const [mode, setMode] = React.useState<"recent" | "advanced">(initialMode)
    const [sort, setSort] = React.useState<SortOption>(
        initialMode === "advanced" ? "popularity_desc" : "relevance"
    )
    const [isLoading, setIsLoading] = React.useState(false)
    const [isLoadingMore, setIsLoadingMore] = React.useState(false)
    const [results, setResults] = React.useState<SearchResult[]>([])
    const [page, setPage] = React.useState(1)
    const [totalResults, setTotalResults] = React.useState(0)
    const [hasMore, setHasMore] = React.useState(false)
    const [hasSearchedAdvanced, setHasSearchedAdvanced] = React.useState(false)
    const [error, setError] = React.useState<string | null>(null)

    const [metadata, setMetadata] = React.useState<SearchMetadata | null>(null)
    const [isMetadataLoading, setIsMetadataLoading] = React.useState(false)

    const [recentSearches, setRecentSearches] = React.useState<string[]>([])

    const [filters, setFilters] = React.useState<SearchFilters>(() =>
        createEmptyFilters(initialQuery, activeType === "person" && initialMode === "advanced" ? "all" : activeType)
    )
    const [activeFilters, setActiveFilters] = React.useState<SearchFilters | null>(null)
    const [isFiltersCollapsed, setIsFiltersCollapsed] = React.useState(false)
    const [isRestored, setIsRestored] = React.useState(false)

    const lastSyncedQueryRef = React.useRef(initialQuery)
    const queryRef = React.useRef(query)
    const requestCounterRef = React.useRef(0)

    React.useEffect(() => {
        queryRef.current = query
    }, [query])

    // Build set of watched/rated item keys from user lists
    const watchedKeySet = React.useMemo(() => {
        const set = new Set<string>()
        for (const list of lists) {
            if (list.id === "watched" || list.id === "ratings") {
                for (const item of list.items) {
                    set.add(`${item.media_type}:${item.id}`)
                }
            }
        }
        return set
    }, [lists])

    // Load recent searches on mount
    React.useEffect(() => {
        const stored = localStorage.getItem("cinepotato_recent_searches")
        if (stored) {
            try {
                setRecentSearches(JSON.parse(stored))
            } catch {
                // ignore
            }
        }
    }, [])

    // Restore last advanced search session when returning with ?mode=advanced
    React.useEffect(() => {
        if (initialMode === "advanced") {
            try {
                const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
                if (raw) {
                    const parsed = JSON.parse(raw)
                    if (parsed?.filters) {
                        setFilters(parsed.filters)
                    }
                    if (parsed?.activeFilters) {
                        setActiveFilters(parsed.activeFilters)
                        setHasSearchedAdvanced(true)
                        setIsFiltersCollapsed(Boolean(parsed.isFiltersCollapsed))
                    }
                    if (parsed?.sort) {
                        setSort(parsed.sort)
                    }
                }
            } catch {
                // ignore
            }
        }
        setIsRestored(true)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Persist advanced search state for seamless Back navigation
    React.useEffect(() => {
        if (!isRestored || mode !== "advanced") return
        try {
            sessionStorage.setItem(
                SESSION_STORAGE_KEY,
                JSON.stringify({
                    filters,
                    activeFilters,
                    isFiltersCollapsed,
                    sort,
                })
            )
        } catch {
            // ignore
        }
    }, [isRestored, mode, filters, activeFilters, isFiltersCollapsed, sort])

    // Load full TMDB/IGDB metadata (187 languages, 251 countries, real genres) when entering advanced mode
    React.useEffect(() => {
        if (mode !== "advanced" || metadata) return
        let cancelled = false
        setIsMetadataLoading(true)
        getSearchMetadata()
            .then(data => {
                if (!cancelled) setMetadata(data)
            })
            .catch(err => {
                console.warn("Failed to load search metadata:", err)
            })
            .finally(() => {
                if (!cancelled) setIsMetadataLoading(false)
            })
        return () => {
            cancelled = true
        }
    }, [mode, metadata])

    const addRecentSearch = React.useCallback((search: string) => {
        const trimmed = search.trim()
        if (!trimmed) return
        setRecentSearches(prev => {
            const updated = [trimmed, ...prev.filter(s => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 10)
            localStorage.setItem("cinepotato_recent_searches", JSON.stringify(updated))
            return updated
        })
    }, [])

    const syncUrlParams = React.useCallback(
        (updates: { q?: string; mode?: "recent" | "advanced"; type?: SearchCategory }) => {
            const params = new URLSearchParams(window.location.search)
            if (updates.q !== undefined) {
                if (updates.q.trim()) params.set("q", updates.q.trim())
                else params.delete("q")
            }
            if (updates.mode !== undefined) {
                if (updates.mode === "advanced") params.set("mode", "advanced")
                else params.delete("mode")
            }
            if (updates.type !== undefined) {
                if (updates.type === "all") params.delete("type")
                else params.set("type", updates.type)
            }
            const qs = params.toString()
            const newUrl = qs ? `${pathname}?${qs}` : pathname
            window.history.replaceState(null, "", newUrl)
        },
        [pathname]
    )

    const setActiveType = React.useCallback(
        (newType: SearchCategory) => {
            const params = new URLSearchParams(window.location.search)
            if (newType === "all") params.delete("type")
            else params.set("type", newType)
            if (query.trim()) params.set("q", query.trim())
            else params.delete("q")
            if (mode === "advanced") params.set("mode", "advanced")
            else params.delete("mode")
            lastSyncedQueryRef.current = query

            if (mode === "advanced") {
                setFilters(prev => stripTypeSpecificFilters(prev, newType, query))
                if (hasSearchedAdvanced) {
                    const nextActive = stripTypeSpecificFilters(activeFilters || filters, newType, query.trim())
                    setActiveFilters(nextActive)
                }
            } else {
                setFilters(prev => ({
                    ...prev,
                    mediaTypes: newType === "all" || newType === "person" ? [] : [newType],
                }))
            }

            const qs = params.toString()
            router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
        },
        [pathname, router, query, mode, hasSearchedAdvanced, activeFilters, filters]
    )

    const handleModeChange = React.useCallback(
        (nextMode: "recent" | "advanced") => {
            setMode(nextMode)
            setError(null)
            syncUrlParams({ mode: nextMode })

            if (nextMode === "advanced") {
                if (sort === "relevance") setSort("popularity_desc")
                if (activeType === "person") {
                    const params = new URLSearchParams(window.location.search)
                    params.delete("type")
                    params.set("mode", "advanced")
                    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
                }
                setFilters(prev => ({
                    ...prev,
                    query,
                    mediaTypes: activeType === "person" || activeType === "all" ? [] : [activeType],
                }))
            } else {
                setIsFiltersCollapsed(false)
                setSort("relevance")
                if (!query.trim()) {
                    setResults([])
                    setTotalResults(0)
                    setHasMore(false)
                }
            }
        },
        [activeType, pathname, query, router, sort, syncUrlParams]
    )

    const handleClear = React.useCallback(() => {
        setQuery("")
        lastSyncedQueryRef.current = ""
        setFilters(prev => ({ ...prev, query: "" }))
        syncUrlParams({ q: "" })
        if (mode === "recent") {
            setResults([])
            setTotalResults(0)
            setHasMore(false)
        } else if (hasSearchedAdvanced && activeFilters) {
            setActiveFilters({ ...activeFilters, query: "" })
        }
    }, [mode, hasSearchedAdvanced, activeFilters, syncUrlParams])

    const handleSelectRecent = React.useCallback(
        (selectedQuery: string) => {
            setQuery(selectedQuery)
            addRecentSearch(selectedQuery)
            lastSyncedQueryRef.current = selectedQuery
            setMode("recent")
            syncUrlParams({ q: selectedQuery, mode: "recent" })
        },
        [addRecentSearch, syncUrlParams]
    )

    const handleSubmit = React.useCallback(
        (submittedQuery: string) => {
            const trimmed = submittedQuery.trim()
            if (trimmed) addRecentSearch(trimmed)
            lastSyncedQueryRef.current = submittedQuery
            syncUrlParams({ q: trimmed })

            if (mode === "advanced") {
                const nextFilters: SearchFilters = {
                    ...filters,
                    query: trimmed,
                    mediaTypes: activeType === "person" || activeType === "all" ? [] : [activeType],
                }
                setFilters(nextFilters)
                setActiveFilters(nextFilters)
                setHasSearchedAdvanced(true)
                setIsFiltersCollapsed(true)
            }
        },
        [activeType, addRecentSearch, filters, mode, syncUrlParams]
    )

    // Keep query synced to URL shallowly (for quick search typing & URL sharing)
    React.useEffect(() => {
        const timer = setTimeout(() => {
            const trimmed = query.trim()
            if (lastSyncedQueryRef.current !== query) {
                lastSyncedQueryRef.current = query
                syncUrlParams({ q: trimmed })
            }
            setFilters(prev => (prev.query === query ? prev : { ...prev, query }))
        }, 300)
        return () => clearTimeout(timer)
    }, [query, syncUrlParams])

    // Sync query from external URL navigation
    React.useEffect(() => {
        const urlQ = searchParams.get("q") || ""
        if (urlQ === lastSyncedQueryRef.current || urlQ.trim() === queryRef.current.trim()) {
            return
        }
        lastSyncedQueryRef.current = urlQ
        setQuery(urlQ)
    }, [searchParams])

    // Execute Quick Search (Recent mode)
    React.useEffect(() => {
        if (!isRestored || mode !== "recent") return

        const trimmed = query.trim()
        if (!trimmed) {
            setResults([])
            setTotalResults(0)
            setHasMore(false)
            setError(null)
            return
        }

        const requestId = ++requestCounterRef.current
        const timer = setTimeout(async () => {
            setIsLoading(true)
            setError(null)
            try {
                const data = await searchTitles(trimmed, activeType === "all" ? undefined : activeType)
                if (requestId !== requestCounterRef.current) return
                const sorted = sortResultsClient(data, sort)
                setResults(sorted)
                setTotalResults(sorted.length)
                setHasMore(false)
                setPage(1)
            } catch (err: unknown) {
                if (requestId !== requestCounterRef.current) return
                setError(err instanceof Error ? err.message : "An unexpected error occurred while searching.")
                setResults([])
            } finally {
                if (requestId === requestCounterRef.current) {
                    setIsLoading(false)
                }
            }
        }, 300)

        return () => clearTimeout(timer)
    }, [isRestored, mode, query, activeType, sort])

    // Filter user's watched list locally when userStatus === 'seen'
    const filterSeenFromUserLists = React.useCallback(
        (currentFilters: SearchFilters, currentSort: SortOption): SearchResult[] => {
            const mediaType = currentFilters.mediaTypes?.[0]
            const watchedList = lists.find(l => l.id === "watched")
            const ratingsList = lists.find(l => l.id === "ratings")
            const seenMap = new Map<string, SearchResult>()

            const allItems = [...(watchedList?.items || []), ...(ratingsList?.items || [])]
            for (const item of allItems) {
                if (mediaType && item.media_type !== mediaType) continue
                const key = `${item.media_type}:${item.id}`
                if (seenMap.has(key)) continue
                seenMap.set(key, {
                    id: String(item.id),
                    title: item.title,
                    mediaType: item.media_type as MediaType,
                    posterPath: item.poster_path
                        ? item.poster_path.startsWith("http")
                            ? item.poster_path
                            : `https://image.tmdb.org/t/p/w500${item.poster_path}`
                        : undefined,
                    backdropPath: item.backdrop_path
                        ? item.backdrop_path.startsWith("http")
                            ? item.backdrop_path
                            : `https://image.tmdb.org/t/p/original${item.backdrop_path}`
                        : undefined,
                    releaseDate: item.release_year ? `${item.release_year}-01-01` : undefined,
                    rating: item.rating_tmdb ?? item.rating_imdb ?? item.rating_user ?? 0,
                })
            }

            let items = Array.from(seenMap.values())
            const q = currentFilters.query?.trim().toLowerCase()
            if (q) {
                items = items.filter(i => i.title.toLowerCase().includes(q))
            }
            if (currentFilters.minRating !== undefined) {
                items = items.filter(i => (i.rating || 0) >= currentFilters.minRating!)
            }
            if (currentFilters.releaseYear) {
                items = items.filter(i => {
                    const y = i.releaseDate ? parseInt(i.releaseDate.slice(0, 4), 10) : NaN
                    return y === currentFilters.releaseYear
                })
            } else if (currentFilters.releaseDecades && currentFilters.releaseDecades.length > 0) {
                items = items.filter(i => {
                    const y = i.releaseDate ? parseInt(i.releaseDate.slice(0, 4), 10) : NaN
                    if (!Number.isFinite(y)) return false
                    return currentFilters.releaseDecades!.some(d =>
                        d === 1900 ? y < 1950 : y >= d && y <= d + 9
                    )
                })
            }

            return sortResultsClient(items, currentSort === "relevance" ? "popularity_desc" : currentSort)
        },
        [lists]
    )

    // Execute Advanced Search (page 1 or load more)
    const runAdvancedSearch = React.useCallback(
        async (targetFilters: SearchFilters, targetSort: SortOption, targetPage: number, append: boolean) => {
            const requestId = ++requestCounterRef.current
            if (append) setIsLoadingMore(true)
            else setIsLoading(true)
            setError(null)

            try {
                // Fast local path when user restricts strictly to titles they've seen
                if (
                    targetFilters.userStatus === "seen" &&
                    !(targetFilters.keywords?.length) &&
                    !(targetFilters.company?.length) &&
                    !(targetFilters.country?.length) &&
                    !(targetFilters.language?.length) &&
                    !(targetFilters.streamingProviders?.length) &&
                    !(targetFilters.certification?.length) &&
                    !targetFilters.runtimeMin &&
                    !targetFilters.runtimeMax &&
                    !(targetFilters.genres?.length)
                ) {
                    const seenResults = filterSeenFromUserLists(targetFilters, targetSort)
                    if (requestId !== requestCounterRef.current) return
                    setResults(seenResults)
                    setPage(1)
                    setTotalResults(seenResults.length)
                    setHasMore(false)
                    return
                }

                let currentPage = targetPage
                let collected: SearchResult[] = []
                let lastHasMore = false
                let reportedTotal = 0
                const maxExtraFetches = targetFilters.userStatus === "unseen" ? 2 : 0

                for (let attempt = 0; attempt <= maxExtraFetches; attempt++) {
                    const resp = await advancedSearch(targetFilters, targetSort, currentPage)
                    if (requestId !== requestCounterRef.current) return

                    reportedTotal = resp.totalResults
                    lastHasMore = resp.hasMore

                    let batch = resp.results
                    if (targetFilters.userStatus === "unseen") {
                        batch = batch.filter(r => !watchedKeySet.has(`${r.mediaType}:${r.id}`))
                    } else if (targetFilters.userStatus === "seen") {
                        batch = batch.filter(r => watchedKeySet.has(`${r.mediaType}:${r.id}`))
                    }

                    collected = [...collected, ...batch]

                    if (!lastHasMore || collected.length >= 12 || attempt === maxExtraFetches) {
                        break
                    }
                    currentPage++
                }

                setPage(currentPage)
                setHasMore(lastHasMore)
                setTotalResults(reportedTotal)
                setResults(prev => {
                    if (!append) return collected
                    const seen = new Set(prev.map(r => `${r.mediaType}:${r.id}`))
                    const merged = [...prev]
                    for (const item of collected) {
                        const key = `${item.mediaType}:${item.id}`
                        if (!seen.has(key)) {
                            seen.add(key)
                            merged.push(item)
                        }
                    }
                    return merged
                })
            } catch (err: unknown) {
                if (requestId !== requestCounterRef.current) return
                console.error("Advanced search failed:", err)
                setError(err instanceof Error ? err.message : "Failed to load advanced search results.")
                if (!append) setResults([])
            } finally {
                if (requestId === requestCounterRef.current) {
                    setIsLoading(false)
                    setIsLoadingMore(false)
                }
            }
        },
        [filterSeenFromUserLists, watchedKeySet]
    )

    // Re-run Advanced Search whenever activeFilters or sort changes
    React.useEffect(() => {
        if (!isRestored || mode !== "advanced" || !hasSearchedAdvanced || !activeFilters) return
        runAdvancedSearch(activeFilters, sort, 1, false)
    }, [isRestored, mode, hasSearchedAdvanced, activeFilters, sort, runAdvancedSearch])

    const handleApplyFilters = () => {
        const committed: SearchFilters = {
            ...filters,
            query: query.trim(),
            mediaTypes: activeType === "person" || activeType === "all" ? [] : [activeType],
        }
        setFilters(committed)
        setActiveFilters(committed)
        setHasSearchedAdvanced(true)
        setIsFiltersCollapsed(true)
        if (committed.query) addRecentSearch(committed.query)
    }

    const handleResetFilters = () => {
        const reset = createEmptyFilters(query, activeType === "person" ? "all" : activeType)
        setFilters(reset)
        setActiveFilters(null)
        setHasSearchedAdvanced(false)
        setResults([])
        setTotalResults(0)
        setHasMore(false)
        setIsFiltersCollapsed(false)
        setError(null)
        try {
            sessionStorage.removeItem(SESSION_STORAGE_KEY)
        } catch {
            // ignore
        }
    }

    const handleLoadMore = () => {
        if (!activeFilters || !hasMore || isLoadingMore) return
        runAdvancedSearch(activeFilters, sort, page + 1, true)
    }

    // Remove a single active filter chip and immediately re-run search
    const removeActiveFilter = React.useCallback(
        (updater: (prev: SearchFilters) => SearchFilters) => {
            if (!activeFilters) return
            const next = updater(activeFilters)
            setFilters(next)
            setActiveFilters(next)
        },
        [activeFilters]
    )

    const activeChips: ActiveChip[] = React.useMemo(() => {
        if (!activeFilters || mode !== "advanced") return []
        const chips: ActiveChip[] = []

        if (activeFilters.query?.trim()) {
            chips.push({
                id: "query",
                label: `"${activeFilters.query.trim()}"`,
                onRemove: () => {
                    setQuery("")
                    syncUrlParams({ q: "" })
                    removeActiveFilter(p => ({ ...p, query: "" }))
                },
            })
        }

        if (activeFilters.userStatus && activeFilters.userStatus !== "all") {
            chips.push({
                id: "status",
                label: activeFilters.userStatus === "unseen" ? "Unseen only" : "Seen only",
                onRemove: () => removeActiveFilter(p => ({ ...p, userStatus: undefined })),
            })
        }

        if (activeFilters.minRating !== undefined) {
            chips.push({
                id: "rating",
                label: `Rating ${activeFilters.minRating}+`,
                onRemove: () => removeActiveFilter(p => ({ ...p, minRating: undefined })),
            })
        }

        if (activeFilters.minVotes) {
            chips.push({
                id: "votes",
                label: `${activeFilters.minVotes >= 1000 ? `${activeFilters.minVotes / 1000}k` : activeFilters.minVotes}+ votes`,
                onRemove: () => removeActiveFilter(p => ({ ...p, minVotes: undefined })),
            })
        }

        const activeMediaType = activeFilters.mediaTypes?.[0]
        const genreList =
            activeMediaType === "game"
                ? metadata?.gameGenres
                : activeMediaType === "tv"
                  ? metadata?.tvGenres
                  : activeMediaType === "movie"
                    ? metadata?.movieGenres
                    : [
                          ...(metadata?.movieGenres || []),
                          ...(metadata?.tvGenres || []),
                          ...(metadata?.gameGenres || []),
                      ]
        for (const gid of activeFilters.genres || []) {
            const name =
                genreList?.find(g => String(g.value) === String(gid))?.label ||
                getFallbackGenreName(gid, activeMediaType)
            chips.push({
                id: `genre-${gid}`,
                label: name,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.genres || []).filter(g => g !== gid)
                        return { ...p, genres: next.length ? next : undefined }
                    }),
            })
        }

        for (const kw of activeFilters.keywords || []) {
            const label = activeFilters.keywordOptions?.find(o => o.value === kw)?.label || kw
            chips.push({
                id: `kw-${kw}`,
                label: `#${label}`,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.keywords || []).filter(k => k !== kw)
                        const nextOpts = (p.keywordOptions || []).filter(o => o.value !== kw)
                        return {
                            ...p,
                            keywords: next.length ? next : undefined,
                            keywordOptions: nextOpts.length ? nextOpts : undefined,
                        }
                    }),
            })
        }

        if (activeFilters.releaseYear) {
            chips.push({
                id: "year",
                label: String(activeFilters.releaseYear),
                onRemove: () => removeActiveFilter(p => ({ ...p, releaseYear: undefined })),
            })
        } else {
            for (const d of activeFilters.releaseDecades || []) {
                chips.push({
                    id: `decade-${d}`,
                    label: formatDecadeLabel(d),
                    onRemove: () =>
                        removeActiveFilter(p => {
                            const next = (p.releaseDecades || []).filter(x => x !== d)
                            return { ...p, releaseDecades: next.length ? next : undefined }
                        }),
                })
            }
        }

        for (const lang of activeFilters.language || []) {
            const name =
                metadata?.languages?.find(l => String(l.value).toLowerCase() === lang.toLowerCase())?.label ||
                getDisplayLanguageName(lang)
            chips.push({
                id: `lang-${lang}`,
                label: name,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.language || []).filter(l => l !== lang)
                        return { ...p, language: next.length ? next : undefined }
                    }),
            })
        }

        for (const c of activeFilters.country || []) {
            const name =
                metadata?.countries?.find(x => String(x.value).toUpperCase() === c.toUpperCase())?.label ||
                getDisplayCountryName(c)
            chips.push({
                id: `country-${c}`,
                label: name,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.country || []).filter(x => x !== c)
                        return { ...p, country: next.length ? next : undefined }
                    }),
            })
        }

        for (const comp of activeFilters.company || []) {
            const name = activeFilters.companyOptions?.find(o => o.value === comp)?.label || comp
            chips.push({
                id: `comp-${comp}`,
                label: name,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.company || []).filter(x => x !== comp)
                        const nextOpts = (p.companyOptions || []).filter(o => o.value !== comp)
                        return {
                            ...p,
                            company: next.length ? next : undefined,
                            companyOptions: nextOpts.length ? nextOpts : undefined,
                        }
                    }),
            })
        }

        for (const prov of activeFilters.streamingProviders || []) {
            chips.push({
                id: `prov-${prov}`,
                label: STREAMING_LABELS[prov] || `Provider ${prov}`,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.streamingProviders || []).filter(x => x !== prov)
                        return { ...p, streamingProviders: next.length ? next : undefined }
                    }),
            })
        }

        if (activeFilters.runtimeMin !== undefined || activeFilters.runtimeMax !== undefined) {
            const label =
                activeFilters.runtimeMin && activeFilters.runtimeMax
                    ? `${activeFilters.runtimeMin}–${activeFilters.runtimeMax}m`
                    : activeFilters.runtimeMin
                      ? `≥ ${activeFilters.runtimeMin}m`
                      : `≤ ${activeFilters.runtimeMax}m`
            chips.push({
                id: "runtime",
                label,
                onRemove: () => removeActiveFilter(p => ({ ...p, runtimeMin: undefined, runtimeMax: undefined })),
            })
        }

        for (const cert of activeFilters.certification || []) {
            chips.push({
                id: `cert-${cert}`,
                label: cert,
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.certification || []).filter(x => x !== cert)
                        return { ...p, certification: next.length ? next : undefined }
                    }),
            })
        }

        for (const plat of activeFilters.platforms || []) {
            chips.push({
                id: `plat-${plat}`,
                label: plat.toUpperCase(),
                onRemove: () =>
                    removeActiveFilter(p => {
                        const next = (p.platforms || []).filter(x => x !== plat)
                        return { ...p, platforms: next.length ? next : undefined }
                    }),
            })
        }

        return chips
    }, [activeFilters, mode, metadata, removeActiveFilter, syncUrlParams])

    const showResultsSection =
        mode === "advanced"
            ? hasSearchedAdvanced || isLoading || Boolean(error)
            : Boolean(query.trim()) || results.length > 0 || isLoading || Boolean(error)

    return (
        <div className="min-h-screen bg-black text-white pb-24">
            {/* Header / Search Area */}
            <div className="sticky top-0 z-40 bg-black/90 backdrop-blur-xl border-b border-white/5 pb-4 pt-4 px-4">
                <SearchBar
                    value={query}
                    onChange={setQuery}
                    onSubmit={handleSubmit}
                    onClear={handleClear}
                    autoFocus={mode === "recent"}
                />
                <div className="absolute top-full left-0 right-0 h-4 bg-gradient-to-b from-black/90 to-transparent pointer-events-none" />
            </div>

            {/* Scrollable Controls Area */}
            <div className="px-4 pt-6 pb-2 space-y-5">
                <div className="flex flex-col items-center gap-4 max-w-2xl mx-auto w-full">
                    <MediaTypeSwitch
                        activeType={mode === "advanced" && activeType === "person" ? "all" : activeType}
                        onChange={setActiveType}
                        isAdvanced={mode === "advanced"}
                    />

                    {/* Search Mode Toggle */}
                    <div className="flex items-center bg-neutral-900 border border-white/10 rounded-full p-1 gap-1">
                        <button
                            type="button"
                            onClick={() => handleModeChange("recent")}
                            className={`
                                flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer
                                ${mode === "recent" ? "bg-white text-black shadow-lg" : "text-neutral-400 hover:text-white hover:bg-white/5"}
                            `}
                        >
                            <History className="w-3 h-3" />
                            Recent
                        </button>
                        <button
                            type="button"
                            onClick={() => handleModeChange("advanced")}
                            className={`
                                flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer
                                ${mode === "advanced" ? "bg-white text-black shadow-lg" : "text-neutral-400 hover:text-white hover:bg-white/5"}
                            `}
                        >
                            <SlidersHorizontal className="w-3 h-3" />
                            Advanced
                        </button>
                    </div>
                </div>
            </div>

            <div className="px-4 max-w-6xl mx-auto pt-3 space-y-6">
                {mode === "recent" && !query.trim() && results.length === 0 && !isLoading && (
                    <RecentSearches
                        searches={recentSearches}
                        onSelect={handleSelectRecent}
                        onClear={() => {
                            setRecentSearches([])
                            localStorage.removeItem("cinepotato_recent_searches")
                        }}
                        onRemove={(q) => {
                            setRecentSearches(prev => {
                                const updated = prev.filter(s => s !== q)
                                localStorage.setItem("cinepotato_recent_searches", JSON.stringify(updated))
                                return updated
                            })
                        }}
                    />
                )}

                {mode === "advanced" && (
                    <>
                        {/* Collapsed Active Filter Bar */}
                        {hasSearchedAdvanced && isFiltersCollapsed ? (
                            <div className="w-full max-w-6xl mx-auto bg-neutral-900/60 backdrop-blur-xl border border-white/10 rounded-xl p-3 sm:p-4 flex flex-col gap-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-sm text-neutral-300">
                                        <SlidersHorizontal className="w-4 h-4 text-purple-400" />
                                        <span className="font-medium text-white">Active Filters</span>
                                        <span className="text-xs text-neutral-500">
                                            ({activeChips.length === 0 ? "All titles" : activeChips.length})
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {activeChips.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={handleResetFilters}
                                                className="text-xs text-neutral-400 hover:text-white px-2.5 py-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                                            >
                                                Clear all
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setIsFiltersCollapsed(false)}
                                            className="flex items-center gap-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                                        >
                                            Edit Filters
                                            <ChevronDown className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                {activeChips.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {activeChips.map(chip => (
                                            <span
                                                key={chip.id}
                                                className="inline-flex items-center gap-1 bg-white/10 border border-white/10 text-xs text-neutral-200 px-2.5 py-1 rounded-full"
                                            >
                                                {chip.label}
                                                <button
                                                    type="button"
                                                    onClick={chip.onRemove}
                                                    className="text-neutral-400 hover:text-white cursor-pointer"
                                                    aria-label={`Remove ${chip.label}`}
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {hasSearchedAdvanced && (
                                    <div className="max-w-5xl mx-auto flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => setIsFiltersCollapsed(true)}
                                            className="flex items-center gap-1 text-xs text-neutral-400 hover:text-white px-3 py-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                                        >
                                            Hide Filters
                                            <ChevronUp className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}
                                <AdvancedFilters
                                    filters={filters}
                                    onChange={setFilters}
                                    onReset={handleResetFilters}
                                    onApply={handleApplyFilters}
                                    activeMediaType={activeType === "person" ? "all" : activeType}
                                    metadata={metadata}
                                    isMetadataLoading={isMetadataLoading}
                                />
                            </div>
                        )}
                    </>
                )}

                {/* Results Section */}
                {showResultsSection && (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                        {error ? (
                            <div className="text-center py-12">
                                <div className="text-red-400 font-medium mb-1">Search Error</div>
                                <div className="text-sm text-neutral-400">{error}</div>
                            </div>
                        ) : (
                            <>
                                {!isLoading && (results.length > 0 || hasSearchedAdvanced) && (
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                                        <div className="text-xs sm:text-sm text-neutral-400">
                                            {results.length > 0 ? (
                                                <>
                                                    Showing <span className="text-white font-medium">{results.length}</span>
                                                    {totalResults > results.length && (
                                                        <>
                                                            {" "}of{" "}
                                                            <span className="text-white font-medium">
                                                                {totalResults.toLocaleString()}
                                                            </span>
                                                        </>
                                                    )}{" "}
                                                    {mode === "advanced" ? "matching titles" : "results"}
                                                </>
                                            ) : (
                                                "No matching titles"
                                            )}
                                        </div>
                                        {results.length > 0 && <SortControl value={sort} onChange={setSort} />}
                                    </div>
                                )}

                                <SearchResults
                                    results={results}
                                    isLoading={isLoading}
                                    showRank={mode === "advanced"}
                                    onResultClick={() => query.trim() && addRecentSearch(query)}
                                />

                                {!isLoading && hasMore && results.length > 0 && (
                                    <div className="flex justify-center mt-8">
                                        <button
                                            type="button"
                                            onClick={handleLoadMore}
                                            disabled={isLoadingMore}
                                            className="px-6 py-2.5 rounded-full bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-sm font-medium text-white transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                                        >
                                            {isLoadingMore ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                    Loading more...
                                                </>
                                            ) : (
                                                "Load More Results"
                                            )}
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export default function SearchPage() {
    return (
        <React.Suspense fallback={<div className="min-h-screen bg-black" />}>
            <SearchPageContent />
        </React.Suspense>
    )
}
