import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'
import CustomSelect from '../CustomSelect'
import Icon from '../Icon'
import Input from '../Input'
import Text from '../Text'
import { useToast } from '../useToast'
import {
  buildHallWritePayload,
  createHall,
  getHallById,
  getHallCinemaLabel,
  updateHall,
} from '../../api/hall'
import {
  HALL_STATUS_BADGE_CLASS,
  HALL_STATUS_LABEL_VI,
  HALL_STATUS_OPTIONS,
} from '../../constants/hallStatusOptions'
import HallLayoutForm from './HallLayoutForm'
import {
  DEFAULT_LAYOUT_COLS,
  DEFAULT_LAYOUT_ROWS,
  createEmptyLayoutDefinition,
  seatsToLayoutDefinition,
} from './hallLayoutUtils'

const EMPTY_FORM = {
  name: '',
  status: 'ACTIVE',
  cinemaId: '',
}

function hallToForm(hall) {
  if (!hall) return { ...EMPTY_FORM }
  return {
    name: hall.name || '',
    status: hall.status || 'ACTIVE',
    cinemaId: hall.cinemaId || hall.cinemaResponse?.id || '',
  }
}

function defaultCinemaId(cinemaOptions) {
  if (!Array.isArray(cinemaOptions) || cinemaOptions.length !== 1) return ''
  return cinemaOptions[0]?.value || ''
}

function imagePathsFromHall(hall) {
  if (!hall?.images?.length) return []
  return hall.images.map((img) => img.imagePath).filter(Boolean)
}

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function countLayoutSeats(layout) {
  if (!layout?.cells?.length) return 0
  return layout.cells.filter((c) => c.type === 'SEAT').length
}

/**
 * Modal tạo / chỉnh sửa / xem phòng chiếu.
 * - `mode`: `create` | `edit` | `view`
 * - `hallId`: bắt buộc với `edit` và `view` — GET `/halls/:id`
 */
