import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'
import Icon from '../Icon'
import Input from '../Input'
import Text from '../Text'
import ImageUploadField from '../upload/ImageUploadField'
import { useToast } from '../useToast'
import { createActor, getActorById, updateActor } from '../../api/filmActor'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const EMPTY_FORM = {
  name: '',
  birthYear: '',
  hometown: '',
  avatarUrl: '',
}

function actorToForm(actor) {
  if (!actor) return { ...EMPTY_FORM }
  return {
    name: actor.name || '',
    birthYear: actor.birthYear != null ? String(actor.birthYear) : '',
    hometown: actor.hometown || '',
    avatarUrl: actor.avatarUrl || '',
  }
}

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function ActorModal({ isOpen, mode = 'create', actorId, onCancel, onSubmitted }) {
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
  const expectedDetailKey = !isCreate && isOpen && actorId ? String(actorId) : ''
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
    if (!actorId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)

    ;(async () => {
      try {
        const data = await getActorById(actorId, { signal: controller.signal })
        if (cancelled) return
        setDetail(data)
        setForm(actorToForm(data))
        setLoadedDetailKey(String(actorId))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được diễn viên')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, actorId, toast, onCancel])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const buildPayload = () => {
    const payload = {
      name: form.name.trim(),
      hometown: form.hometown.trim() || undefined,
      avatarUrl: form.avatarUrl.trim() || undefined,
    }
    const yearRaw = String(form.birthYear || '').trim()
    if (yearRaw) {
      payload.birthYear = Number.parseInt(yearRaw, 10)
    }
    return payload
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly || submitting || loadingDetail) return

    const name = form.name.trim()
    if (!name) return toast.error('Vui lòng nhập tên diễn viên')

    const yearRaw = String(form.birthYear || '').trim()
    if (yearRaw) {
      const year = Number.parseInt(yearRaw, 10)
      if (!Number.isFinite(year) || year < 1800) {
        return toast.error('Năm sinh không hợp lệ (tối thiểu 1800)')
      }
    }

    const payload = buildPayload()

    try {
      setSubmitting(true)
      let data
      if (isEdit) {
        data = await updateActor(actorId, payload)
        toast.success(typeof data?.message === 'string' ? data.message : 'Cập nhật diễn viên thành công')
      } else {
        data = await createActor(payload)
        toast.success(typeof data?.message === 'string' ? data.message : 'Tạo diễn viên thành công')
      }
      onSubmitted?.(data, { isEdit })
    } catch (err) {
      toast.error(
        err?.message || (isEdit ? 'Cập nhật diễn viên thất bại' : 'Tạo diễn viên thất bại'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const title = isView ? 'Chi tiết diễn viên' : isEdit ? 'Chỉnh sửa diễn viên' : 'Thêm diễn viên mới'
  const avatarPreview = resolveMediaUrl(form.avatarUrl)

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Đóng modal diễn viên"
        className="absolute inset-0 bg-black/60"
        onClick={() => {
          if (!submitting && !loadingDetail) onCancel?.()
        }}
      />
      <div className="modal-scroll-outer relative z-[101] w-full max-w-2xl max-h-[90vh] surface-panel shadow-2xl dark:bg-[#1a1228]">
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
          <div className="min-h-[24rem]">
          <p className="text-sm text-slate-500 mb-4">Đang tải thông tin diễn viên...</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Input
              label="Tên diễn viên"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Nguyễn Văn A"
              icon="person"
              disabled={readOnly}
              readOnly={readOnly}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Năm sinh"
                name="birthYear"
                type={readOnly ? 'text' : 'number'}
                value={form.birthYear}
                onChange={handleChange}
                placeholder="1990"
                disabled={readOnly}
                readOnly={readOnly}
              />
              <Input
                label="Quê quán"
                name="hometown"
                value={form.hometown}
                onChange={handleChange}
                placeholder="Hà Nội"
                disabled={readOnly}
                readOnly={readOnly}
              />
            </div>

            {readOnly && avatarPreview ? (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Ảnh đại diện</span>
                <img
                  src={avatarPreview}
                  alt={form.name || 'Avatar'}
                  className="size-24 rounded-full object-cover border-2 border-primary/20"
                />
              </div>
            ) : (
              <ImageUploadField
                label="Ảnh đại diện"
                value={form.avatarUrl}
                onChange={(url) => setForm((prev) => ({ ...prev, avatarUrl: url || '' }))}
                disabled={submitting || loadingDetail}
                readOnly={readOnly}
                aspectClass="aspect-square max-w-[160px]"
                objectFit="cover"
                hint=""
              />
            )}

            {isView && detail ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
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
                  {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo diễn viên'}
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

export default ActorModal
