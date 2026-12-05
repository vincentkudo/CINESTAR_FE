import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  buildPromotionWritePayload,
  createPromotion,
  getPromotionById,
  updatePromotion,
  validatePromotionForm,
} from '../../api/promotion'
import { getFilmById } from '../../api/film'
import { getCinemaById } from '../../api/cinema'
import { listCustomerRanks } from '../../api/customerRank'
import { useCursorFilmOptions } from '../../hooks/useCursorFilmOptions'
import { usePagedCinemaOptions } from '../../hooks/usePagedCinemaOptions'
import { formatCurrency } from '../../pages/booking/bookingData'
import {
  PROMOTION_DISCOUNT_TYPE_OPTIONS,
  PROMOTION_STATUS_OPTIONS,
} from '../../constants/promotionOptions'
import Button from '../Button'
import CustomerRankBadge from '../customer-rank/CustomerRankBadge'
import CustomSelect from '../CustomSelect'
import Icon from '../Icon'
import Input from '../Input'
import SearchableMultiSelect from '../SearchableMultiSelect'
import SearchableSelect from '../SearchableSelect'
import Text from '../Text'
import TextArea from '../TextArea'
import { useToast } from '../useToast'
import {
  formatPromotionCreatedBy,
  formatPromotionEligibility,
  formatPromotionUsage,
} from '../../utils/promotionDisplay'

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: '',
  minOrderAmount: '',
  maxDiscountAmount: '',
  minCustomerRankId: '',
  maxUsageCount: '',
  startAt: '',
  endAt: '',
  status: 'ACTIVE',
  cinemaIds: [],
  filmIds: [],
}

function toDateInputValue(value) {
  if (!value) return ''
  const raw = String(value)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) return raw.slice(0, 16)
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

function defaultCinemaIds(cinemaOptions) {
  if (!Array.isArray(cinemaOptions) || cinemaOptions.length !== 1) return []
  const id = cinemaOptions[0]?.value
  return id ? [id] : []
}

function promotionToForm(promotion) {
  if (!promotion) return { ...EMPTY_FORM }
  return {
    code: promotion.code || '',
    name: promotion.name || '',
    description: promotion.description || '',
    discountType: promotion.discountType || 'PERCENT',
    discountValue: promotion.discountValue != null ? String(promotion.discountValue) : '',
    minOrderAmount: promotion.minOrderAmount != null ? String(promotion.minOrderAmount) : '',
    maxDiscountAmount:
      promotion.maxDiscountAmount != null ? String(promotion.maxDiscountAmount) : '',
    minCustomerRankId:
      promotion.minCustomerRankId || promotion.customerRank?.id
        ? String(promotion.minCustomerRankId || promotion.customerRank?.id)
        : '',
    maxUsageCount: promotion.maxUsageCount != null ? String(promotion.maxUsageCount) : '',
    startAt: toDateInputValue(promotion.startAt),
    endAt: toDateInputValue(promotion.endAt),
    status: promotion.status || 'ACTIVE',
    cinemaIds: Array.isArray(promotion.cinemaIds) ? promotion.cinemaIds.map(String) : [],
    filmIds: Array.isArray(promotion.filmIds) ? promotion.filmIds.map(String) : [],
  }
}

