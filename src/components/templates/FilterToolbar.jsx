import React from 'react';
import { Card } from '../atoms/Card';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { Search, ArrowUpAZ, ArrowDownZA } from 'lucide-react';

export const FilterToolbar = ({
  search,
  onSearchChange,
  searchPlaceholder = 'Cari...',
  categories = [],
  selectedCategory,
  onCategoryChange,
  statuses = [],
  selectedStatus,
  onStatusChange,
  statusLabel = 'Semua Status',
  sortOptions = [],
  selectedSort,
  onSortChange,
  sortOrder,
  onSortOrderChange,
  totalResults = 0,
  totalItems = 0,
  onResetFilters,
  customFilters,
  className = '',
}) => {
  return (
    <Card padding="p-5 sm:p-6" className={`space-y-4 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-center">
        {/* Search */}
        <div className="sm:col-span-2 lg:col-span-4">
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            icon={Search}
          />
        </div>

        {/* Category Filter */}
        {categories.length > 0 && onCategoryChange && (
          <div className="sm:col-span-1 lg:col-span-3">
            <Select
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              <option value="Semua">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id || c} value={c.name || c}>
                  {c.name || c}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Status / Type Filter */}
        {statuses.length > 0 && onStatusChange && (
          <div className="sm:col-span-1 lg:col-span-2">
            <Select
              value={selectedStatus}
              onChange={(e) => onStatusChange(e.target.value)}
            >
              <option value="Semua">{statusLabel}</option>
              {statuses.map((s) => (
                <option key={s.value || s} value={s.value || s}>
                  {s.label || s}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Sort Options + ASC/DESC Toggle */}
        {sortOptions.length > 0 && onSortChange && (
          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <Select
                value={selectedSort}
                onChange={(e) => onSortChange(e.target.value)}
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            {onSortOrderChange && (
              <button
                type="button"
                onClick={() => onSortOrderChange(sortOrder === 'asc' ? 'desc' : 'asc')}
                title={`Urutan saat ini: ${sortOrder === 'desc' ? 'DESC (Menurun)' : 'ASC (Menaik)'}. Klik untuk ubah.`}
                className="h-11 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {sortOrder === 'desc' ? (
                  <>
                    <ArrowDownZA className="w-4 h-4 text-red-600 dark:text-red-400" />
                    <span>DESC</span>
                  </>
                ) : (
                  <>
                    <ArrowUpAZ className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>ASC</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {customFilters}
      </div>

      {/* Quick Summary Counts & Reset */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
        <span>
          Menampilkan <strong>{totalResults}</strong> dari <strong>{totalItems}</strong> data
        </span>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-semibold text-red-600 hover:underline ml-2 cursor-pointer"
          >
            Reset Filter
          </button>
        )}
      </div>
    </Card>
  );
};
