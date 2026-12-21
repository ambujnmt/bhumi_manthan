import { useEffect, useRef, useState } from "react";

const sizePerPageList = [30, 60, 90].map((value) => ({ text: String(value), value }));

/**
 * Admin list loaded one page at a time from the API (page / per_page / search).
 *
 * fetchPage({ page, perPage, search }) -> { items, pagination: { last_page, total }, ...extra }
 * filterKey: change it (e.g. a tab) to load again from page 1
 * serverSearch false: search is only kept as state (the page filters its own rows)
 */
export default function useAdminPagedList(fetchPage, { filterKey = "", serverSearch = true, onError } = {}) {
    const [items, setItems] = useState([]);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    // One state, so a new search / filter and "page 1" go out as a single request
    const [query, setQuery] = useState({ pageIndex: 0, pageSize: 30, search: "", filterKey });
    const [reloadKey, setReloadKey] = useState(0);
    const silent = useRef(false);

    // Latest callbacks without reloading on every render
    const callbacks = useRef({});
    callbacks.current = { fetchPage, onError };

    if (query.filterKey !== filterKey) {
        setQuery({ ...query, filterKey, pageIndex: 0 });
    }

    // Search goes to the API shortly after typing stops
    useEffect(() => {
        const term = search.trim();
        if (!serverSearch || term === query.search) return;

        const timer = setTimeout(() => setQuery((prev) => ({ ...prev, search: term, pageIndex: 0 })), 400);

        return () => clearTimeout(timer);
    }, [search, query.search, serverSearch]);

    useEffect(() => {
        let ignore = false;
        const isSilent = silent.current;
        silent.current = false;

        const load = async () => {
            if (!isSilent) setLoading(true);

            try {
                const res = await callbacks.current.fetchPage({
                    page: query.pageIndex + 1,
                    perPage: query.pageSize,
                    search: query.search,
                });

                // A newer page / search was requested meanwhile
                if (ignore) return;

                const lastPage = res?.pagination?.last_page ?? 1;

                // Last row of the last page was removed -> go to the new last page
                if (query.pageIndex + 1 > lastPage) {
                    setQuery((prev) => ({ ...prev, pageIndex: lastPage - 1 }));
                    return;
                }

                setItems(Array.isArray(res?.items) ? res.items : []);
                setResult(res);
            } catch (error) {
                if (ignore) return;
                console.error("Failed to load list:", error);
                callbacks.current.onError?.(error);
                setItems([]);
                setResult(null);
            }

            setLoading(false);
        };

        load();

        return () => {
            ignore = true;
        };
    }, [query, reloadKey]);

    const { pageIndex, pageSize } = query;
    const total = result?.pagination?.total ?? items.length;
    const pageCount = result?.pagination?.last_page ?? (items.length ? 1 : 0);

    return {
        items,
        setItems,
        result,
        loading,
        total,
        search,
        setSearch,
        // Search of the rows on screen (search itself changes while typing)
        appliedSearch: query.search,
        // "Showing from–to of total"
        from: pageIndex * pageSize + 1,
        to: Math.min((pageIndex + 1) * pageSize, total),
        // silent: keep the rows on screen while loading
        reload: ({ silent: keepRows = false } = {}) => {
            silent.current = keepRows;
            setReloadKey((prev) => prev + 1);
        },
        // Props of components/Pagination/Pagination
        paginationProps: {
            sizePerPageList,
            tableProps: {
                pageCount,
                pageOptions: Array.from({ length: pageCount }),
                state: { pageIndex, pageSize },
                gotoPage: (page) =>
                    setQuery((prev) => ({ ...prev, pageIndex: Math.min(Math.max(page, 0), Math.max(pageCount - 1, 0)) })),
                setPageSize: (size) => setQuery((prev) => ({ ...prev, pageSize: size, pageIndex: 0 })),
            },
        },
    };
}
