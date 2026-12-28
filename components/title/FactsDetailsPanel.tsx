import React from 'react';
import {
    Trophy,
    Globe,
    Calendar,
    DollarSign,
    TrendingUp,
    Tv,
    Languages,
    MapPin,
    Building2,
    Radio,
    ExternalLink,
    SlidersHorizontal,
    ShieldAlert,
} from 'lucide-react';
import { TitleDetail } from '@/types/title';
import { IMDbIcon, TMDBLogo, RottenTomatoesIcon, MetacriticIcon } from '@/components/user/RatingIcons';

interface FactsDetailsPanelProps {
    titleDetail: TitleDetail;
}

function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
    }).format(amount);
}

function formatCompactCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        notation: 'compact',
        maximumFractionDigits: 1,
    }).format(amount);
}

function formatDate(dateStr?: string | null): string | null {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(date);
}

function getCountdownLabel(dateStr?: string | null): string | null {
    if (!dateStr) return null;
    const target = new Date(dateStr);
    if (Number.isNaN(target.getTime())) return null;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    const diffDays = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Airs today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays > 1 && diffDays <= 60) return `In ${diffDays} days`;
    return null;
}

function getStatusColor(status?: string): string {
    if (!status) return 'bg-neutral-400';
    const normalized = status.toLowerCase();
    if (normalized === 'released' || normalized === 'returning series') return 'bg-emerald-400';
    if (normalized === 'canceled' || normalized === 'cancelled') return 'bg-rose-400';
    if (normalized.includes('production') || normalized === 'planned' || normalized === 'rumored') {
        return 'bg-amber-400';
    }
    return 'bg-neutral-400';
}

const FORMAT_KEYWORD_MAP: Array<{ match: RegExp; label: string }> = [
    { match: /\bimax\b/i, label: 'IMAX' },
    { match: /\b3d\b/i, label: '3D' },
    { match: /\b70\s?mm\b/i, label: '70mm' },
    { match: /\b65\s?mm\b/i, label: '65mm' },
    { match: /\b35\s?mm\b/i, label: '35mm' },
    { match: /\bblack and white\b/i, label: 'Black & White' },
    { match: /\bdolby\b/i, label: 'Dolby' },
    { match: /\banamorphic\b/i, label: 'Anamorphic' },
];

function extractFormatBadges(keywords?: { id: number; name: string }[]): string[] {
    if (!keywords || keywords.length === 0) return [];
    const found = new Set<string>();
    for (const kw of keywords) {
        for (const rule of FORMAT_KEYWORD_MAP) {
            if (rule.match.test(kw.name)) {
                found.add(rule.label);
            }
        }
    }
    return Array.from(found);
}

