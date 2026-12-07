import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import Icon from './Icon'

const COLLAPSED_ROW_LIMIT = 4

function normalizeSelectedName(value) {
  return String(value).toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim().replace(/\s+/g, ' ')
}

function SearchableMultiSelect({
  label,
  name,
  values = [],
  onChange,
  icon,
  options = [],
  placeholder = 'Chọn',
  searchPlaceholder = 'Nhập để tìm...',
  className = '',
  disabled: disabledProp = false,
  readOnly = false,
  getSelectedRemoveAction,
  selectedItemName = 'mục',
  selectedRemoveLabel = 'Bỏ chọn',
  loading = false,
  serverSearch = false,
  onOpen,
  onSearchChange,
  onLoadMore,
  hasMore = false,
  loadingMore = false,
}) {
  const disabled = disabledProp || readOnly
  const FieldLabel = readOnly ? 'p' : 'label'
  const inputId = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedSearch, setSelectedSearch] = useState('')
  const [showAllSelected, setShowAllSelected] = useState(false)
  const containerRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const selectedLabelCacheRef = useRef(new Map())
  const lastSearchRef = useRef(null)
  const autoLoadAttemptRef = useRef('')
  const selectedSet = useMemo(() => new Set((values || []).map(String)), [values])

  useEffect(() => {
    for (const option of options) {
      const id = String(option?.value ?? '')
      if (!id) continue
      const optionLabel = option?.tagLabel || option?.label
      if (!optionLabel) continue
      selectedLabelCacheRef.current.set(id, optionLabel)
    }
  }, [options])

  const selectedItems = useMemo(
    () =>
      (values || []).map((value) => {
        const id = String(value)
        const option = options.find((opt) => String(opt.value) === id)
        const cachedLabel = selectedLabelCacheRef.current.get(id)
        return {
          value: id,
          label: option?.tagLabel || option?.label || cachedLabel || '',
        }
      }),
    [values, options],
  )
  const selectedKeyword = normalizeSelectedName(selectedSearch)
  const filteredSelectedItems = selectedKeyword
    ? selectedItems.filter(({ label }) => normalizeSelectedName(label).includes(selectedKeyword))
    : selectedItems
  const hiddenSelectedCount = Math.max(0, filteredSelectedItems.length - COLLAPSED_ROW_LIMIT)
  const visibleSelectedItems = hiddenSelectedCount && !showAllSelected
    ? filteredSelectedItems.slice(0, COLLAPSED_ROW_LIMIT)
    : filteredSelectedItems
  const selectedListId = `${inputId}-selected`

  useEffect(() => {
    if (!serverSearch || !onSearchChange || !open) return undefined
    const trimmedSearch = search.trim()
    const t = setTimeout(() => {
      if (lastSearchRef.current === trimmedSearch) return
      lastSearchRef.current = trimmedSearch
      onSearchChange(trimmedSearch)
    }, 400)
    return () => clearTimeout(t)
  }, [search, serverSearch, onSearchChange, open])

  const filteredOptions = useMemo(() => {
    const available = options.filter((opt) => !selectedSet.has(String(opt.value)))
    if (serverSearch) return available
    if (!search.trim()) return available
    const keyword = search.trim().toLowerCase()
    return available.filter(
      (opt) =>
        opt.label?.toLowerCase().includes(keyword) ||
        String(opt.value || '').toLowerCase().includes(keyword),
    )
  }, [options, search, selectedSet, serverSearch])

  const emitChange = useCallback(
    (nextValues) => {
      onChange?.({
        target: {
          name,
          value: nextValues,
          type: 'select-multiple',
        },
      })
    },
    [name, onChange],
  )

  const selectValue = (optionValue) => {
    if (disabled) return
    const id = String(optionValue)
    if (selectedSet.has(id)) return
    emitChange([...(values || []), id])
    setSearch('')
  }

  const removeValue = (optionValue) => {
    if (disabled) return
    const id = String(optionValue)
    const nextValues = (values || []).filter((value) => String(value) !== id)
    if (!nextValues.length) setSelectedSearch('')
    emitChange(nextValues)
  }

  const clearAllValues = () => {
    if (disabled || selectedSet.size === 0) return
    emitChange([])
    setSearch('')
    setSelectedSearch('')
  }

  useEffect(() => {
    if (!open) setSearch('')
  }, [open])

  useEffect(() => {
    if (!open) return undefined

    const handleClickOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false)
        setSearch('')
      }
    }

    window.addEventListener('mousedown', handleClickOutside)
    return () => window.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const handleListScroll = useCallback(() => {
    const el = listRef.current
    if (!el || !onLoadMore || !hasMore || loadingMore || loading) return
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48
    if (nearBottom) onLoadMore()
  }, [onLoadMore, hasMore, loadingMore, loading])

  useEffect(() => {
    if (!open || !serverSearch) return
    lastSearchRef.current = null
  }, [open, serverSearch])

  useEffect(() => {
    if (!open) {
      autoLoadAttemptRef.current = ''
      return
    }
    if (!serverSearch || !onLoadMore || !hasMore || loadingMore || loading) return

    const el = listRef.current
    const availableCount = filteredOptions.length
    const shouldAutoLoad =
      availableCount === 0 || (el ? el.scrollHeight <= el.clientHeight + 1 : false)

    if (!shouldAutoLoad) {
      autoLoadAttemptRef.current = ''
      return
    }

    const autoLoadKey = `${search.trim()}|${options.length}|${availableCount}|${selectedSet.size}`
    if (autoLoadAttemptRef.current === autoLoadKey) return
    autoLoadAttemptRef.current = autoLoadKey
    onLoadMore()
  }, [
    open,
    serverSearch,
    onLoadMore,
    hasMore,
    loadingMore,
    loading,
    filteredOptions.length,
    options.length,
    search,
    selectedSet.size,
  ])

  return (
    <div className="space-y-2" ref={containerRef}>
      {label ? (
        <FieldLabel htmlFor={readOnly ? undefined : inputId} className="ml-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </FieldLabel>
      ) : null}

      <div className="relative">
        <div
          className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10 dark:border-primary/15 dark:bg-slate-900/90 ${className}`}
        >
          {!readOnly && <div className="relative">
            {icon ? (
              <Icon
                name={icon}
                className="absolute left-4 top-1/2 z-[1] -translate-y-1/2 text-xl text-slate-500"
              />
            ) : null}
            <input
              id={inputId}
              type="text"
              ref={inputRef}
              value={search}
              disabled={disabled}
              onChange={(e) => {
                if (disabled) return
                setSearch(e.target.value)
                setOpen(true)
              }}
              onFocus={() => {
                if (disabled) return
                onOpen?.()
                setOpen(true)
              }}
              placeholder={loading ? 'Đang tải...' : open ? searchPlaceholder : placeholder}
              className={`w-full bg-transparent py-4 pr-12 text-[15px] text-slate-700 outline-none transition-all placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-60 dark:text-white dark:placeholder:text-slate-500 ${
                icon ? 'pl-12' : 'pl-4'
              }`}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                if (disabled) return
                if (!open) onOpen?.()
                setOpen((prev) => {
                  const next = !prev
                  if (next) {
                    lastSearchRef.current = null
                    inputRef.current?.focus()
                  } else {
                    setSearch('')
                  }
                  return next
                })
              }}
              className="absolute inset-y-0 right-0 flex items-center justify-center px-4 disabled:opacity-50"
            >
              <Icon
                name="expand_more"
                className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </button>
          </div>}

          {readOnly && selectedItems.length === 0 && (
            <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{placeholder}</p>
          )}
          {selectedItems.length > 0 ? (
            <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-primary/10 dark:bg-slate-950/20">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                  Đã chọn {selectedItems.length}
                  {selectedKeyword ? ` · Khớp ${filteredSelectedItems.length}` : ''}
                </span>
                {!disabled ? (
                  <button
                    type="button"
                    onClick={clearAllValues}
                    className="text-sm font-semibold text-primary transition-colors hover:text-primary/80"
                  >
                    Xóa tất cả
                  </button>
                ) : null}
              </div>

              {(selectedItems.length > 1 || selectedSearch) && (
                <input
                  type="search"
                  aria-label={`Lọc ${selectedItemName} đã chọn theo tên`}
                  aria-controls={visibleSelectedItems.length > 0 ? selectedListId : undefined}
                  placeholder="Lọc theo tên..."
                  value={selectedSearch}
                  onFocus={() => setOpen(false)}
                  onChange={(event) => setSelectedSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault()
                  }}
                  className="mb-2 w-full rounded-lg border border-[var(--cinema-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-primary"
                />
              )}
              {visibleSelectedItems.length === 0 ? (
                <p role="status" className="rounded-lg border border-[var(--cinema-border)] px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
                  Không tìm thấy tên phù hợp.
                </p>
              ) : (
                <ul
                  id={selectedListId}
                  className={`m-0 list-none divide-y divide-[var(--cinema-border)] rounded-lg border border-[var(--cinema-border)] p-0 ${showAllSelected && hiddenSelectedCount ? 'themed-scrollbar max-h-56 overflow-y-auto' : ''}`}
                >
                  {visibleSelectedItems.map((item) => {
                    const removeAction = getSelectedRemoveAction
                      ? getSelectedRemoveAction(item.value)
                      : !disabled && (() => removeValue(item.value))
                    return (
                      <li
                        key={item.value}
                        className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span className="min-w-0 break-words">{item.label}</span>
                        {removeAction ? (
                          <button
                            type="button"
                            aria-label={`${selectedRemoveLabel} ${item.label}`}
                            onClick={removeAction}
                            className="shrink-0 rounded-lg border border-[var(--cinema-border)] px-3 py-1.5 text-xs font-semibold hover:bg-primary/10"
                          >
                            {selectedRemoveLabel}
                          </button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}
              {hiddenSelectedCount > 0 && (
                <button
                  type="button"
                  aria-controls={selectedListId}
                  aria-expanded={showAllSelected}
                  className="mt-2 rounded px-1 py-1 text-sm font-semibold text-primary hover:underline"
                  onClick={() => setShowAllSelected((show) => !show)}
                >
                  {showAllSelected ? 'Thu gọn' : `Xem thêm ${hiddenSelectedCount} ${selectedItemName}`}
                </button>
              )}
            </div>
          ) : null}
        </div>

        {open && !disabled ? (
          <div
            ref={listRef}
            onScroll={handleListScroll}
            className="themed-scrollbar dropdown-scrollbar absolute z-20 mt-2 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-200/80 bg-white/95 shadow-2xl shadow-black/20 backdrop-blur-sm dark:border-primary/15 dark:bg-slate-900/95"
          >
            {loading && filteredOptions.length === 0 ? (
              <div className="px-4 py-3 text-sm text-slate-500">Đang tải...</div>
            ) : null}
            {!loading && filteredOptions.length === 0 ? (
              <div className="px-4 py-3 text-sm text-slate-500">
                {selectedSet.size > 0 && !search.trim()
                  ? 'Đã chọn hết trong danh sách'
                  : 'Không tìm thấy lựa chọn phù hợp'}
              </div>
            ) : (
              filteredOptions.map((option) => (
                <button
                  type="button"
                  key={option.value === '' ? `__empty__-${option.label}` : option.value}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectValue(option.value)}
                  className="w-full px-5 py-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  {option.label}
                </button>
              ))
            )}
            {loadingMore ? (
              <div className="px-4 py-2 text-center text-xs text-slate-500">Đang tải thêm...</div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default SearchableMultiSelect
