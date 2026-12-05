import { useRef, useState } from 'react'
import Button from '../Button'
import Icon from '../Icon'
import Input from '../Input'
import { useToast } from '../useToast'
import { uploadImages } from '../../api/upload'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import StarRating from './StarRating'

const EMPTY_FORM = {
  rating: 5,
  title: '',
  content: '',
  mediaUrls: [],
}

function ReviewForm({ initialValues, submitting = false, onSubmit, onCancel, submitLabel = 'Gửi đánh giá' }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...initialValues,
    mediaUrls: Array.isArray(initialValues?.mediaUrls) ? [...initialValues.mediaUrls] : [],
  }))
  const [uploading, setUploading] = useState(false)

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
  }

  const handlePickImages = () => {
    if (uploading || submitting) return
    fileRef.current?.click()
  }

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const remaining = 5 - (form.mediaUrls?.length || 0)
    if (remaining <= 0) {
      toast.error('Tối đa 5 ảnh mỗi đánh giá')
      return
    }
    const batch = files.slice(0, remaining)
    setUploading(true)
    try {
      const uploaded = await uploadImages(batch)
      const urls = uploaded.map((item) => item?.url).filter(Boolean)
      if (!urls.length) {
        throw { message: 'Upload xong nhưng không nhận được URL ảnh' }
      }
      setForm((prev) => ({
        ...prev,
        mediaUrls: [...(prev.mediaUrls || []), ...urls].slice(0, 5),
      }))
      toast.success('Đã thêm ảnh')
    } catch (err) {
      toast.error(err?.message || 'Tải ảnh thất bại')
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveImage = (index) => {
    setForm((prev) => ({
      ...prev,
      mediaUrls: (prev.mediaUrls || []).filter((_, i) => i !== index),
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const rating = Number(form.rating)
    const content = String(form.content || '').trim()
    const title = String(form.title || '').trim()
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      toast.error('Vui lòng chọn số sao từ 1 đến 5')
      return
    }
    if (!content) {
      toast.error('Nội dung đánh giá không được để trống')
      return
    }
    onSubmit?.({
      rating,
      title: title || undefined,
      content,
      mediaUrls: form.mediaUrls || [],
    })
  }

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-5">
      <div>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">Điểm đánh giá</p>
        <StarRating value={form.rating} interactive size="lg" onChange={(score) => setForm((p) => ({ ...p, rating: score }))} />
      </div>

      <Input
        label="Tiêu đề (tuỳ chọn)"
        name="reviewTitle"
        value={form.title}
        onChange={handleChange('title')}
        placeholder="Tóm tắt cảm nhận của bạn..."
        maxLength={255}
        disabled={submitting || uploading}
      />

      <div className="space-y-2">
        <label className="ml-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nội dung</label>
        <textarea
          name="reviewContent"
          value={form.content}
          onChange={handleChange('content')}
          rows={5}
          placeholder="Chia sẻ trải nghiệm xem phim..."
          disabled={submitting || uploading}
          className="surface-input w-full resize-none rounded-lg border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>

      {(form.mediaUrls || []).length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {form.mediaUrls.map((url, index) => (
            <div key={`${url}-${index}`} className="relative size-20 rounded-lg overflow-hidden border border-primary/20">
              <img src={resolveMediaUrl(url)} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white"
                onClick={() => handleRemoveImage(index)}
                disabled={submitting || uploading}
              >
                <Icon name="close" className="text-sm" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        <Button
          type="button"
          variant="ghost"
          className="px-4 py-2 rounded-xl border border-primary/20"
          onClick={handlePickImages}
          disabled={submitting || uploading || (form.mediaUrls?.length || 0) >= 5}
        >
          <Icon name="image" />
          {uploading ? 'Đang tải ảnh...' : 'Thêm ảnh'}
        </Button>
        <div className="flex-1" />
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting || uploading}>
            Huỷ
          </Button>
        ) : null}
        <Button type="submit" variant="primary" disabled={submitting || uploading}>
          {submitting ? 'Đang gửi...' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default ReviewForm
