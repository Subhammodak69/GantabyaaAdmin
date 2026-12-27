import React, { useState, useEffect, useCallback } from 'react';
import SelectField from './SelectField';
import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
} from 'lucide-react';

const Pagination = ({
    currentPage,
    totalItems,
    itemsPerPage,
    onPageChange,
    onLimitChange,
    onItemsPerPageChange,
    availableLimits = [10, 20, 50, 100],
    className = '',
    showInfo = true,
}) => {
    const handleLimitChange = onLimitChange || onItemsPerPageChange;
    const normalizePage = (value, fallback = 1) => {
        if (typeof value === 'object' || value === null || value === undefined || value === '') {
            return fallback;
        }
        const parsed = Number.parseInt(String(value), 10);
        return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback;
    };
    const normalizeLimit = (value) => {
        if (typeof value === 'object' || value === null || value === undefined || value === '') {
            return itemsPerPage;
        }
        const parsed = Number.parseInt(String(value), 10);
        return Number.isInteger(parsed) && parsed >= 1 ? parsed : itemsPerPage;
    };
    const changePage = (value) => onPageChange(normalizePage(value, currentPage));
    const changeLimit = (value) => handleLimitChange(normalizeLimit(value));
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    const [jumpPage, setJumpPage] = useState('');

    useEffect(() => {
        setJumpPage(String(currentPage));
    }, [currentPage]);

    const handleJump = (e) => {
        e.preventDefault();
        const page = normalizePage(jumpPage, currentPage);
        if (page >= 1 && page <= totalPages) {
            changePage(page);
        } else {
            setJumpPage(String(currentPage));
        }
    };

    const limitOptions = availableLimits.map((limit) => ({
        value: limit,
        label: String(limit),
    }));

    const getPageNumbers = () => {
        const delta = 1;
        const range = [];
        const rangeWithDots = [];
        let last;

        for (let i = 1; i <= totalPages; i += 1) {
            if (
                i === 1 ||
                i === totalPages ||
                (i >= currentPage - delta && i <= currentPage + delta)
            ) {
                range.push(i);
            }
        }

        range.forEach((i) => {
            if (last) {
                if (i - last === 2) {
                    rangeWithDots.push(last + 1);
                } else if (i - last !== 1) {
                    rangeWithDots.push('...');
                }
            }
            rangeWithDots.push(i);
            last = i;
        });

        return rangeWithDots;
    };

    if (totalItems === 0) return null;

    const navBtnClass =
        'border inline-flex h-8 w-8 items-center justify-center rounded-xl border-border-strong bg-surface-muted text-content-muted transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-soft hover:text-primary disabled:pointer-events-none disabled:opacity-35';

    const pageBtnClass = (active) =>
        `inline-flex h-8 min-w-8 items-center justify-center rounded-2xl px-2 text-sm font-semibold transition ${active
            ? 'bg-primary text-inverse shadow-sm shadow-primary'
            : 'text-content-muted hover:bg-surface-muted hover:text-primary'
        }`;

    return (
        <div
            className={`px-3 ${className}`.trim()}
        >
            <div className="flex flex-col items-center gap-2 min-[1200px]:grid min-[1200px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[1200px]:items-center min-[1200px]:gap-3">
                {/* Info */}
                {showInfo ? (
                    <p className="text-center text-xs text-content-muted sm:text-sm min-[1200px]:justify-self-start min-[1200px]:text-left">
                        Showing{''}
                        <span className="font-semibold text-content">
                            {startItem}–{endItem}
                        </span>{''}
                        of{''}
                        <span className="font-semibold text-content">{totalItems}</span>
                    </p>
                ) : (
                    <div className="hidden min-[1200px]:block" aria-hidden="true" />
                )}

                {/* Page controls */}
                <div className="flex flex-wrap items-center justify-center gap-1 min-[1200px]:justify-self-center">
                    <button
                        type="button"
                        onClick={() => changePage(1)}
                        disabled={currentPage === 1}
                        className={navBtnClass}
                        title="First page"
                        aria-label="First page"
                    >
                        <ChevronsLeft size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => changePage(currentPage - 1)}
                        disabled={currentPage === 1}
                        className={navBtnClass}
                        title="Previous page"
                        aria-label="Previous page"
                    >
                        <ChevronLeft size={15} />
                    </button>

                    <div className="flex flex-wrap items-center gap-0.5 px-1">
                        {getPageNumbers().map((page, idx) =>
                            page === '...' ? (
                                <span
                                    key={`dots-${idx}`}
                                    className="inline-flex h-8 w-6 items-center justify-center text-xs text-content-muted"
                                >
                                    …
                                </span>
                            ) : (
                                <button
                                    key={page}
                                    type="button"
                                    onClick={() => changePage(page)}
                                    className={pageBtnClass(currentPage === page)}
                                    aria-label={`Page ${page}`}
                                    aria-current={currentPage === page ? 'page' : undefined}
                                >
                                    {page}
                                </button>
                            ),
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => changePage(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className={navBtnClass}
                        title="Next page"
                        aria-label="Next page"
                    >
                        <ChevronRight size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => changePage(totalPages)}
                        disabled={currentPage === totalPages}
                        className={navBtnClass}
                        title="Last page"
                        aria-label="Last page"
                    >
                        <ChevronsRight size={15} />
                    </button>
                </div>

                {/* Limit + jump */}
                <div className="flex flex-wrap items-center justify-center gap-3 min-[1200px]:w-full min-[1200px]:justify-end">
                    {handleLimitChange && (
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-content-muted sm:text-sm">
                                Rows
                            </span>
                            <div className="w-24 shrink-0">
                                <SelectField
                                    options={limitOptions}
                                    value={limitOptions.find((option) => option.value === itemsPerPage)}
                                    onChange={(selected) => changeLimit(selected?.value)}
                                    isSearchable={false}
                                    menuPlacement="top"
                                    classNamePrefix="react-select"
                                />
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleJump} className="flex items-center gap-2">
                        <span className="text-xs font-medium text-content-muted sm:text-sm">
                            Page
                        </span>
                        <input
                            type="text"
                            inputMode="numeric"
                            value={jumpPage}
                            onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                setJumpPage(val);
                            }}
                            className="border h-10 w-14 rounded-xl border-border bg-surface text-center text-sm font-semibold text-content outline-none transition-colors duration-150 ease-out focus:border-primary focus:ring-2 focus:ring-primary"
                            aria-label="Go to page"
                        />
                        <span className="text-xs text-content-muted sm:text-sm">
                            of <span className="font-semibold text-content">{totalPages}</span>
                        </span>
                    </form>
                </div>
            </div>
        </div>
    );
};

export const usePagination = (initialPage = 1, initialLimit = 20) => {
    const [pagination, setPagination] = useState({
        page: initialPage,
        limit: initialLimit,
        total: 0,
        total_pages: 1,
        is_last_page: true,
    });

    const updatePagination = useCallback((data) => {
        setPagination((prev) => {
            const page = data.page || prev.page;
            const limit = data.limit || prev.limit;
            const total = data.total ?? prev.total;
            const total_pages = data.total_pages || Math.ceil(total / limit) || 1;
            return {
                page,
                limit,
                total,
                total_pages,
                is_last_page: data.is_last_page ?? page >= total_pages,
            };
        });
    }, []);

    const goToPage = useCallback((page) => {
        setPagination((prev) => ({ ...prev, page }));
    }, []);

    const changeLimit = useCallback((limit) => {
        setPagination((prev) => ({ ...prev, limit, page: 1 }));
    }, []);

    const resetPagination = useCallback(() => {
        setPagination({
            page: initialPage,
            limit: initialLimit,
            total: 0,
            total_pages: 1,
            is_last_page: true,
        });
    }, [initialPage, initialLimit]);

    return { pagination, updatePagination, goToPage, changeLimit, resetPagination };
};

export default Pagination;