function PromotionModal({
  isOpen,
  mode = 'create',
  promotionId,
  onCancel,
  onSubmitted,
}) {
  const toast = useToast()
  const isCreate = mode === 'create'
  const isEdit = mode === 'edit'
  const isView = mode === 'view'
  const readOnly = isView

  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [loadedDetailKey, setLoadedDetailKey] = useState('')
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [submitting, setSubmitting] = useState(false)
  const [extraFilmOptions, setExtraFilmOptions] = useState([])
  const [rankOptions, setRankOptions] = useState([])
  const [rankLoading, setRankLoading] = useState(false)
  const expectedDetailKey = !isCreate && isOpen && promotionId ? String(promotionId) : ''
  const detailReady = isCreate || (expectedDetailKey && loadedDetailKey === expectedDetailKey)
  const shouldShowLoading = isOpen && !isCreate && (!detailReady || loadingDetail)

  const {
    options: cinemaMultiOptions,
    loading: cinemaLoading,
    loadingMore: cinemaLoadingMore,
    hasMore: cinemaHasMore,
    onSearchChange: onCinemaSearchChange,
    onLoadMore: onCinemaLoadMore,
    mergeOption: mergeCinemaOption,
  } = usePagedCinemaOptions({ enabled: isOpen })

  const {
    options: filmOptions,
    loading: filmLoading,
    loadingMore: filmLoadingMore,
    hasMore: filmHasMore,
    onSearchChange: onFilmSearchChange,
    onLoadMore: onFilmLoadMore,
    mergeOption: mergeFilmOption,
  } = useCursorFilmOptions({
    enabled: isOpen,
    statusIn: ['NOW_SHOWING', 'COMING_SOON'],
  })

  const filmMultiOptions = useMemo(() => {
    const merged = [...filmOptions]
    for (const extra of extraFilmOptions) {
      if (!merged.some((opt) => String(opt.value) === String(extra.value))) {
        merged.push({ ...extra, tagLabel: extra.label })
      }
    }
    return merged
  }, [filmOptions, extraFilmOptions])

  useEffect(() => {
    if (!isOpen) {
      setRankOptions([])
      return undefined
    }

    let cancelled = false
    setRankLoading(true)
    ;(async () => {
      try {
        const ranks = await listCustomerRanks()
        if (cancelled) return
        const options = (ranks || []).map((rank) => ({
          value: String(rank.id),
          label: rank.code ? `${rank.name} (${rank.code})` : rank.name,
        }))
        setRankOptions([{ value: '', label: 'Không yêu cầu hạng' }, ...options])
      } catch {
        if (!cancelled) setRankOptions([{ value: '', label: 'Không yêu cầu hạng' }])
      } finally {
        if (!cancelled) setRankLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      setExtraFilmOptions([])
      return undefined
    }
    const ids = (form.filmIds || []).map(String).filter(Boolean)
    const missing = ids.filter((id) => !filmOptions.some((opt) => String(opt.value) === id))
    if (!missing.length) return undefined

    let cancelled = false
    ;(async () => {
      const extras = await Promise.all(
        missing.map(async (id) => {
          try {
            const film = await getFilmById(id)
            const label = film?.title || film?.name || id
            return { value: id, label }
          } catch {
            return { value: id, label: id }
          }
        }),
      )
      if (!cancelled) {
        setExtraFilmOptions((prev) => {
          const next = [...prev]
          for (const extra of extras) {
            if (!next.some((opt) => String(opt.value) === String(extra.value))) {
              next.push(extra)
            }
          }
          return next
        })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isOpen, form.filmIds, filmOptions])

  useEffect(() => {
    if (!isOpen || !form.cinemaIds?.length) return
    form.cinemaIds.forEach((id) => {
      const option = cinemaMultiOptions.find((opt) => String(opt.value) === String(id))
      if (!option) return
      mergeCinemaOption(id, option.label, option.tagLabel || option.label)
    })
  }, [isOpen, form.cinemaIds, cinemaMultiOptions, mergeCinemaOption])

  useEffect(() => {
    if (!isOpen || !form.cinemaIds?.length) return undefined

    const selectedIds = form.cinemaIds.map(String).filter(Boolean)
    const missingIds = selectedIds.filter(
      (id) => !cinemaMultiOptions.some((opt) => String(opt.value) === id),
    )
    if (!missingIds.length) return undefined

    let cancelled = false
    ;(async () => {
      const cinemas = await Promise.all(
        missingIds.map(async (id) => {
          try {
            const cinema = await getCinemaById(id)
            const label = cinema?.name || cinema?.code || id
            return { id, label }
          } catch {
            return { id, label: id }
          }
        }),
      )

      if (cancelled) return
      for (const cinema of cinemas) {
        mergeCinemaOption(cinema.id, cinema.label, cinema.label)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isOpen, form.cinemaIds, cinemaMultiOptions, mergeCinemaOption])

  useEffect(() => {
    if (!isOpen) return undefined
    if (isCreate) {
      setDetail(null)
      setSubmitting(false)
      setLoadedDetailKey('')
      setForm({ ...EMPTY_FORM })
      return undefined
    }
    if (!promotionId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)

    ;(async () => {
      try {
        const data = await getPromotionById(promotionId, { signal: controller.signal })
        if (cancelled) return
        setDetail(data)
        setForm(promotionToForm(data))
        setLoadedDetailKey(String(promotionId))
        const cinemaIds = Array.isArray(data?.cinemaIds)
          ? data.cinemaIds.map(String).filter(Boolean)
          : []
        if (cinemaIds.length) {
          const cinemas = await Promise.all(
            cinemaIds.map(async (id) => {
              try {
                const cinema = await getCinemaById(id, { signal: controller.signal })
                const label = cinema?.name || cinema?.code || id
                return { id, label }
              } catch {
                return { id, label: id }
              }
            }),
          )
          if (!cancelled) {
            for (const cinema of cinemas) {
              mergeCinemaOption(cinema.id, cinema.label, cinema.label)
            }
          }
        }
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được mã giảm giá')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, promotionId, toast, onCancel, mergeCinemaOption])

  useEffect(() => {
    if (!isOpen || !isCreate) return
    setForm((prev) => {
      if (prev.cinemaIds?.length) return prev
      const defaults = defaultCinemaIds(cinemaMultiOptions)
      if (!defaults.length) return prev
      return { ...prev, cinemaIds: defaults }
    })
  }, [isOpen, isCreate, cinemaMultiOptions])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'discountType' && value !== 'PERCENT') {
        next.maxDiscountAmount = ''
      }
      return next
    })
  }

  const handleMultiChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: Array.isArray(value) ? value : [] }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly) return
    const err = validatePromotionForm(form)
    if (err) {
      toast.error(err)
      return
    }

    const payload = buildPromotionWritePayload(form, { forCreate: isCreate })
    setSubmitting(true)
    try {
      if (isCreate) {
        const created = await createPromotion(payload)
        toast.success(created?.message || 'Tạo mã giảm giá thành công')
      } else {
        const updated = await updatePromotion(promotionId, payload)
        toast.success(updated?.message || 'Cập nhật mã giảm giá thành công')
      }
      onSubmitted?.(isCreate ? 'create' : 'edit')
    } catch (ex) {
      toast.error(ex?.message || 'Lưu mã giảm giá thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  const title = isCreate ? 'Tạo mã giảm giá' : isEdit ? 'Sửa mã giảm giá' : 'Chi tiết mã giảm giá'

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className="modal-scroll-outer relative w-full max-w-3xl max-h-[92vh] surface-panel shadow-2xl dark:bg-[#1a1228]"
        role="dialog"
        aria-modal="true"
      >
        <div className="themed-scrollbar modal-scrollbar modal-scroll-inner max-h-[92vh]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-primary/20 dark:bg-[#120a1a]">
          <Text variant="h2" className="text-xl font-bold dark:text-white">
            {title}
          </Text>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-primary/10"
          >
            <Icon name="close" />
          </button>
        </div>

        {loadingDetail ? (
          <div className="p-8 text-center text-slate-500">Đang tải...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Mã khuyến mãi"
                name="code"
                value={form.code}
                onChange={handleChange}
                placeholder="CINEMASTAR10"
                disabled={readOnly || isEdit}
                icon="sell"
              />
              <Input
                label="Tên chương trình"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Giảm 10% cuối tuần"
                disabled={readOnly}
                icon="local_offer"
              />
            </div>

            <TextArea
              label="Mô tả"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Mô tả cho mã giảm giá"
              disabled={readOnly}
              rows={2}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <CustomSelect
                label="Loại giảm"
                name="discountType"
                value={form.discountType}
                onChange={handleChange}
                options={PROMOTION_DISCOUNT_TYPE_OPTIONS}
                disabled={readOnly}
              />
              <Input
                label={form.discountType === 'PERCENT' ? 'Giá trị (%)' : 'Giá trị (VNĐ)'}
                name="discountValue"
                type="number"
                min="0"
                step={form.discountType === 'PERCENT' ? '1' : '1000'}
                value={form.discountValue}
                onChange={handleChange}
                disabled={readOnly}
              />
            </div>

            <div
              className={`grid gap-4 ${
                form.discountType === 'PERCENT' ? 'sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <Input
                label="Đơn tối thiểu (VNĐ)"
                name="minOrderAmount"
                type="number"
                min="0"
                value={form.minOrderAmount}
                onChange={handleChange}
                disabled={readOnly}
                placeholder="Không bắt buộc"
              />
              {form.discountType === 'PERCENT' ? (
                <Input
                  label="Giảm tối đa (VNĐ)"
                  name="maxDiscountAmount"
                  type="number"
                  min="0"
                  value={form.maxDiscountAmount}
                  onChange={handleChange}
                  disabled={readOnly}
                  placeholder="Không bắt buộc"
                />
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200 p-4 dark:border-primary/20">
              <Text variant="small" className="mb-3 block font-semibold text-slate-700 dark:text-slate-200">
                Điều kiện khách hàng
              </Text>
              <SearchableSelect
                label="Hạng tối thiểu"
                name="minCustomerRankId"
                value={form.minCustomerRankId}
                onChange={handleChange}
                options={rankOptions}
                placeholder="Không yêu cầu hạng"
                searchPlaceholder="Tìm hạng..."
                icon="military_tech"
                disabled={readOnly}
                loading={rankLoading}
              />
              <div className="mt-4">
                <Input
                  label="Số lượt dùng tối đa"
                  name="maxUsageCount"
                  type="number"
                  min="1"
                  step="1"
                  value={form.maxUsageCount}
                  onChange={handleChange}
                  disabled={readOnly}
                  placeholder="Để trống = không giới hạn"
                  icon="confirmation_number"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Bắt đầu"
                name="startAt"
                type="datetime-local"
                value={form.startAt}
                onChange={handleChange}
                disabled={readOnly}
              />
              <Input
                label="Kết thúc"
                name="endAt"
                type="datetime-local"
                value={form.endAt}
                onChange={handleChange}
                disabled={readOnly}
              />
            </div>

            {!isCreate ? (
              <CustomSelect
                label="Trạng thái"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={PROMOTION_STATUS_OPTIONS}
                disabled={readOnly}
              />
            ) : null}

            <SearchableMultiSelect
              label="Rạp áp dụng"
              name="cinemaIds"
              values={form.cinemaIds}
              onChange={handleMultiChange}
              options={cinemaMultiOptions}
              placeholder="Chọn rạp"
              searchPlaceholder="Tìm rạp..."
              icon="location_on"
              disabled={readOnly}
              serverSearch={!readOnly}
              onSearchChange={onCinemaSearchChange}
              onLoadMore={onCinemaLoadMore}
              hasMore={cinemaHasMore}
              loading={cinemaLoading}
              loadingMore={cinemaLoadingMore}
            />

            <SearchableMultiSelect
              label="Phim áp dụng (để trống = tất cả phim)"
              name="filmIds"
              values={form.filmIds}
              onChange={handleMultiChange}
              options={filmMultiOptions}
              placeholder="Chọn phim"
              searchPlaceholder="Tìm phim..."
              icon="movie"
              disabled={readOnly}
              serverSearch={!readOnly}
              onSearchChange={onFilmSearchChange}
              onLoadMore={onFilmLoadMore}
              hasMore={filmHasMore}
              loading={filmLoading}
              loadingMore={filmLoadingMore}
            />

            {isView && detail ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-primary/20 dark:bg-white/5">
                <p className="text-slate-600 dark:text-slate-300">
                  Đang hiệu lực:{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {detail.activeNow ? 'Có' : 'Không'}
                  </span>
                </p>
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Điều kiện khách hàng
                  </p>
                  {detail.customerRank ? (
                    <div className="mt-2">
                      <CustomerRankBadge rank={detail.customerRank} size="sm" showCode />
                    </div>
                  ) : (
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      {formatPromotionEligibility(detail)}
                    </p>
                  )}
                </div>
                <p className="mt-3 text-slate-600 dark:text-slate-300">
                  Lượt dùng:{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatPromotionUsage(detail)}
                  </span>
                </p>
                <p className="mt-2 text-slate-500">
                  Tạo bởi: {formatPromotionCreatedBy(detail)}
                </p>
                <p className="mt-2 text-slate-500">
                  Rạp:{' '}
                  {(detail.cinemaIds || [])
                    .map(
                      (id) =>
                        cinemaMultiOptions.find((opt) => String(opt.value) === String(id))?.label ||
                        id,
                    )
                    .join(', ') || '—'}
                </p>
                <p className="mt-1 text-slate-500">
                  Phim:{' '}
                  {(detail.filmIds || []).length > 0
                    ? detail.filmIds
                        .map(
                          (id) =>
                            filmMultiOptions.find((opt) => String(opt.value) === String(id))
                              ?.label || id,
                        )
                        .join(', ')
                    : 'Tất cả phim'}
                </p>
                {detail.minOrderAmount != null ? (
                  <p className="mt-1 text-slate-500">
                    Đơn tối thiểu: {formatCurrency(detail.minOrderAmount)}
                  </p>
                ) : null}
                {detail.discountType === 'PERCENT' && detail.maxDiscountAmount != null ? (
                  <p className="mt-1 text-slate-500">
                    Giảm tối đa: {formatCurrency(detail.maxDiscountAmount)}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end dark:border-primary/20">
              <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
                {readOnly ? 'Đóng' : 'Hủy'}
              </Button>
              {!readOnly ? (
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : isCreate ? 'Tạo mã' : 'Lưu thay đổi'}
                </Button>
              ) : null}
            </div>
          </form>
        )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default PromotionModal