function getRottenTomatoesUrl(titleStr: string, type?: TitleDetail['mediaType']): string {
    const cleanTitle = titleStr.replace(/\(\d{4}\)$/, '').trim();
    const slug = cleanTitle
        .toLowerCase()
        .replace(/['.:&]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const pathPrefix = type === 'tv' || type === 'episode' ? 'tv' : 'm';
    return `https://www.rottentomatoes.com/${pathPrefix}/${slug}`;
}

function getMetacriticUrl(titleStr: string, type?: TitleDetail['mediaType']): string {
    const cleanTitle = titleStr.replace(/\(\d{4}\)$/, '').trim();
    const slug = cleanTitle
        .toLowerCase()
        .replace(/['.:&]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const pathPrefix = type === 'tv' || type === 'episode' ? 'tv' : 'movie';
    return `https://www.metacritic.com/${pathPrefix}/${slug}/`;
}

export default function FactsDetailsPanel({ titleDetail }: FactsDetailsPanelProps) {
    const {
        id,
        title,
        status,
        originalTitle,
        releaseDate,
        digitalReleaseDate,
        budget,
        revenue,
        spokenLanguages,
        productionCountries,
        productionCompanies,
        networks,
        showType,
        numberOfSeasons,
        numberOfEpisodes,
        nextEpisodeToAir,
        awards,
        awardsList,
        keywords,
        omdbRatings,
        externalLinks,
        imdbId,
        mediaType,
    } = titleDetail;

    const resolvedImdbId = externalLinks?.imdbId || imdbId;
    const formatBadges = extractFormatBadges(keywords);
    const hasTechnicalSection = Boolean(formatBadges.length > 0 || resolvedImdbId);

    const formattedReleaseDate = formatDate(releaseDate);
    const formattedDigitalDate = formatDate(digitalReleaseDate);
    const hasBoxOffice = Boolean((budget && budget > 0) || (revenue && revenue > 0));

    const isTV = mediaType === 'tv';
    const isMovie = mediaType === 'movie';
    const rtUrl = omdbRatings?.rottenTomatoesUrl || getRottenTomatoesUrl(title, mediaType);
    const metacriticUrl = getMetacriticUrl(title, mediaType);
    const justWatchUrl = `https://www.justwatch.com/us/search?q=${encodeURIComponent(title)}`;
    const traktUrl = `https://trakt.tv/search/tmdb/${id}?id_type=${isTV ? 'show' : 'movie'}`;

    const links = [
        externalLinks?.homepage && {
            label: 'Official Site',
            href: externalLinks.homepage,
            icon: <Globe size={16} className="text-neutral-200" />,
        },
        externalLinks?.imdbId && {
            label: 'IMDb',
            href: `https://www.imdb.com/title/${externalLinks.imdbId}`,
            icon: <IMDbIcon className="w-7 h-4" />,
        },
        externalLinks?.tmdbUrl && {
            label: 'TMDB',
            href: externalLinks.tmdbUrl,
            icon: <TMDBLogo className="w-5 h-5" />,
        },
        externalLinks?.wikipediaUrl && {
            label: 'Wikipedia',
            href: externalLinks.wikipediaUrl,
            icon: <img src="/icons/wikipedia.svg" alt="Wikipedia" className="w-4 h-4 object-contain" />,
        },
        isMovie && {
            label: 'Letterboxd',
            href: `https://letterboxd.com/tmdb/${id}`,
            icon: <img src="/icons/letterboxd.png" alt="Letterboxd" className="w-5 h-5 object-contain" />,
        },
        {
            label: 'Trakt',
            href: traktUrl,
            icon: <img src="/icons/trakt.svg" alt="Trakt" className="w-4 h-4 object-contain" />,
        },
        {
            label: 'Rotten Tomatoes',
            href: rtUrl,
            icon: <RottenTomatoesIcon className="w-4 h-4" />,
        },
        {
            label: 'Metacritic',
            href: metacriticUrl,
            icon: <MetacriticIcon className="w-4 h-4" />,
        },
        {
            label: 'JustWatch',
            href: justWatchUrl,
            icon: <img src="/icons/justwatch.ico" alt="JustWatch" className="w-4 h-4 object-contain rounded-sm" />,
        },
        externalLinks?.instagramId && {
            label: 'Instagram',
            href: `https://www.instagram.com/${externalLinks.instagramId}`,
            icon: <img src="/icons/instagram.svg" alt="Instagram" className="w-4 h-4 object-contain" />,
        },
        externalLinks?.twitterId && {
            label: 'X / Twitter',
            href: `https://x.com/${externalLinks.twitterId}`,
            icon: (
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current text-neutral-200" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
            ),
        },
        externalLinks?.facebookId && {
            label: 'Facebook',
            href: `https://www.facebook.com/${externalLinks.facebookId}`,
            icon: <img src="/icons/facebook.svg" alt="Facebook" className="w-4 h-4 object-contain" />,
        },
        externalLinks?.wikidataId && {
            label: 'Wikidata',
            href: `https://www.wikidata.org/wiki/${externalLinks.wikidataId}`,
            icon: <img src="/icons/wikidata.svg" alt="Wikidata" className="w-5 h-4 object-contain" />,
        },
    ].filter(Boolean) as Array<{
        label: string;
        href: string;
        icon: React.ReactNode;
    }>;

    // Calculate Box Office ROI bar
    const roiMultiple = budget && revenue && budget > 0 ? revenue / budget : null;
    const netProfit = budget && revenue && budget > 0 ? revenue - budget : null;
    const revenueBarPercent =
        budget && revenue && budget > 0
            ? Math.min(100, Math.round((revenue / Math.max(revenue, budget * 2.5)) * 100))
            : 100;
    const budgetBarPercent =
        budget && revenue && budget > 0
            ? Math.min(100, Math.round((budget / Math.max(revenue, budget * 2.5)) * 100))
            : 0;

    const hasAnyContent =
        Boolean(status) ||
        Boolean(originalTitle) ||
        Boolean(formattedReleaseDate) ||
        Boolean(formattedDigitalDate) ||
        hasBoxOffice ||
        Boolean(awards) ||
        Boolean(awardsList?.length) ||
        hasTechnicalSection ||
        Boolean(nextEpisodeToAir) ||
        Boolean(spokenLanguages?.length) ||
        Boolean(productionCountries?.length) ||
        Boolean(networks?.length) ||
        Boolean(productionCompanies?.length) ||
        links.length > 0;

    if (!hasAnyContent) return null;

    const nextEpCountdown = nextEpisodeToAir ? getCountdownLabel(nextEpisodeToAir.airDate) : null;
    const nextEpDate = nextEpisodeToAir ? formatDate(nextEpisodeToAir.airDate) : null;

    return (
        <aside aria-label="Facts and Production Details" className="space-y-5">
            {/* External Links */}
            {links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {links.map((link) => (
                        <a
                            key={link.label}
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={link.label}
                            aria-label={link.label}
                            className="inline-flex items-center justify-center h-9 px-3 rounded-lg bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-600 transition-all hover:scale-105"
                        >
                            {link.icon}
                        </a>
                    ))}
                </div>
            )}

            {/* Awards Callout */}
            {(awards || (awardsList && awardsList.length > 0)) && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-amber-300 text-xs font-semibold uppercase tracking-wider">
                            <Trophy size={13} />
                            <span>Awards</span>
                        </div>
                        <div className="flex items-center gap-2.5 flex-shrink-0">
                            {externalLinks?.tmdbUrl && (
                                <a
                                    href={`${externalLinks.tmdbUrl}/awards`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="View awards on TMDB"
                                    aria-label="View awards on TMDB"
                                    className="inline-flex items-center opacity-85 hover:opacity-100 hover:scale-105 transition-all"
                                >
                                    <TMDBLogo className="w-5 h-5" />
                                </a>
                            )}
                            {resolvedImdbId && (
                                <a
                                    href={`https://www.imdb.com/title/${resolvedImdbId}/awards`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="View full awards on IMDb"
                                    aria-label="View full awards on IMDb"
                                    className="inline-flex items-center opacity-85 hover:opacity-100 hover:scale-105 transition-all"
                                >
                                    <IMDbIcon className="w-8 h-4" />
                                </a>
                            )}
                        </div>
                    </div>

                    {awards && (
                        <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">{awards}</p>
                    )}

                    {awardsList && awardsList.length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-amber-500/15">
                            {awardsList.slice(0, 5).map((item, idx) => (
                                <div key={`${item.status}-${item.name}-${idx}`} className="flex items-start gap-2 text-xs">
                                    <span
                                        className={`mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase flex-shrink-0 ${
                                            item.status === 'won'
                                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                                : 'bg-neutral-800/90 text-neutral-400 border border-neutral-700/60'
                                        }`}
                                    >
                                        {item.status === 'won' ? 'Won' : 'Nom'}
                                    </span>
                                    <span className="text-neutral-200 leading-snug">
                                        {item.name}
                                        {item.year && (
                                            <span className="text-neutral-500 ml-1">({item.year})</span>
                                        )}
                                    </span>
                                </div>
                            ))}

                            {awardsList.length > 5 && (
                                <details className="group pt-1">
                                    <summary className="text-[11px] font-medium text-amber-300/80 hover:text-amber-200 cursor-pointer select-none list-none">
                                        <span className="group-open:hidden">
                                            Show {awardsList.length - 5} more awards...
                                        </span>
                                        <span className="hidden group-open:inline">Show fewer</span>
                                    </summary>
                                    <div className="space-y-1.5 mt-2">
                                        {awardsList.slice(5).map((item, idx) => (
                                            <div key={`${item.status}-${item.name}-more-${idx}`} className="flex items-start gap-2 text-xs">
                                                <span
                                                    className={`mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase flex-shrink-0 ${
                                                        item.status === 'won'
                                                            ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                                            : 'bg-neutral-800/90 text-neutral-400 border border-neutral-700/60'
                                                    }`}
                                                >
                                                    {item.status === 'won' ? 'Won' : 'Nom'}
                                                </span>
                                                <span className="text-neutral-200 leading-snug">
                                                    {item.name}
                                                    {item.year && (
                                                        <span className="text-neutral-500 ml-1">({item.year})</span>
                                                    )}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </details>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* TV Next Episode Callout */}
            {nextEpisodeToAir && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
                            <Radio size={13} />
                            <span>Next Episode</span>
                        </span>
                        {nextEpCountdown && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                                {nextEpCountdown}
                            </span>
                        )}
                    </div>
                    <p className="text-sm font-medium text-white line-clamp-2">
                        S{String(nextEpisodeToAir.seasonNumber).padStart(2, '0')}E
                        {String(nextEpisodeToAir.episodeNumber).padStart(2, '0')} · {nextEpisodeToAir.name}
                    </p>
                    {nextEpDate && <p className="text-xs text-neutral-400 mt-1">{nextEpDate}</p>}
                </div>
            )}

            {/* Box Office (Movies) */}
            {hasBoxOffice && (
                <div className="rounded-xl bg-neutral-900/70 border border-neutral-800/90 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                            <DollarSign size={13} className="text-emerald-400" />
                            <span>Box Office</span>
                        </span>
                        {roiMultiple !== null && (
                            <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                    roiMultiple >= 2
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                                        : roiMultiple >= 1
                                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                                }`}
                            >
                                <TrendingUp size={10} />
                                {roiMultiple.toFixed(1)}× budget
                            </span>
                        )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5">
                        {budget && budget > 0 && (
                            <div>
                                <p className="text-[11px] text-neutral-500">Budget</p>
                                <p className="text-sm font-semibold text-neutral-200 tabular-nums">
                                    {formatCurrency(budget)}
                                </p>
                            </div>
                        )}
                        {revenue && revenue > 0 && (
                            <div>
                                <p className="text-[11px] text-neutral-500">Worldwide Revenue</p>
                                <p className="text-sm font-semibold text-white tabular-nums">
                                    {formatCurrency(revenue)}
                                </p>
                            </div>
                        )}
                    </div>

                    {budget && revenue && budget > 0 && revenue > 0 && (
                        <div className="space-y-1.5 pt-1">
                            <div className="h-1.5 w-full rounded-full bg-neutral-800 overflow-hidden flex gap-0.5">
                                <div
                                    className="h-full bg-neutral-500 rounded-l-full"
                                    style={{ width: `${budgetBarPercent}%` }}
                                    title={`Budget: ${formatCurrency(budget)}`}
                                />
                                <div
                                    className={`h-full rounded-r-full ${
                                        revenue >= budget ? 'bg-emerald-400' : 'bg-rose-400'
                                    }`}
                                    style={{ width: `${Math.max(revenueBarPercent - budgetBarPercent, 4)}%` }}
                                    title={`Revenue: ${formatCurrency(revenue)}`}
                                />
                            </div>
                            {netProfit !== null && (
                                <p className="text-[11px] text-neutral-400 tabular-nums">
                                    {netProfit >= 0 ? 'Gross margin: +' : 'Difference: '}
                                    {formatCompactCurrency(netProfit)}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Core Facts */}
            <div className="rounded-xl bg-neutral-900/50 border border-neutral-800/80 p-4 space-y-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    Facts &amp; Details
                </h3>

                <dl className="space-y-3 text-sm">
                    {status && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5">Status</dt>
                            <dd className="inline-flex items-center gap-2 font-medium text-neutral-200">
                                <span className={`w-2 h-2 rounded-full ${getStatusColor(status)}`} />
                                <span>{status}</span>
                            </dd>
                        </div>
                    )}

                    {showType && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5">Format</dt>
                            <dd className="font-medium text-neutral-200">{showType}</dd>
                        </div>
                    )}

                    {originalTitle && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5">Original Title</dt>
                            <dd className="font-medium text-neutral-200 break-words">{originalTitle}</dd>
                        </div>
                    )}

                    {formattedReleaseDate && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5 inline-flex items-center gap-1">
                                <Calendar size={11} />
                                <span>{mediaType === 'tv' ? 'First Aired' : 'Release Date'}</span>
                            </dt>
                            <dd className="font-medium text-neutral-200">{formattedReleaseDate}</dd>
                        </div>
                    )}

                    {formattedDigitalDate && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5">Digital Release</dt>
                            <dd className="font-medium text-neutral-200">{formattedDigitalDate}</dd>
                        </div>
                    )}

                    {mediaType === 'tv' && (numberOfSeasons || numberOfEpisodes) && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5 inline-flex items-center gap-1">
                                <Tv size={11} />
                                <span>Series Run</span>
                            </dt>
                            <dd className="font-medium text-neutral-200">
                                {[
                                    numberOfSeasons ? `${numberOfSeasons} ${numberOfSeasons === 1 ? 'Season' : 'Seasons'}` : null,
                                    numberOfEpisodes ? `${numberOfEpisodes} Episodes` : null,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </dd>
                        </div>
                    )}

                    {spokenLanguages && spokenLanguages.length > 0 && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5 inline-flex items-center gap-1">
                                <Languages size={11} />
                                <span>Spoken Languages</span>
                            </dt>
                            <dd className="font-medium text-neutral-200">{spokenLanguages.join(', ')}</dd>
                        </div>
                    )}

                    {productionCountries && productionCountries.length > 0 && (
                        <div>
                            <dt className="text-[11px] text-neutral-500 mb-0.5 inline-flex items-center gap-1">
                                <MapPin size={11} />
                                <span>Origin</span>
                            </dt>
                            <dd className="font-medium text-neutral-200">{productionCountries.join(', ')}</dd>
                        </div>
                    )}
                </dl>
            </div>

            {/* Networks (TV) */}
            {networks && networks.length > 0 && (
                <div className="rounded-xl bg-neutral-900/50 border border-neutral-800/80 p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                        Original Networks
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {networks.map((network) =>
                            network.logoPath ? (
                                <div
                                    key={network.id}
                                    title={network.name}
                                    className="bg-white/95 rounded-lg px-2.5 py-1.5 flex items-center justify-center shadow-sm"
                                >
                                    <img
                                        src={network.logoPath}
                                        alt={network.name}
                                        className="h-4 max-w-[84px] object-contain"
                                        loading="lazy"
                                    />
                                </div>
                            ) : (
                                <span
                                    key={network.id}
                                    className="px-2.5 py-1 rounded-lg bg-neutral-800/80 border border-neutral-700/60 text-xs text-neutral-200"
                                >
                                    {network.name}
                                </span>
                            )
                        )}
                    </div>
                </div>
            )}

            {/* Production Companies */}
            {productionCompanies && productionCompanies.length > 0 && (
                <div className="rounded-xl bg-neutral-900/50 border border-neutral-800/80 p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 inline-flex items-center gap-1.5">
                        <Building2 size={12} />
                        <span>Production</span>
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {productionCompanies.slice(0, 6).map((company) =>
                            company.logoPath ? (
                                <div
                                    key={company.id}
                                    title={company.name}
                                    className="bg-white/95 rounded-lg px-2.5 py-1.5 flex items-center justify-center shadow-sm"
                                >
                                    <img
                                        src={company.logoPath}
                                        alt={company.name}
                                        className="h-4 max-w-[84px] object-contain"
                                        loading="lazy"
                                    />
                                </div>
                            ) : (
                                <span
                                    key={company.id}
                                    className="px-2.5 py-1 rounded-lg bg-neutral-800/80 border border-neutral-700/60 text-xs text-neutral-300"
                                >
                                    {company.name}
                                </span>
                            )
                        )}
                    </div>
                </div>
            )}

            {/* Parental Guide */}
            {resolvedImdbId && (
                <div className="rounded-xl bg-neutral-900/50 border border-neutral-800/80 p-4">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 inline-flex items-center gap-1.5">
                            <ShieldAlert size={12} />
                            <span>Parental Guide</span>
                        </h3>
                        <a
                            href={`https://www.imdb.com/title/${resolvedImdbId}/parentalguide`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View content advisory & parental guide on IMDb"
                            aria-label="View parental guide on IMDb"
                            className="inline-flex items-center gap-1 opacity-80 hover:opacity-100 transition-opacity flex-shrink-0"
                        >
                            <IMDbIcon className="w-7 h-3.5" />
                            <ExternalLink size={10} className="text-neutral-400" />
                        </a>
                    </div>
                </div>
            )}

            {/* Technical Specs */}
            {hasTechnicalSection && (
                <div className="rounded-xl bg-neutral-900/50 border border-neutral-800/80 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 inline-flex items-center gap-1.5">
                            <SlidersHorizontal size={12} />
                            <span>Technical Specs</span>
                        </h3>
                        {resolvedImdbId && (
                            <a
                                href={`https://www.imdb.com/title/${resolvedImdbId}/technical`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="View cameras, sound mix & aspect ratio on IMDb"
                                aria-label="View technical specs on IMDb"
                                className="inline-flex items-center gap-1 opacity-80 hover:opacity-100 transition-opacity flex-shrink-0"
                            >
                                <IMDbIcon className="w-7 h-3.5" />
                                <ExternalLink size={10} className="text-neutral-400" />
                            </a>
                        )}
                    </div>

                    {formatBadges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {formatBadges.map((badge) => (
                                <span
                                    key={badge}
                                    className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[11px] font-semibold text-sky-300 tracking-wide"
                                >
                                    {badge}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </aside>
    );
}
