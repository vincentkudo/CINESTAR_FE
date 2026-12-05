import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'
import CustomSelect from '../CustomSelect'
import Icon from '../Icon'
import Input from '../Input'
import Text from '../Text'
import TextArea from '../TextArea'
import { useToast } from '../useToast'
import {
  buildCustomerRankWritePayload,
  createCustomerRank,
  getCustomerRankById,
  updateCustomerRank,
  validateCustomerRankForm,
} from '../../api/customerRank'
import { CUSTOMER_RANK_STATUS_OPTIONS } from '../../constants/customerRankOptions'
import { formatLifetimePaidAmount } from '../../utils/customerRankDisplay'

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  minLifetimeAmount: '0',
  earningAmountUnit: '1000',
  earningPointsPerUnit: '1',
  level: '1',
  status: 'ACTIVE',
}

function rankToForm(item) {
  if (!item) return { ...EMPTY_FORM }
  return {
    code: item.code || '',
    name: item.name || '',
    description: item.description || '',
    minLifetimeAmount: String(item.minLifetimeAmount ?? 0),
    earningAmountUnit: String(item.earningAmountUnit ?? 1000),
    earningPointsPerUnit: String(item.earningPointsPerUnit ?? 1),
    level: String(item.level ?? 1),
    status: item.status || 'ACTIVE',
  }
}

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function CustomerRankModal({ isOpen, mode = 'create', rankId, onCancel, onSubmitted }) {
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
  const expectedDetailKey = !isCreate && isOpen && rankId ? String(rankId) : ''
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
    if (!rankId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)

    ;(async () => {
      try {
        const data = await getCustomerRankById(rankId, { signal: controller.signal })
        if (cancelled) return
        setDetail(data)
        setForm(rankToForm(data))
        setLoadedDetailKey(String(rankId))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được hạng khách hàng')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, rankId, toast, onCancel])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly || submitting || loadingDetail) return

    const validationError = validateCustomerRankForm(form)
    if (validationError) return toast.error(validationError)

    const payload = buildCustomerRankWritePayload(form)

    try {
      setSubmitting(true)
      let data
      if (isEdit) {
        data = await updateCustomerRank(rankId, payload)
        toast.success(typeof data?.message === 'string' ? data.message : 'Cập nhật hạng thành công')
      } else {
        data = await createCustomerRank(payload)
        toast.success(typeof data?.message === 'string' ? data.message : 'Tạo hạng thành công')
      }
      onSubmitted?.(data, { isEdit })
    } catch (err) {
      toast.error(
        err?.message || (isEdit ? 'Cập nhật hạng thất bại' : 'Tạo hạng thất bại'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const title = isView ? 'Chi tiết hạng khách hàng' : isEdit ? 'Chỉnh sửa hạng' : 'Thêm hạng khách hàng'

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Đóng modal hạng khách hàng"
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
          <div className="min-h-[28rem]">
          <p className="text-sm text-slate-500 mb-4">Đang tải thông tin hạng...</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Mã hạng"
                name="code"
                value={form.code}
                onChange={handleChange}
                placeholder="SILVER"
                icon="badge"
                disabled={readOnly || isEdit}
                readOnly={readOnly || isEdit}
              />
              <Input
                label="Tên hạng"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Bạc"
                icon="military_tech"
                disabled={readOnly}
                readOnly={readOnly}
              />
            </div>

            <TextArea
              label="Mô tả"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Mô tả quyền lợi hạng..."
              disabled={readOnly}
              readOnly={readOnly}
              rows={3}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Ngưỡng chi tiêu tích lũy (VND)"
                name="minLifetimeAmount"
                type="number"
                min="0"
                step="1000"
                value={form.minLifetimeAmount}
                onChange={handleChange}
                icon="payments"
                disabled={readOnly}
                readOnly={readOnly}
              />
              <Input
                label="Cấp hạng (level)"
                name="level"
                type="number"
                min="1"
                step="1"
                value={form.level}
                onChange={handleChange}
                icon="stairs"
                disabled={readOnly}
                readOnly={readOnly}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Đơn vị tích điểm (VND)"
                name="earningAmountUnit"
                type="number"
                min="0"
                step="any"
                value={form.earningAmountUnit}
                onChange={handleChange}
                placeholder="1000"
                icon="loyalty"
                disabled={readOnly}
                readOnly={readOnly}
              />
              <Input
                label="Số điểm / đơn vị"
                name="earningPointsPerUnit"
                type="number"
                min="0.01"
                step="0.01"
                value={form.earningPointsPerUnit}
                onChange={handleChange}
                icon="stars"
                disabled={readOnly}
                readOnly={readOnly}
              />
            </div>

            {readOnly ? (
              <Input
                label="Trạng thái"
                name="statusView"
                value={
                  CUSTOMER_RANK_STATUS_OPTIONS.find((opt) => opt.value === form.status)?.label ||
                  form.status ||
                  '—'
                }
                onChange={() => {}}
                disabled
                readOnly
              />
            ) : (
              <CustomSelect
                label="Trạng thái"
                name="status"
                value={form.status}
                onChange={handleChange}
                options={CUSTOMER_RANK_STATUS_OPTIONS}
                icon="toggle_on"
              />
            )}

            {isView && detail ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <Input
                  label="Ngưỡng chi tiêu (hiển thị)"
                  name="minLifetimeAmountView"
                  value={formatLifetimePaidAmount(detail.minLifetimeAmount)}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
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
                  {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo hạng'}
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

export default CustomerRankModal
