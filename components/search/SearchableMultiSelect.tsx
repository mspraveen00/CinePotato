import { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, Check, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { FilterOption } from '@/types/search';

interface SearchableMultiSelectProps {
    options?: FilterOption[];
    selected: string[];
    selectedOptions?: FilterOption[];
    onChange: (selected: string[], selectedOptions: FilterOption[]) => void;
    onSearch?: (query: string) => Promise<FilterOption[]>;
    placeholder?: string;
    searchPlaceholder?: string;
    label?: string;
    emptyText?: string;
    minSearchLength?: number;
    headerRight?: React.ReactNode;
}

export function SearchableMultiSelect({
    options = [],
    selected,
    selectedOptions,
    onChange,
    onSearch,
    placeholder = "Select...",
    searchPlaceholder = "Search...",
    label,
    emptyText = "No results found",
    minSearchLength = 2,
    headerRight,
}: SearchableMultiSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [remoteOptions, setRemoteOptions] = useState<FilterOption[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [labelCache, setLabelCache] = useState<Record<string, FilterOption>>({});
    const containerRef = useRef<HTMLDivElement>(null);
    const searchRequestIdRef = useRef(0);

    // Keep label cache updated from props
    useEffect(() => {
        const updates: Record<string, FilterOption> = {};
        let changed = false;
        for (const opt of options) {
            if (!labelCache[opt.value]) {
                updates[opt.value] = opt;
                changed = true;
            }
        }
        if (selectedOptions) {
            for (const opt of selectedOptions) {
                if (!labelCache[opt.value] || labelCache[opt.value].label !== opt.label) {
                    updates[opt.value] = opt;
                    changed = true;
                }
            }
        }
        if (changed) {
            setLabelCache(prev => ({ ...prev, ...updates }));
        }
    }, [options, selectedOptions, labelCache]);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Debounced async search
    useEffect(() => {
        if (!onSearch || !isOpen) return;

        const trimmed = query.trim();
        if (trimmed.length < minSearchLength) {
            setRemoteOptions([]);
            setIsSearching(false);
            return;
        }

        const requestId = ++searchRequestIdRef.current;
        setIsSearching(true);

        const timer = setTimeout(async () => {
            try {
                const results = await onSearch(trimmed);
                if (requestId === searchRequestIdRef.current) {
                    setRemoteOptions(results);
                    setLabelCache(prev => {
                        const next = { ...prev };
                        for (const r of results) {
                            next[r.value] = r;
                        }
                        return next;
                    });
                }
            } catch {
                if (requestId === searchRequestIdRef.current) {
                    setRemoteOptions([]);
                }
            } finally {
                if (requestId === searchRequestIdRef.current) {
                    setIsSearching(false);
                }
            }
        }, 280);

        return () => clearTimeout(timer);
    }, [query, onSearch, isOpen, minSearchLength]);

    const filteredOptions = useMemo(() => {
        if (onSearch) {
            return remoteOptions;
        }
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter(opt =>
            opt.label.toLowerCase().includes(q) ||
            opt.value.toLowerCase().includes(q) ||
            (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
        );
    }, [onSearch, remoteOptions, options, query]);

    const resolveOption = (value: string): FilterOption => {
        return (
            selectedOptions?.find(o => o.value === value) ||
            labelCache[value] ||
            options.find(o => o.value === value) ||
            remoteOptions.find(o => o.value === value) || { label: value, value }
        );
    };

    const emitChange = (nextValues: string[], extraOpt?: FilterOption) => {
        const nextOptions = nextValues.map(v => {
            if (extraOpt && extraOpt.value === v) return extraOpt;
            return resolveOption(v);
        });
        onChange(nextValues, nextOptions);
    };

    const handleSelect = (option: FilterOption) => {
        setLabelCache(prev => ({ ...prev, [option.value]: option }));
        if (selected.includes(option.value)) {
            emitChange(selected.filter(s => s !== option.value));
        } else {
            emitChange([...selected, option.value], option);
        }
    };

    const removeSelected = (e: React.MouseEvent, value: string) => {
        e.stopPropagation();
        emitChange(selected.filter(s => s !== value));
    };

    const showMinCharsHint = Boolean(onSearch && query.trim().length < minSearchLength);

    return (
        <div className="relative" ref={containerRef}>
            {(label || headerRight) && (
                <div className="flex items-center justify-between mb-2">
                    {label && <label className="text-sm font-medium text-neutral-300">{label}</label>}
                    {headerRight}
                </div>
            )}

            <div
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    "w-full bg-neutral-800 rounded-lg min-h-[42px] px-3 py-2 cursor-pointer border border-transparent transition-all flex items-center gap-2",
                    isOpen ? "ring-1 ring-white/20 border-white/10" : "hover:bg-neutral-700/80"
                )}
            >
                <div className="flex flex-wrap gap-1.5 items-center flex-1 min-w-0">
                    {selected.length === 0 && (
                        <span className="text-neutral-500 text-sm truncate">{placeholder}</span>
                    )}

                    {selected.map(value => {
                        const opt = resolveOption(value);
                        return (
                            <span
                                key={value}
                                className="bg-neutral-700 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1 max-w-full"
                            >
                                <span className="truncate">{opt.label}</span>
                                <button
                                    type="button"
                                    onClick={(e) => removeSelected(e, value)}
                                    className="text-neutral-400 hover:text-white cursor-pointer flex-shrink-0"
                                    aria-label={`Remove ${opt.label}`}
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        );
                    })}
                </div>
                <ChevronDown
                    className={cn(
                        "w-4 h-4 text-neutral-500 pointer-events-none flex-shrink-0 transition-transform",
                        isOpen && "rotate-180"
                    )}
                />
            </div>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.15 }}
                        className="absolute z-50 w-full mt-2 bg-neutral-900 border border-white/10 rounded-lg shadow-2xl overflow-hidden"
                    >
                        <div className="p-2 border-b border-white/5">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder={searchPlaceholder}
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    className="w-full bg-neutral-800 rounded-md py-1.5 pl-9 pr-8 text-sm text-white border-none focus:outline-none focus:ring-1 focus:ring-white/20"
                                />
                                {isSearching ? (
                                    <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400 animate-spin" />
                                ) : query ? (
                                    <button
                                        type="button"
                                        onClick={() => setQuery('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                                        aria-label="Clear search"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        <div className="max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent">
                            {showMinCharsHint ? (
                                <div className="px-4 py-4 text-xs text-neutral-500 text-center">
                                    Type at least {minSearchLength} characters to search...
                                </div>
                            ) : isSearching && filteredOptions.length === 0 ? (
                                <div className="px-4 py-4 text-xs text-neutral-500 text-center flex items-center justify-center gap-2">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Searching...
                                </div>
                            ) : filteredOptions.length > 0 ? (
                                filteredOptions.map(option => {
                                    const isSelected = selected.includes(option.value);
                                    return (
                                        <div
                                            key={option.value}
                                            onClick={() => handleSelect(option)}
                                            className="px-4 py-2 hover:bg-white/5 cursor-pointer flex items-center justify-between gap-2 group"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className={cn(
                                                        "text-sm truncate",
                                                        isSelected
                                                            ? "text-white font-medium"
                                                            : "text-neutral-300 group-hover:text-white"
                                                    )}
                                                >
                                                    {option.label}
                                                </span>
                                                {option.sublabel && (
                                                    <span className="text-[11px] text-neutral-500 truncate flex-shrink-0">
                                                        {option.sublabel}
                                                    </span>
                                                )}
                                            </div>
                                            {isSelected && (
                                                <Check className="w-4 h-4 text-purple-400 flex-shrink-0" />
                                            )}
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="px-4 py-4 text-sm text-neutral-500 text-center">
                                    {emptyText}
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
