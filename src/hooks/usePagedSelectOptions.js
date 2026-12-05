import { useCallback, useEffect, useRef, useState } from 'react'

const DEFAULT_PAGE_SIZE = 12

/**
 * Lazy load cho API phân trang (PageResponse) trong SearchableSelect / SearchableMultiSelect.
 */
export function usePagedSelectOptions({
  enabled = true,
  pageSize = DEFAULT_PAGE_SIZE,
  fetchPage,
  mapOption,
} = {}) {
  const [options, setOptions] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [keyword, setKeyword] = useState('')
  const abortRef = useRef(null)
  const fetchPageRef = useRef(fetchPage)
  const mapOptionRef = useRef(mapOption)
  const requestKeyRef = useRef('')
  const keywordRef = useRef('')

  useEffect(() => {
    fetchPageRef.current = fetchPage
    mapOptionRef.current = mapOption
  })

  const load = useCallback(
    async ({ page: nextPage, keyword: kw, append }) => {
      const fetch = fetchPageRef.current
      const map = mapOptionRef.current
      if (!enabled || !fetch || !map) return
      const normalizedKeyword = kw ?? ''
      const requestKey = `${append ? 'append' : 'replace'}:${nextPage}:${normalizedKeyword}`
      if (requestKeyRef.current === requestKey) return
      requestKeyRef.current = requestKey
      abortRef.current?.abort()
      const ac = new AbortController()
      abortRef.current = ac

      if (append) setLoadingMore(true)
      else setLoading(true)

      try {
        const result = await fetch({
          page: nextPage,
          size: pageSize,
          keyword: normalizedKeyword,
          signal: ac.signal,
        })
        const mapped = (result?.items || []).map(map).filter(Boolean)
        setOptions((prev) => {
          if (append) {
            const seen = new Set(prev.map((opt) => String(opt.value)))
            return [...prev, ...mapped.filter((opt) => !seen.has(String(opt.value)))]
          }
          // Giữ option đã merge (vd. thể loại/diễn viên đang chọn) — tránh tag hiện UUID
          const mappedIds = new Set(mapped.map((opt) => String(opt.value)))
          const preserved = prev.filter(
            (opt) => opt.preserved && !mappedIds.has(String(opt.value)),
          )
          return [...preserved, ...mapped]
        })
        setPage(nextPage)
        setHasMore(Boolean(result?.hasNext))
      } catch (e) {
        if (e?.name === 'AbortError') return
        if (!append) setOptions([])
        setHasMore(false)
      } finally {
        if (requestKeyRef.current === requestKey) {
          requestKeyRef.current = ''
        }
        if (!ac.signal.aborted) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [enabled, pageSize],
  )

  useEffect(() => {
    if (!enabled) {
      setOptions([])
      setHasMore(false)
      requestKeyRef.current = ''
      keywordRef.current = ''
      return undefined
    }
    setKeyword('')
    keywordRef.current = ''
    load({ page: 1, keyword: '', append: false })
    return () => abortRef.current?.abort()
  }, [enabled, load])

  const onSearchChange = useCallback(
    (kw) => {
      const normalizedKeyword = kw ?? ''
      if (keywordRef.current === normalizedKeyword) return
      keywordRef.current = normalizedKeyword
      setKeyword(normalizedKeyword)
      load({ page: 1, keyword: normalizedKeyword, append: false })
    },
    [load],
  )

  const onLoadMore = useCallback(() => {
    if (!hasMore || loadingMore || loading) return
    load({ page: page + 1, keyword, append: true })
  }, [hasMore, loadingMore, loading, page, keyword, load])

  const mergeOption = useCallback((value, label, tagLabel) => {
    if (value === '' || value == null) return
    const id = String(value)
    const providedLabel = label == null ? '' : String(label).trim()
    const text = providedLabel || ''
    setOptions((prev) => {
      const idx = prev.findIndex((opt) => String(opt.value) === id)
      if (idx >= 0) {
        const existing = prev[idx]
        const nextLabel = text || existing.label || ''
        const nextTag = tagLabel != null ? tagLabel : existing.tagLabel || nextLabel
        if (
          existing.preserved &&
          existing.label === nextLabel &&
          (existing.tagLabel || nextLabel) === nextTag
        ) {
          return prev
        }
        const next = [...prev]
        next[idx] = {
          ...existing,
          label: nextLabel,
          tagLabel: nextTag,
          preserved: true,
        }
        return next
      }
      return [
        {
          value: id,
          label: text,
          tagLabel: tagLabel != null ? tagLabel : text,
          preserved: true,
        },
        ...prev,
      ]
    })
  }, [])

  return {
    options,
    setOptions,
    loading,
    loadingMore,
    hasMore,
    onSearchChange,
    onLoadMore,
    mergeOption,
  }
}
