"use client"

import * as React from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Check,
    Film,
    Globe,
    Search,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
    TheatricalCountryOption,
    TheatricalMovie,
    FALLBACK_THEATRICAL_COUNTRIES,
    DEFAULT_THEATRICAL_COUNTRY_CODE,
    THEATRICAL_COUNTRY_STORAGE_KEY,
    getLanguageLabel,
    getLanguagesForCountry,
} from "@/lib/constants/theaters"

interface InTheatersShelfProps {
    initialItems: TheatricalMovie[]
    countries?: TheatricalCountryOption[]
    initialRegion?: string
    layoutIdPrefix?: string
    className?: string
}

const COUNTRY_CHANGE_EVENT = "cinepotato:theatrical-country-changed"

function formatReleaseDate(dateStr: string): string {
    if (!dateStr) return ""
    const parsed = new Date(`${dateStr}T00:00:00`)
    if (Number.isNaN(parsed.getTime())) return ""
    return parsed.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
    })
}

function readStoredCountry(validCodes: Set<string>): string | null {
    if (typeof window === "undefined") return null
    try {
        const raw = window.localStorage.getItem(THEATRICAL_COUNTRY_STORAGE_KEY)
        if (raw && validCodes.has(raw.toUpperCase())) {
            return raw.toUpperCase()
        }
    } catch {
        // Ignore storage errors
    }
    return null
}

function writeStoredCountry(code: string): void {
    if (typeof window === "undefined") return
    try {
        window.localStorage.setItem(THEATRICAL_COUNTRY_STORAGE_KEY, code)
        window.dispatchEvent(new CustomEvent(COUNTRY_CHANGE_EVENT, { detail: code }))
    } catch {
        // Ignore storage errors
    }
}

