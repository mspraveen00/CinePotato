"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// --- Types ---

export type MediaType = 'movie' | 'tv' | 'episode' | 'game' | 'person';

export interface ListItem {
    id: number;
    title: string;
    poster_path: string;
    backdrop_path?: string;
    media_type: MediaType;
    release_year?: number;
    runtime_or_episodes?: string; // e.g., "2h 28m" or "8 eps"
    content_rating?: string; // e.g., "PG-13", "TV-MA"

    // Ratings
    rating_imdb?: number;
    rating_metacritic?: number;
    rating_rotten_tomatoes?: number; // %
    rating_popcornmeter?: number; // %
    rating_tmdb?: number;
    rating_user?: number; // 0-10 or undefined

    // Watched Status
    watched?: boolean;

    genres?: string[];
    added_at: number; // Timestamp for sorting
    custom_href?: string;
}

export interface UserListItemInput {
    id: number | string;
    title: string;
    poster_path?: string;
    backdrop_path?: string;
    media_type?: MediaType;
    release_year?: number;
    runtime_or_episodes?: string;
    content_rating?: string;
    rating_imdb?: number;
    rating_metacritic?: number;
    rating_rotten_tomatoes?: number;
    rating_popcornmeter?: number;
    rating_tmdb?: number;
    genres?: string[];
    custom_href?: string;
}

export type ViewMode = 'wide' | 'wide-3' | 'poster-2' | 'poster-3' | 'poster-4' | 'poster-5' | 'poster-6' | 'poster-7';

export interface FilterState {
    sort: 'popularity' | 'rating_imdb' | 'rating_user' | 'manual';
    sortDirection: 'asc' | 'desc';
    mediaTypes: MediaType[];
    userRating: number[]; // Integers 1-10
    genres: string[];
    keywords: string[];
    ratingStatus?: 'all' | 'rated' | 'unrated';
}

export interface UserList {
    id: string;
    name: string;
    type: 'system' | 'custom';
    items: ListItem[];
    description?: string;

    // Persisted per list
    viewMode: ViewMode;
    filters: FilterState;
}

export interface BulkImportResult {
    savedToCloud: boolean;
    error?: string;
    targetListId: string;
}

interface UserListsContextType {
    lists: UserList[];
    isSyncing: boolean;
    syncWithCloud: () => Promise<void>;
    createList: (name: string) => void;
    renameList: (id: string, newName: string) => void;
    deleteList: (id: string) => void;
    getList: (id: string) => UserList | undefined;

    // Item Actions
    moveItem: (itemId: number, fromListId: string, toListId: string) => void;
    copyItem: (item: ListItem, toListId: string) => void;
    removeItemFromList: (itemId: number | string, listId: string, mediaType?: MediaType) => void;
    updateListOrder: (listId: string, info: { activeId: number; overId: number }) => void; // For drag and drop

    // View & Filter Actions
    setListViewMode: (listId: string, mode: ViewMode) => void;
    setListFilters: (listId: string, filters: Partial<FilterState>) => void;

    // Watched Actions
    isWatched: (itemId: number | string, mediaType?: MediaType) => boolean;
    markAsWatched: (item: UserListItemInput) => void;
    unmarkAsWatched: (itemId: number | string, mediaType?: MediaType) => void;

    // Rating Actions
    getUserRating: (itemId: number | string, mediaType?: MediaType) => number | undefined;
    setUserRating: (item: UserListItemInput, rating: number) => void;
    removeUserRating: (itemId: number | string, mediaType?: MediaType) => void;

    // Bulk Import
    bulkImportItems: (
        targetListId: string,
        itemsToAdd: ListItem[],
        itemsToUpdate: ListItem[],
        options?: { newCustomListName?: string }
    ) => Promise<BulkImportResult>;
}

// --- Routing Helper ---

export function getItemHref(item: { id: number | string; media_type?: string; custom_href?: string }): string {
    if (item.custom_href) return item.custom_href;
    const type = (item.media_type || 'movie').toLowerCase();
    if (type === 'tv' || type === 'episode') return `/tv/${item.id}`;
    if (type === 'game' || type === 'games') return `/game/${item.id}`;
    if (type === 'person') return `/person/${item.id}`;
    return `/movie/${item.id}`;
}