function HallModal({ isOpen, mode = 'create', hallId, cinemaOptions = [], onCancel, onSubmitted }) {
  const toast = useToast()
  const titleId = useId()
  const formId = useId()
  const isCreate = mode === 'create'
  const isEdit = mode === 'edit'
  const isView = mode === 'view'
  const readOnly = isView

  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [loadedDetailKey, setLoadedDetailKey] = useState('')
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [layoutDefinition, setLayoutDefinition] = useState(() =>
    createEmptyLayoutDefinition(DEFAULT_LAYOUT_ROWS, DEFAULT_LAYOUT_COLS),
  )
  const [submitting, setSubmitting] = useState(false)
  const expectedDetailKey = !isCreate && isOpen && hallId ? String(hallId) : ''
  const detailReady = isCreate || (expectedDetailKey && loadedDetailKey === expectedDetailKey)
  const shouldShowLoading = isOpen && !isCreate && (!detailReady || loadingDetail)

  useEffect(() => {
    if (!isOpen) return undefined
    if (isCreate) {
      setDetail(null)
      setLoadedDetailKey('')
      setForm({ ...EMPTY_FORM, cinemaId: defaultCinemaId(cinemaOptions) })
      setLayoutDefinition(createEmptyLayoutDefinition(DEFAULT_LAYOUT_ROWS, DEFAULT_LAYOUT_COLS))
      setSubmitting(false)
      return undefined
    }
    if (!hallId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)
    ;(async () => {
      try {
        const data = await getHallById(hallId, { signal: controller.signal })
        if (cancelled) return
        setDetail(data)
        setForm(hallToForm(data))
        setLayoutDefinition(
          seatsToLayoutDefinition(data?.seats, DEFAULT_LAYOUT_ROWS, DEFAULT_LAYOUT_COLS),
        )
        setLoadedDetailKey(String(hallId))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được thông tin phòng chiếu')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, hallId, cinemaOptions, toast, onCancel])

  useEffect(() => {
    if (!isOpen || !isCreate || readOnly) return
    const fallbackId = defaultCinemaId(cinemaOptions)
    if (!fallbackId) return
    setForm((prev) => (prev.cinemaId ? prev : { ...prev, cinemaId: fallbackId }))
  }, [isOpen, isCreate, readOnly, cinemaOptions])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly || submitting || loadingDetail) return

    const name = form.name.trim()
    if (!name) return toast.error('Vui lòng nhập tên phòng')

    const cinemaId = String(form.cinemaId || '').trim()
    if (!cinemaId) return toast.error('Vui lòng chọn rạp')

    const seatCells = countLayoutSeats(layoutDefinition)
    if (seatCells < 1) {
      return toast.error('Vui lòng vẽ ít nhất một ghế trên sơ đồ')
    }

    const payload = buildHallWritePayload({
      name,
      status: form.status,
      layoutDefinition,
      cinemaId,
      imagePaths: imagePathsFromHall(detail),
    })

    try {
      setSubmitting(true)
      let data
      if (isEdit) {
        data = await updateHall(hallId, payload)
        toast.success(
          typeof data?.message === 'string'
            ? data.message
            : 'Cập nhật phòng chiếu thành công',
        )
      } else {
        data = await createHall(payload)
        toast.success(
          typeof data?.message === 'string' ? data.message : 'Tạo phòng chiếu thành công',
        )
      }
      onSubmitted?.(data, { isEdit })
    } catch (err) {
      toast.error(
        err?.message ||
          (isEdit ? 'Cập nhật phòng chiếu thất bại' : 'Tạo phòng chiếu thất bại'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const title = isView
    ? 'Chi tiết phòng chiếu'
    : isEdit
      ? 'Chỉnh sửa phòng chiếu'
      : 'Tạo phòng chiếu mới'
  const seatTotal = detail?.seats?.length ?? countLayoutSeats(layoutDefinition)

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
      <button
        type="button"
        aria-label={`Đóng modal ${title.toLowerCase()}`}
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={() => {
          if (!submitting && !loadingDetail) onCancel?.()
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-scroll-outer surface-panel relative z-[101] flex max-h-[94dvh] w-full max-w-5xl flex-col shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3 dark:border-white/10 sm:px-7 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
              <Icon name="meeting_room" className="text-[22px]" />
            </span>
            <h2 id={titleId} className="text-lg font-bold leading-tight text-slate-900 dark:text-white sm:text-xl">
              {title}
            </h2>
          </div>
          <Button
            type="button"
            aria-label="Đóng"
            variant="ghost"
            size="sm"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            disabled={submitting}
            onClick={onCancel}
          >
            <Icon name="close" />
          </Button>
        </header>

        <div className="themed-scrollbar modal-scrollbar min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
        {shouldShowLoading ? (
          <div className="min-h-[34rem]">
            <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-slate-500 dark:text-slate-400 mb-5">
            Đang tải thông tin phòng chiếu...
            </div>
          </div>
        ) : (
          <form id={formId} className="space-y-5" onSubmit={handleSubmit}>
            {isView ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm dark:border-white/10 dark:bg-slate-950/20 sm:grid-cols-4">
                <div>
                  <dt className="mb-1 text-slate-500 dark:text-slate-400">Tên phòng</dt>
                  <dd className="break-words font-semibold">{form.name || '—'}</dd>
                </div>
                <div>
                  <dt className="mb-1 text-slate-500 dark:text-slate-400">Rạp</dt>
                  <dd className="break-words font-semibold">{getHallCinemaLabel(detail, cinemaOptions)}</dd>
                </div>
                <div>
                  <dt className="mb-1 text-slate-500 dark:text-slate-400">Số ghế</dt>
                  <dd className="font-semibold tabular-nums">{seatTotal}</dd>
                </div>
                <div>
                  <dt className="mb-1 text-slate-500 dark:text-slate-400">Trạng thái</dt>
                  <dd className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${HALL_STATUS_BADGE_CLASS[form.status] || 'border-slate-300'}`}>
                    {HALL_STATUS_LABEL_VI[form.status] || 'Chưa xác định'}
                  </dd>
                </div>
              </dl>
            ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Tên phòng"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Phòng chiếu 1"
                icon="meeting_room"
              />
                <CustomSelect
                  label="Rạp"
                  name="cinemaId"
                  value={form.cinemaId}
                  onChange={handleChange}
                  options={
                    cinemaOptions.length > 0
                      ? cinemaOptions
                      : [{ value: '', label: 'Chưa có rạp được gán' }]
                  }
                  disabled={cinemaOptions.length === 0}
                  placeholder="Chọn rạp"
                />
                <CustomSelect
                  label="Trạng thái"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  options={HALL_STATUS_OPTIONS}
                />
            </div>
            )}

            <div>
              <h3 className="mb-2 text-base font-bold">Sơ đồ ghế</h3>
              <HallLayoutForm
                mode={readOnly ? 'view' : 'editor'}
                value={layoutDefinition}
                onChange={readOnly ? undefined : setLayoutDefinition}
              />
            </div>

            {isView && detail ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <p className="text-slate-500 dark:text-slate-400">Ngày tạo · <time className="text-slate-800 dark:text-slate-200">{formatDateTime(detail.timeCreated)}</time></p>
                <p className="text-slate-500 dark:text-slate-400">Cập nhật · <time className="text-slate-800 dark:text-slate-200">{formatDateTime(detail.timeUpdated)}</time></p>
              </div>
            ) : null}

          </form>
        )}
        </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200/80 px-4 py-3 dark:border-white/10 sm:px-7">
              <Button
                type="button"
                variant="ghost"
                onClick={onCancel}
                disabled={submitting}
              >
                {isView ? 'Đóng' : 'Hủy'}
              </Button>
              {!isView ? (
                <Button form={formId} type="submit" variant="primary" disabled={submitting || shouldShowLoading}>
                  {submitting
                    ? 'Đang lưu...'
                    : isEdit
                      ? 'Lưu thay đổi'
                      : 'Tạo phòng'}
                </Button>
              ) : null}
            </footer>
      </div>
    </div>,
    document.body,
  )
}

export default HallModal
