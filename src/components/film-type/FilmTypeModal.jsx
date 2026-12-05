import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'
import Icon from '../Icon'
import Input from '../Input'
import Text from '../Text'
import { useToast } from '../useToast'
import {
  createFilmType,
  getFilmTypeById,
  updateFilmType,
} from '../../api/filmType'

const EMPTY_FORM = { name: '' }

function filmTypeToForm(item) {
  if (!item) return { ...EMPTY_FORM }
  return { name: item.name || '' }
}

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function FilmTypeModal({ isOpen, mode = 'create', filmTypeId, onCancel, onSubmitted }) {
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
  const expectedDetailKey = !isCreate && isOpen && filmTypeId ? String(filmTypeId) : ''
  const detailReady = isCreate || (expectedDetailKey && loadedDetailKey === expectedDetailKey)
  const shouldShowLoading = isOpen && !isCreate && (!detailReady || loadingDetail)

  useEffect(() => {
    if (!isOpen) return undefined
    if (isCreate) {
      setDetail(null)
      setLoadedDetailKey('')
      setForm({ ...EMPTY_FORM })
      setSubmitting(false)
      return undefined
    }
    if (!filmTypeId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)

    ;(async () => {
      try {
        const data = await getFilmTypeById(filmTypeId, { signal: controller.signal })
        if (cancelled) return
        setDetail(data)
        setForm(filmTypeToForm(data))
        setLoadedDetailKey(String(filmTypeId))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được thể loại')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, filmTypeId, toast, onCancel])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly || submitting || loadingDetail) return

    const name = form.name.trim()
    if (!name) return toast.error('Vui lòng nhập tên thể loại')

    try {
      setSubmitting(true)
      let data
      if (isEdit) {
        data = await updateFilmType(filmTypeId, { name })
        toast.success(typeof data?.message === 'string' ? data.message : 'Cập nhật thể loại thành công')
      } else {
        data = await createFilmType({ name })
        toast.success(typeof data?.message === 'string' ? data.message : 'Tạo thể loại thành công')
      }
      onSubmitted?.(data, { isEdit })
    } catch (err) {
      toast.error(
        err?.message || (isEdit ? 'Cập nhật thể loại thất bại' : 'Tạo thể loại thất bại'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const title = isView ? 'Chi tiết thể loại' : isEdit ? 'Chỉnh sửa thể loại' : 'Thêm thể loại mới'

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Đóng modal thể loại"
        className="absolute inset-0 bg-black/60"
        onClick={() => {
          if (!submitting && !loadingDetail) onCancel?.()
        }}
      />
      <div className="modal-scroll-outer relative z-[101] w-full max-w-lg max-h-[90vh] surface-panel shadow-2xl dark:bg-[#1a1228]">
        <div className="themed-scrollbar modal-scrollbar modal-scroll-inner p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3 mb-6">
          <Text variant="h2" className="text-2xl font-bold text-slate-900 dark:text-white">
            {title}
          </Text>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="p-2 rounded-lg"
            disabled={submitting}
            onClick={onCancel}
          >
            <Icon name="close" />
          </Button>
        </div>

        {shouldShowLoading ? (
          <div className="min-h-[20rem]">
          <p className="text-sm text-slate-500 mb-4">Đang tải thông tin thể loại...</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Input
              label="Tên thể loại"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Hành động, Phiêu lưu..."
              icon="movie_filter"
              disabled={readOnly}
              readOnly={readOnly}
            />

            {isView && detail ? (
              <div className="grid grid-cols-1 gap-4 pt-2">
                <Input
                  label="Ngày tạo"
                  name="timeCreated"
                  value={formatDateTime(detail.timeCreated)}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
                <Input
                  label="Cập nhật lần cuối"
                  name="timeUpdated"
                  value={formatDateTime(detail.timeUpdated)}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
              </div>
            ) : null}

            {!readOnly ? (
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
                  Hủy
                </Button>
                <Button type="submit" disabled={submitting || loadingDetail}>
                  {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo thể loại'}
                </Button>
              </div>
            ) : (
              <div className="flex justify-end pt-2">
                <Button type="button" onClick={onCancel}>
                  Đóng
                </Button>
              </div>
            )}
          </form>
        )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default FilmTypeModal