// --- Data Sanitization ---

const isDummyItem = (item: ListItem): boolean => {
    if (!item) return true;
    // Dummy entries from previous testing
    if (typeof item.added_at === 'number' && item.added_at >= 1700000000000 && item.added_at <= 1700000000005) {
        return true;
    }
    if (item.poster_path === '/e9D2FlSJq1h4u5EwtZv6ZlP5l1K.jpg' || item.poster_path === '/gEU2QniL6E8ahDaNBADBzOLDOkJ.jpg') {
        return true;
    }
    return false;
};

const matchesListItem = (item: ListItem, id: number | string, mediaType?: MediaType): boolean => {
    const idMatches = item.id === (typeof id === 'string' ? parseInt(id, 10) : id) || String(item.id) === String(id);
    if (!idMatches) return false;
    if (!mediaType) return true;
    return item.media_type === mediaType;
};

const sanitizeLists = (rawLists: UserList[]): UserList[] => {
    return rawLists.map(list => ({
        ...list,
        items: (list.items || []).filter(item => !isDummyItem(item))
    }));
};

const DEFAULT_FILTERS: FilterState = {
    sort: 'manual', // Default for bucketlist, others might override logic in component
    sortDirection: 'desc',
    mediaTypes: [],
    userRating: [],
    genres: [],
    keywords: [],
    ratingStatus: 'all'
};

const INITIAL_LISTS: UserList[] = [
    {
        id: "watched",
        name: "Watched",
        type: "system",
        items: [],
        description: "Everything you've watched (rated and unrated)",
        viewMode: 'wide',
        filters: { ...DEFAULT_FILTERS, sort: 'manual', ratingStatus: 'all' }
    },
    {
        id: "ratings",
        name: "Ratings",
        type: "system",
        items: [],
        description: "Your rated movies and TV shows",
        viewMode: 'wide',
        filters: { ...DEFAULT_FILTERS, sort: 'rating_user' }
    },
    {
        id: "favourites",
        name: "Favourites",
        type: "system",
        items: [],
        description: "Your favourite content",
        viewMode: 'wide',
        filters: { ...DEFAULT_FILTERS }
    },
    {
        id: "bucketlist",
        name: "BucketList",
        type: "system",
        items: [],
        description: "Content you want to watch",
        viewMode: 'wide',
        filters: { ...DEFAULT_FILTERS, sort: 'manual' }
    }
];

const SYSTEM_LIST_ORDER = ['watched', 'ratings', 'favourites', 'bucketlist'];

const ensureSystemListsAndBackfill = (rawLists: UserList[]): UserList[] => {
    const cleaned = sanitizeLists(rawLists);
    const merged = [...cleaned];

    // Ensure all system lists exist
    for (const sysId of SYSTEM_LIST_ORDER) {
        if (!merged.some(l => l.id === sysId)) {
            const defaultSysList = INITIAL_LISTS.find(l => l.id === sysId);
            if (defaultSysList) {
                merged.push({ ...defaultSysList, items: [] });
            }
        }
    }

    // Backfill: ensure every rated item is also in `watched` and marked `watched: true`
    const ratingsList = merged.find(l => l.id === 'ratings');
    const watchedList = merged.find(l => l.id === 'watched');

    if (ratingsList && watchedList) {
        const watchedKeySet = new Set(watchedList.items.map(i => `${i.media_type}:${i.id}`));
        const missingFromWatched: ListItem[] = [];

        for (const rItem of ratingsList.items) {
            const key = `${rItem.media_type}:${rItem.id}`;
            if (!watchedKeySet.has(key)) {
                missingFromWatched.push({ ...rItem, watched: true });
                watchedKeySet.add(key);
            }
        }

        // Map of rated items for syncing rating_user & watched flag
        const ratedMap = new Map<string, ListItem>();
        for (const rItem of ratingsList.items) {
            ratedMap.set(`${rItem.media_type}:${rItem.id}`, rItem);
        }

        const updatedWatchedItems = [
            ...watchedList.items.map(wItem => {
                const rated = ratedMap.get(`${wItem.media_type}:${wItem.id}`);
                if (rated && rated.rating_user !== undefined) {
                    return { ...wItem, watched: true, rating_user: rated.rating_user };
                }
                return { ...wItem, watched: true };
            }),
            ...missingFromWatched
        ];

        const allWatchedKeys = new Set(updatedWatchedItems.map(i => `${i.media_type}:${i.id}`));

        for (let i = 0; i < merged.length; i++) {
            const list = merged[i];
            if (list.id === 'watched') {
                merged[i] = { ...list, items: updatedWatchedItems };
            } else if (list.id === 'ratings') {
                merged[i] = {
                    ...list,
                    items: list.items.map(item => ({ ...item, watched: true }))
                };
            } else {
                merged[i] = {
                    ...list,
                    items: list.items.map(item => {
                        const key = `${item.media_type}:${item.id}`;
                        if (allWatchedKeys.has(key) && !item.watched) {
                            return { ...item, watched: true };
                        }
                        return item;
                    })
                };
            }
        }
    }

    // Keep system lists in canonical order followed by custom lists
    const systemLists = SYSTEM_LIST_ORDER
        .map(id => merged.find(l => l.id === id))
        .filter((l): l is UserList => Boolean(l));
    const customLists = merged.filter(l => l.type !== 'system' && !SYSTEM_LIST_ORDER.includes(l.id));

    return [...systemLists, ...customLists];
};