export function InTheatersShelf({
    initialItems,
    countries = FALLBACK_THEATRICAL_COUNTRIES,
    initialRegion = DEFAULT_THEATRICAL_COUNTRY_CODE,
    layoutIdPrefix = "theatrical",
    className,
}: InTheatersShelfProps) {
    const countryList = countries.length > 0 ? countries : FALLBACK_THEATRICAL_COUNTRIES
    const [countryCode, setCountryCode] = React.useState<string>(initialRegion)
    const [activeLang, setActiveLang] = React.useState<string>("all")
    const [items, setItems] = React.useState<TheatricalMovie[]>(initialItems)
    const [isLoading, setIsLoading] = React.useState(false)
    const [error, setError] = React.useState<string | null>(null)
    const [isCountryOpen, setIsCountryOpen] = React.useState(false)
    const [countrySearch, setCountrySearch] = React.useState("")

    const scrollContainerRef = React.useRef<HTMLDivElement>(null)
    const dropdownRef = React.useRef<HTMLDivElement>(null)
    const searchInputRef = React.useRef<HTMLInputElement>(null)
    const cacheRef = React.useRef<Map<string, TheatricalMovie[]>>(
        new Map([[`${initialRegion}:all`, initialItems]])
    )

    const validCountryCodes = React.useMemo(
        () => new Set(countryList.map((c) => c.code)),
        [countryList]
    )

    const country = React.useMemo(
        () =>
            countryList.find((c) => c.code === countryCode) ||
            countryList.find((c) => c.code === DEFAULT_THEATRICAL_COUNTRY_CODE) ||
            countryList[0],
        [countryCode, countryList]
    )

    const filteredCountries = React.useMemo(() => {
        const q = countrySearch.trim().toLowerCase()
        if (!q) return countryList
        return countryList.filter(
            (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
        )
    }, [countryList, countrySearch])
    const languageTabs = React.useMemo(
        () => getLanguagesForCountry(country.code),
        [country.code]
    )

    const fetchReleases = React.useCallback(async (region: string, lang: string) => {
        const cacheKey = `${region}:${lang}`
        const cached = cacheRef.current.get(cacheKey)
        if (cached) {
            setItems(cached)
            setError(null)
            if (scrollContainerRef.current) {
                scrollContainerRef.current.scrollTo({ left: 0, behavior: "smooth" })
            }
            return
        }

        setIsLoading(true)
        setError(null)
        try {
            const params = new URLSearchParams({ region, lang })
            const res = await fetch(`/api/theaters?${params.toString()}`)
            if (!res.ok) throw new Error("Failed to load recent theatrical releases")
            const data: TheatricalMovie[] = await res.json()
            cacheRef.current.set(cacheKey, data)
            setItems(data)
            if (scrollContainerRef.current) {
                scrollContainerRef.current.scrollTo({ left: 0 })
            }
        } catch (err) {
            console.error("InTheatersShelf fetch error:", err)
            setError("Couldn't load recent theatrical releases right now.")
        } finally {
            setIsLoading(false)
        }
    }, [])

    // Hydrate saved country on mount and keep tabs in sync
    React.useEffect(() => {
        const stored = readStoredCountry(validCountryCodes)
        if (stored && stored !== initialRegion) {
            setCountryCode(stored)
            fetchReleases(stored, "all")
        }

        const handleExternalChange = (event: Event) => {
            const customEvent = event as CustomEvent<string>
            if (customEvent.detail && customEvent.detail !== countryCode) {
                setCountryCode(customEvent.detail)
                setActiveLang("all")
                fetchReleases(customEvent.detail, "all")
            }
        }

        window.addEventListener(COUNTRY_CHANGE_EVENT, handleExternalChange)
        return () => window.removeEventListener(COUNTRY_CHANGE_EVENT, handleExternalChange)
    }, [countryCode, fetchReleases, initialRegion, validCountryCodes])

    // Close country dropdown on outside click or Escape, and focus search when opened
    React.useEffect(() => {
        if (!isCountryOpen) {
            setCountrySearch("")
            return
        }
        const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 40)
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsCountryOpen(false)
            }
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsCountryOpen(false)
        }
        document.addEventListener("mousedown", handleClickOutside)
        window.addEventListener("keydown", handleKeyDown)
        return () => {
            window.clearTimeout(focusTimer)
            document.removeEventListener("mousedown", handleClickOutside)
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [isCountryOpen])

    const handleCountryChange = React.useCallback(
        (nextCode: string) => {
            setIsCountryOpen(false)
            if (nextCode === countryCode) return
            setCountryCode(nextCode)
            setActiveLang("all")
            writeStoredCountry(nextCode)
            fetchReleases(nextCode, "all")
        },
        [countryCode, fetchReleases]
    )

    const handleLangChange = React.useCallback(
        (lang: string) => {
            if (lang === activeLang) return
            setActiveLang(lang)
            fetchReleases(countryCode, lang)
        },
        [activeLang, countryCode, fetchReleases]
    )

    const scroll = (direction: "left" | "right") => {
        if (!scrollContainerRef.current) return
        scrollContainerRef.current.scrollBy({
            left: direction === "left" ? -650 : 650,
            behavior: "smooth",
        })
    }

    return (
        <section className={cn("flex flex-col gap-3 py-4", className)}>
            {/* Header Row */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-4 md:px-8">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="flex items-center gap-2 text-xl md:text-2xl font-bold text-white tracking-tight">
                        <Film className="text-amber-400" size={22} />
                        <span>Recent Theatrical Releases</span>
                    </h2>

                    {/* Country Selector Dropdown */}
                    <div ref={dropdownRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setIsCountryOpen((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900/90 hover:bg-neutral-800 px-3 py-1.5 text-xs md:text-sm font-medium text-neutral-200 border border-white/10 hover:border-white/25 transition-all cursor-pointer"
                            aria-haspopup="listbox"
                            aria-expanded={isCountryOpen}
                            aria-label="Select country"
                        >
                            <Globe size={14} className="text-amber-400 shrink-0" />
                            <span>{country.name}</span>
                            <ChevronDown
                                size={14}
                                className={cn(
                                    "text-neutral-400 transition-transform duration-150",
                                    isCountryOpen && "rotate-180"
                                )}
                            />
                        </button>

                        <AnimatePresence>
                            {isCountryOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                                    transition={{ duration: 0.14 }}
                                    role="listbox"
                                    className="absolute left-0 mt-2 w-64 rounded-xl bg-neutral-950 border border-white/10 shadow-2xl overflow-hidden z-40"
                                >
                                    <div className="p-2 border-b border-white/10">
                                        <div className="relative">
                                            <Search
                                                size={14}
                                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
                                            />
                                            <input
                                                ref={searchInputRef}
                                                type="text"
                                                value={countrySearch}
                                                onChange={(e) => setCountrySearch(e.target.value)}
                                                placeholder="Search country..."
                                                className="w-full rounded-lg bg-neutral-900 border border-white/10 focus:border-white/25 focus:outline-none pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500"
                                            />
                                        </div>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto p-1.5">
                                        {filteredCountries.length > 0 ? (
                                            filteredCountries.map((option) => {
                                                const selected = option.code === country.code
                                                return (
                                                    <button
                                                        type="button"
                                                        key={option.code}
                                                        role="option"
                                                        aria-selected={selected}
                                                        onClick={() => handleCountryChange(option.code)}
                                                        className={cn(
                                                            "w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs md:text-sm transition-colors cursor-pointer",
                                                            selected
                                                                ? "bg-white/10 text-white font-semibold"
                                                                : "text-neutral-300 hover:bg-white/5 hover:text-white"
                                                        )}
                                                    >
                                                        <span className="truncate">{option.name}</span>
                                                        <span className="flex items-center gap-1.5 shrink-0">
                                                            <span className="text-[10px] font-medium text-neutral-500 uppercase">
                                                                {option.code}
                                                            </span>
                                                            {selected && (
                                                                <Check size={14} className="text-amber-400" />
                                                            )}
                                                        </span>
                                                    </button>
                                                )
                                            })
                                        ) : (
                                            <div className="px-3 py-4 text-center text-xs text-neutral-500">
                                                No countries match &ldquo;{countrySearch}&rdquo;
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Language Filter Pills */}
                {languageTabs.length > 0 && (
                    <div className="relative inline-flex items-center rounded-full bg-neutral-900/90 p-1 border border-white/10 backdrop-blur-md overflow-x-auto max-w-full scrollbar-hide self-start lg:self-auto">
                        {languageTabs.map((lang) => {
                            const isActive = activeLang === lang.code
                            return (
                                <button
                                    type="button"
                                    key={lang.code}
                                    onClick={() => handleLangChange(lang.code)}
                                    className={cn(
                                        "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors duration-200 cursor-pointer",
                                        isActive
                                            ? "text-black"
                                            : "text-neutral-400 hover:text-white hover:bg-white/5"
                                    )}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId={`${layoutIdPrefix}-lang-pill`}
                                            className="absolute inset-0 z-[-1] rounded-full bg-white shadow-sm"
                                            transition={{ type: "spring", stiffness: 500, damping: 35 }}
                                        />
                                    )}
                                    {lang.label}
                                </button>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Horizontal Carousel */}
            <div className="relative group/carousel">
                <button
                    type="button"
                    onClick={() => scroll("left")}
                    className="absolute left-2 top-[42%] -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                    aria-label="Scroll left"
                >
                    <ChevronLeft size={22} />
                </button>

                <button
                    type="button"
                    onClick={() => scroll("right")}
                    className="absolute right-2 top-[42%] -translate-y-1/2 z-20 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white backdrop-blur-md border border-neutral-700/60 transition-all opacity-0 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer shadow-xl"
                    aria-label="Scroll right"
                >
                    <ChevronRight size={22} />
                </button>

                <div
                    ref={scrollContainerRef}
                    className="flex gap-4 overflow-x-auto pt-2 pb-4 snap-x snap-mandatory scroll-pl-4 md:scroll-pl-8"
                >
                    {isLoading ? (
                        Array.from({ length: 8 }).map((_, i) => (
                            <div
                                key={i}
                                className={cn(
                                    "w-[140px] md:w-[160px] flex-shrink-0 flex flex-col gap-2 animate-pulse",
                                    i === 0 && "ml-4 md:ml-8"
                                )}
                            >
                                <div className="aspect-[2/3] w-full rounded-lg bg-neutral-800/60 border border-neutral-800" />
                                <div className="h-4 w-3/4 rounded bg-neutral-800" />
                                <div className="h-3 w-1/2 rounded bg-neutral-800/50" />
                            </div>
                        ))
                    ) : error ? (
                        <div className="py-10 px-4 md:px-8 text-sm text-neutral-400">
                            {error}
                        </div>
                    ) : items.length > 0 ? (
                        items.map((movie, index) => {
                            const formattedDate = formatReleaseDate(movie.releaseDate)
                            return (
                                <Link
                                    key={movie.id}
                                    href={`/movie/${movie.id}`}
                                    className={cn(
                                        "snap-start group flex flex-col gap-2 w-[140px] md:w-[160px] flex-shrink-0 cursor-pointer",
                                        index === 0 && "ml-4 md:ml-8",
                                        index === items.length - 1 && "mr-4 md:mr-8"
                                    )}
                                >
                                    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 border border-neutral-800 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:shadow-md">
                                        {movie.posterUrl ? (
                                            <img
                                                src={movie.posterUrl}
                                                alt={movie.title}
                                                className="w-full h-full object-cover"
                                                loading="lazy"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center bg-neutral-800 text-neutral-600 font-bold text-4xl">
                                                {movie.title.charAt(0)}
                                            </div>
                                        )}

                                        <span className="absolute top-2 left-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-black/75 text-white/90 backdrop-blur-sm border border-white/15">
                                            {movie.originalLanguage.toUpperCase()}
                                        </span>
                                    </div>

                                    <div className="flex flex-col gap-0.5">
                                        <h3 className="line-clamp-1 text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">
                                            {movie.title}
                                        </h3>
                                        <div className="flex items-center gap-2 text-xs text-neutral-400">
                                            <span>{formattedDate || movie.year || "N/A"}</span>
                                            {movie.rating > 0 && (
                                                <>
                                                    <span>•</span>
                                                    <span className="text-yellow-500">
                                                        ★ {movie.rating}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </Link>
                            )
                        })
                    ) : (
                        <div className="py-10 px-4 md:px-8 text-sm text-neutral-400">
                            No recent theatrical{" "}
                            {activeLang === "all" ? "" : `${getLanguageLabel(activeLang)} `}
                            releases found in {country.name}.
                        </div>
                    )}
                </div>
            </div>
        </section>
    )
}
