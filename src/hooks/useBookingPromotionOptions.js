import { useCallback, useEffect, useRef, useState } from 'react'
import { listSelectablePromotions } from '../api/payment'
import { formatCurrency } from '../pages/booking/bookingData'

const PAGE_SIZE = 10

function formatPromotionOptionLabel(item) {
  const code = String(item?.promotionCode || '').trim()
  const name = String(item?.promotionName || '').trim()
  const discount = Number(item?.discountAmount || 0)
  const base = code && name ? `${code} — ${name}` : code || name || '—'
  if (discount > 0) return `${base} (−${formatCurrency(discount)})`
  return base
}

function mapPromotionOption(item) {
  if (!item?.promotionId) return null
  return {
    value: String(item.promotionId),
    label: formatPromotionOptionLabel(item),
    promotionCode: item.promotionCode,
    promotionName: item.promotionName,
    applicable: item.applicable !== false,
  }
}

function filterPromotionItems(items, keyword) {
  const applicable = (items || []).filter((item) => item?.applicable !== false)
  const kw = String(keyword || '').trim().toLowerCase()
  if (!kw) return applicable
  return applicable.filter((item) => {
    const code = String(item?.promotionCode || '').toLowerCase()
    const name = String(item?.promotionName || '').toLowerCase()
    return code.includes(kw) || name.includes(kw)
  })
}

/**
 * Mã KM checkout: GET /payments/bookings/{bookingId}/promotions,
 * lọc/tìm client + lazy 10 mục mỗi lần cuộn dropdown.
 */
export function useBookingPromotionOptions({ bookingId, enabled = true } = {}) {
  const [options, setOptions] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [keyword, setKeyword] = useState('')

  const allItemsRef = useRef([])
  const abortRef = useRef(null)

  const applyVisibleSlice = useCallback((items, kw, nextPage, { append = false } = {}) => {
    const filtered = filterPromotionItems(items, kw)
    const end = nextPage * PAGE_SIZE
    const slice = filtered.slice(0, end).map(mapPromotionOption).filter(Boolean)
    setOptions((prev) => (append ? slice : slice))
    setPage(nextPage)
    setHasMore(filtered.length > end)
  }, [])

  const loadAll = useCallback(async (signal) => {
    const data = await listSelectablePromotions(bookingId, { signal })
    return data?.promotions || []
  }, [bookingId])

  useEffect(() => {
    if (!enabled || !bookingId) {
      allItemsRef.current = []
      setOptions([])
      setHasMore(false)
      setPage(1)
      setKeyword('')
      return undefined
    }

    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true)
    setKeyword('')
    setPage(1)

    ;(async () => {
      try {
        const items = await loadAll(ac.signal)
        if (ac.signal.aborted) return
        allItemsRef.current = items
        applyVisibleSlice(items, '', 1)
      } catch (e) {
        if (e?.name === 'AbortError') return
        allItemsRef.current = []
        setOptions([])
        setHasMore(false)
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    })()

    return () => ac.abort()
  }, [enabled, bookingId, loadAll, applyVisibleSlice])

  const onSearchChange = useCallback(
    (kw) => {
      setKeyword(kw)
      setPage(1)
      applyVisibleSlice(allItemsRef.current, kw, 1)
    },
    [applyVisibleSlice],
  )

  const onLoadMore = useCallback(() => {
    if (loadingMore || loading || !hasMore) return
    setLoadingMore(true)
    const nextPage = page + 1
    applyVisibleSlice(allItemsRef.current, keyword, nextPage, { append: true })
    setLoadingMore(false)
  }, [applyVisibleSlice, hasMore, keyword, loading, loadingMore, page])

  const mergeOption = useCallback((value, label, promotionCode, promotionName) => {
    if (value === '' || value == null) return
    const id = String(value)
    setOptions((prev) => {
      if (prev.some((opt) => String(opt.value) === id)) return prev
      const text = label || formatPromotionOptionLabel({ promotionCode, promotionName, promotionId: id })
      return [{ value: id, label: text, promotionCode, promotionName, applicable: true }, ...prev]
    })
  }, [])

  const findOptionByValue = useCallback(
    (value) => options.find((opt) => String(opt.value) === String(value)),
    [options],
  )

  return {
    options,
    loading,
    loadingMore,
    hasMore,
    onSearchChange,
    onLoadMore,
    mergeOption,
    findOptionByValue,
  }
}