const UserListsContext = createContext<UserListsContextType | undefined>(undefined);

export function UserListsProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const [lists, setLists] = useState<UserList[]>(INITIAL_LISTS);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const isInitialCloudFetchDone = useRef(false);

    const supabase = createClient();

    // 1. Load from localStorage initially
    useEffect(() => {
        const saved = localStorage.getItem('userLists');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setLists(ensureSystemListsAndBackfill(parsed));
            } catch (e) {
                console.error("Failed to load lists from localStorage", e);
            }
        }
        setIsLoaded(true);
    }, []);

    // 2. Fetch from Supabase when user logs in
    useEffect(() => {
        if (!user) {
            isInitialCloudFetchDone.current = false;
            return;
        }

        const fetchUserListsFromSupabase = async () => {
            setIsSyncing(true);
            try {
                const { data, error } = await supabase
                    .from('user_lists')
                    .select('*')
                    .eq('user_id', user.id);

                if (error) {
                    console.warn("Supabase user_lists table query:", error.message);
                } else if (data && data.length > 0) {
                    // Map database records into UserList shape
                    const cloudLists: UserList[] = data.map((row: any) => ({
                        id: row.id,
                        name: row.name,
                        type: row.type || 'custom',
                        description: row.description || '',
                        viewMode: row.view_mode || 'wide',
                        filters: row.filters || DEFAULT_FILTERS,
                        items: Array.isArray(row.items) ? (row.items as ListItem[]).filter(item => !isDummyItem(item)) : []
                    }));

                    setLists(ensureSystemListsAndBackfill(cloudLists));
                } else {
                    // First time login with no cloud lists yet: upload current local lists
                    await uploadListsToCloud(lists, user.id);
                }
            } catch (err) {
                console.error("Error fetching lists from Supabase:", err);
            } finally {
                setIsSyncing(false);
                isInitialCloudFetchDone.current = true;
            }
        };

        fetchUserListsFromSupabase();
    }, [user?.id]);

    // Helper: Upload lists to Supabase
    const uploadListsToCloud = async (listsToUpload: UserList[], userId: string): Promise<{ ok: boolean; error?: string }> => {
        try {
            const rows = listsToUpload.map(list => ({
                id: list.id,
                user_id: userId,
                name: list.name,
                type: list.type,
                description: list.description || '',
                view_mode: list.viewMode || 'wide',
                filters: list.filters || DEFAULT_FILTERS,
                items: list.items || [],
                updated_at: new Date().toISOString()
            }));

            const { error } = await supabase
                .from('user_lists')
                .upsert(rows, { onConflict: 'user_id,id' });

            if (error) {
                console.warn("Could not save to Supabase user_lists:", error.message);
                return { ok: false, error: error.message };
            }
            return { ok: true };
        } catch (err) {
            console.error("Cloud save failed:", err);
            return { ok: false, error: err instanceof Error ? err.message : 'Cloud save failed' };
        }
    };

    // 3. Save to localStorage & Cloud whenever lists change
    useEffect(() => {
        if (!isLoaded) return;

        localStorage.setItem('userLists', JSON.stringify(lists));

        if (user && isInitialCloudFetchDone.current) {
            const timeout = setTimeout(() => {
                uploadListsToCloud(lists, user.id);
            }, 800); // Debounce cloud sync
            return () => clearTimeout(timeout);
        }
    }, [lists, isLoaded, user?.id]);

    const syncWithCloud = async () => {
        if (!user) return;
        setIsSyncing(true);
        await uploadListsToCloud(lists, user.id);
        setIsSyncing(false);
    };

    const createList = (name: string) => {
        const newList: UserList = {
            id: `custom-${Date.now()}`,
            name,
            type: 'custom',
            items: [],
            description: "Custom user list",
            viewMode: 'wide',
            filters: { ...DEFAULT_FILTERS }
        };
        setLists(prev => [...prev, newList]);
    };

    const renameList = (id: string, newName: string) => {
        setLists(prev => prev.map(list => {
            if (list.id === id && list.type === 'custom') {
                return { ...list, name: newName };
            }
            return list;
        }));
    };

    const deleteList = (id: string) => {
        setLists(prev => prev.filter(list => {
            if (list.type === 'system') return false;
            return list.id !== id;
        }));
    };

    const getList = (id: string) => {
        return lists.find(l => l.id === id);
    };

    const setListViewMode = (listId: string, mode: ViewMode) => {
        setLists(prev => prev.map(list => {
            if (list.id === listId) {
                return { ...list, viewMode: mode };
            }
            return list;
        }));
    };

    const setListFilters = (listId: string, filters: Partial<FilterState>) => {
        setLists(prev => prev.map(list => {
            if (list.id === listId) {
                return { ...list, filters: { ...list.filters, ...filters } };
            }
            return list;
        }));
    };

    const moveItem = (itemId: number, fromListId: string, toListId: string) => {
        setLists(prev => {
            const sourceList = prev.find(l => l.id === fromListId);
            const targetList = prev.find(l => l.id === toListId);
            if (!sourceList || !targetList) return prev;

            const item = sourceList.items.find(i => i.id === itemId);
            if (!item) return prev;

            // Remove from source
            const newSourceItems = sourceList.items.filter(i => i.id !== itemId);

            // Add to target (check duplicates)
            const existsInTarget = targetList.items.some(i => i.id === itemId);
            const newTargetItems = existsInTarget ? targetList.items : [...targetList.items, item];

            return prev.map(list => {
                if (list.id === fromListId) return { ...list, items: newSourceItems };
                if (list.id === toListId) return { ...list, items: newTargetItems };
                return list;
            });
        });
    };

    const copyItem = (item: ListItem, toListId: string) => {
        setLists(prev => prev.map(list => {
            if (list.id === toListId) {
                const exists = list.items.some(i => i.id === item.id);
                if (exists) return list;
                return { ...list, items: [...list.items, item] };
            }
            return list;
        }));
    };

    const removeItemFromList = (itemId: number | string, listId: string, mediaType?: MediaType) => {
        setLists(prev => prev.map(list => {
            if (list.id !== listId) return list;
            return {
                ...list,
                items: list.items.filter(i => !matchesListItem(i, itemId, mediaType))
            };
        }));
    };

    const updateListOrder = (listId: string, info: { activeId: number; overId: number }) => {
        setLists(prev => prev.map(list => {
            if (list.id !== listId) return list;

            const oldIndex = list.items.findIndex(i => i.id === info.activeId);
            const newIndex = list.items.findIndex(i => i.id === info.overId);

            if (oldIndex === -1 || newIndex === -1) return list;

            const newItems = [...list.items];
            const [movedItem] = newItems.splice(oldIndex, 1);
            newItems.splice(newIndex, 0, movedItem);

            return { ...list, items: newItems };
        }));
    };

    const buildListItemFromInput = (itemData: UserListItemInput, overrides?: Partial<ListItem>): ListItem => {
        const numId = typeof itemData.id === 'string' ? parseInt(itemData.id, 10) : itemData.id;
        return {
            id: numId,
            title: itemData.title,
            poster_path: itemData.poster_path || '',
            backdrop_path: itemData.backdrop_path,
            media_type: itemData.media_type || 'movie',
            release_year: itemData.release_year,
            runtime_or_episodes: itemData.runtime_or_episodes,
            content_rating: itemData.content_rating,
            rating_imdb: itemData.rating_imdb,
            rating_metacritic: itemData.rating_metacritic,
            rating_rotten_tomatoes: itemData.rating_rotten_tomatoes,
            rating_popcornmeter: itemData.rating_popcornmeter,
            rating_tmdb: itemData.rating_tmdb,
            genres: itemData.genres,
            custom_href: itemData.custom_href,
            added_at: Date.now(),
            ...overrides
        };
    };

    const isWatched = (itemId: number | string, mediaType?: MediaType): boolean => {
        const watchedList = lists.find(l => l.id === 'watched');
        if (watchedList?.items.some(i => matchesListItem(i, itemId, mediaType))) {
            return true;
        }
        const ratingsList = lists.find(l => l.id === 'ratings');
        if (ratingsList?.items.some(i => matchesListItem(i, itemId, mediaType) && i.rating_user !== undefined)) {
            return true;
        }
        return false;
    };

    const markAsWatched = (itemData: UserListItemInput) => {
        const targetMediaType = itemData.media_type || 'movie';

        setLists(prev => {
            return prev.map(list => {
                if (list.id === 'watched') {
                    const existingIndex = list.items.findIndex(i => matchesListItem(i, itemData.id, targetMediaType));
                    if (existingIndex !== -1) {
                        const updatedItems = [...list.items];
                        updatedItems[existingIndex] = {
                            ...updatedItems[existingIndex],
                            watched: true,
                            poster_path: itemData.poster_path || updatedItems[existingIndex].poster_path,
                            backdrop_path: itemData.backdrop_path || updatedItems[existingIndex].backdrop_path,
                            custom_href: itemData.custom_href || updatedItems[existingIndex].custom_href,
                        };
                        return { ...list, items: updatedItems };
                    }
                    const newItem = buildListItemFromInput(itemData, { watched: true });
                    return { ...list, items: [newItem, ...list.items] };
                } else {
                    const hasItem = list.items.some(i => matchesListItem(i, itemData.id, targetMediaType));
                    if (!hasItem) return list;
                    return {
                        ...list,
                        items: list.items.map(i =>
                            matchesListItem(i, itemData.id, targetMediaType)
                                ? { ...i, watched: true }
                                : i
                        )
                    };
                }
            });
        });
    };

    const unmarkAsWatched = (itemId: number | string, mediaType?: MediaType) => {
        setLists(prev => {
            return prev.map(list => {
                if (list.id === 'watched' || list.id === 'ratings') {
                    return {
                        ...list,
                        items: list.items.filter(i => !matchesListItem(i, itemId, mediaType))
                    };
                } else {
                    return {
                        ...list,
                        items: list.items.map(i =>
                            matchesListItem(i, itemId, mediaType)
                                ? { ...i, watched: false, rating_user: undefined }
                                : i
                        )
                    };
                }
            });
        });
    };

    const getUserRating = (itemId: number | string, mediaType?: MediaType): number | undefined => {
        const ratingsList = lists.find(l => l.id === 'ratings');
        const ratedItem = ratingsList?.items.find(i => matchesListItem(i, itemId, mediaType));
        if (ratedItem && ratedItem.rating_user !== undefined) {
            return ratedItem.rating_user;
        }
        for (const list of lists) {
            const found = list.items.find(i => matchesListItem(i, itemId, mediaType));
            if (found && found.rating_user !== undefined) {
                return found.rating_user;
            }
        }
        return undefined;
    };

    const setUserRating = (itemData: UserListItemInput, rating: number) => {
        const cleanRating = Math.round(rating * 10) / 10;
        const targetMediaType = itemData.media_type || 'movie';

        setLists(prev => {
            return prev.map(list => {
                if (list.id === 'ratings' || list.id === 'watched') {
                    const existingIndex = list.items.findIndex(i => matchesListItem(i, itemData.id, targetMediaType));
                    if (existingIndex !== -1) {
                        const updatedItems = [...list.items];
                        updatedItems[existingIndex] = {
                            ...updatedItems[existingIndex],
                            rating_user: cleanRating,
                            watched: true,
                            poster_path: itemData.poster_path || updatedItems[existingIndex].poster_path,
                            backdrop_path: itemData.backdrop_path || updatedItems[existingIndex].backdrop_path,
                            custom_href: itemData.custom_href || updatedItems[existingIndex].custom_href,
                            added_at: list.id === 'ratings' ? Date.now() : updatedItems[existingIndex].added_at
                        };
                        return { ...list, items: updatedItems };
                    } else {
                        const newItem = buildListItemFromInput(itemData, { rating_user: cleanRating, watched: true });
                        return { ...list, items: [newItem, ...list.items] };
                    }
                } else {
                    // Never auto-remove from bucketlist (user may keep for rewatch)
                    const hasItem = list.items.some(i => matchesListItem(i, itemData.id, targetMediaType));
                    if (!hasItem) return list;
                    return {
                        ...list,
                        items: list.items.map(i =>
                            matchesListItem(i, itemData.id, targetMediaType)
                                ? { ...i, rating_user: cleanRating, watched: true }
                                : i
                        )
                    };
                }
            });
        });
    };

    const removeUserRating = (itemId: number | string, mediaType?: MediaType) => {
        setLists(prev => {
            return prev.map(list => {
                if (list.id === 'ratings') {
                    return {
                        ...list,
                        items: list.items.filter(i => !matchesListItem(i, itemId, mediaType))
                    };
                } else if (list.id === 'watched') {
                    // Keep item in Watched as unrated when rating is removed
                    return {
                        ...list,
                        items: list.items.map(i =>
                            matchesListItem(i, itemId, mediaType)
                                ? { ...i, rating_user: undefined, watched: true }
                                : i
                        )
                    };
                } else {
                    return {
                        ...list,
                        items: list.items.map(i =>
                            matchesListItem(i, itemId, mediaType)
                                ? { ...i, rating_user: undefined }
                                : i
                        )
                    };
                }
            });
        });
    };

    const bulkImportItems = async (
        targetListId: string,
        itemsToAdd: ListItem[],
        itemsToUpdate: ListItem[],
        options?: { newCustomListName?: string }
    ): Promise<BulkImportResult> => {
        let resolvedTargetId = targetListId;
        let nextLists: UserList[] = lists;

        const addMap = new Map<string, ListItem>();
        for (const item of itemsToAdd) {
            addMap.set(`${item.media_type}:${item.id}`, item);
        }

        const updateMap = new Map<string, ListItem>();
        for (const item of itemsToUpdate) {
            updateMap.set(`${item.media_type}:${item.id}`, item);
        }

        // Combined rating map to keep badges consistent across all lists when importing to ratings
        const ratingSyncMap = new Map<string, number>();
        if (targetListId === 'ratings') {
            for (const item of [...itemsToAdd, ...itemsToUpdate]) {
                if (item.rating_user !== undefined) {
                    ratingSyncMap.set(`${item.media_type}:${item.id}`, item.rating_user);
                }
            }
        }

        if (targetListId === '__new__' && options?.newCustomListName) {
            resolvedTargetId = `custom-${Date.now()}`;
            const newList: UserList = {
                id: resolvedTargetId,
                name: options.newCustomListName.trim() || 'IMDb Import',
                type: 'custom',
                items: Array.from(addMap.values()).sort((a, b) => (b.added_at || 0) - (a.added_at || 0)),
                description: 'Imported from IMDb',
                viewMode: 'wide',
                filters: { ...DEFAULT_FILTERS }
            };
            nextLists = [...lists, newList];
        } else {
            nextLists = lists.map(list => {
                if (list.id === resolvedTargetId) {
                    const existingKeys = new Set<string>();
                    const updatedExisting = list.items.map(existing => {
                        const key = `${existing.media_type}:${existing.id}`;
                        existingKeys.add(key);
                        const incoming = updateMap.get(key);
                        if (!incoming) return existing;
                        return {
                            ...existing,
                            ...incoming,
                            // Preserve existing poster/backdrop if incoming is empty
                            poster_path: incoming.poster_path || existing.poster_path,
                            backdrop_path: incoming.backdrop_path || existing.backdrop_path,
                            custom_href: incoming.custom_href || existing.custom_href,
                            rating_user: incoming.rating_user !== undefined ? incoming.rating_user : existing.rating_user,
                            added_at: incoming.added_at || existing.added_at,
                        };
                    });

                    const genuinelyNew = Array.from(addMap.entries())
                        .filter(([key]) => !existingKeys.has(key))
                        .map(([, item]) => item);

                    const merged = [...genuinelyNew, ...updatedExisting];
                    return { ...list, items: merged };
                }

                // When importing to Ratings, also mirror items into Watched
                if (targetListId === 'ratings' && list.id === 'watched') {
                    const watchedMap = new Map<string, ListItem>();
                    for (const existing of list.items) {
                        watchedMap.set(`${existing.media_type}:${existing.id}`, existing);
                    }
                    const newToWatched: ListItem[] = [];
                    for (const item of [...itemsToAdd, ...itemsToUpdate]) {
                        const key = `${item.media_type}:${item.id}`;
                        const existing = watchedMap.get(key);
                        if (existing) {
                            watchedMap.set(key, {
                                ...existing,
                                watched: true,
                                rating_user: item.rating_user !== undefined ? item.rating_user : existing.rating_user
                            });
                        } else {
                            newToWatched.push({ ...item, watched: true });
                        }
                    }
                    const updatedExisting = list.items.map(existing => {
                        const key = `${existing.media_type}:${existing.id}`;
                        return watchedMap.get(key) || existing;
                    });
                    return { ...list, items: [...newToWatched, ...updatedExisting] };
                }

                // Sync rating_user onto matching items in other lists when importing ratings
                if (ratingSyncMap.size > 0) {
                    let changed = false;
                    const syncedItems = list.items.map(existing => {
                        const key = `${existing.media_type}:${existing.id}`;
                        const newRating = ratingSyncMap.get(key);
                        if (newRating !== undefined && (existing.rating_user !== newRating || !existing.watched)) {
                            changed = true;
                            return { ...existing, rating_user: newRating, watched: true };
                        }
                        return existing;
                    });
                    if (changed) {
                        return { ...list, items: syncedItems };
                    }
                }

                return list;
            });
        }

        // Apply state update once and persist immediately to localStorage
        setLists(nextLists);
        try {
            localStorage.setItem('userLists', JSON.stringify(nextLists));
        } catch (e) {
            console.warn('Could not cache imported lists in localStorage:', e);
        }

        // Immediately upsert to Supabase when logged in so the user gets real confirmation
        if (user) {
            setIsSyncing(true);
            const result = await uploadListsToCloud(nextLists, user.id);
            setIsSyncing(false);
            return {
                savedToCloud: result.ok,
                error: result.error,
                targetListId: resolvedTargetId
            };
        }

        return {
            savedToCloud: false,
            targetListId: resolvedTargetId
        };
    };

    if (!isLoaded) {
        return null; // Or a loading spinner preventing hydration mismatch
    }

    return (
        <UserListsContext.Provider value={{
            lists,
            isSyncing,
            syncWithCloud,
            createList,
            renameList,
            deleteList,
            getList,
            setListViewMode,
            setListFilters,
            moveItem,
            copyItem,
            removeItemFromList,
            updateListOrder,
            isWatched,
            markAsWatched,
            unmarkAsWatched,
            getUserRating,
            setUserRating,
            removeUserRating,
            bulkImportItems
        }}>
            {children}
        </UserListsContext.Provider>
    );
}

export function useUserLists() {
    const context = useContext(UserListsContext);
    if (context === undefined) {
        throw new Error('useUserLists must be used within a UserListsProvider');
    }
    return context;
}
