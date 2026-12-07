import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'
import CustomerRankBadge from '../customer-rank/CustomerRankBadge'
import CustomSelect from '../CustomSelect'
import Icon from '../Icon'
import Input from '../Input'
import SearchableSelect from '../SearchableSelect'
import Text from '../Text'
import { useToast } from '../useToast'
import { getBanks } from '../../api/bank'
import { registerManager, registerStaff } from '../../api/auth'
import { getUserById, updateManagedUserProfile } from '../../api/user'
import { Gender, formatGenderLabel } from '../../constants/genderMeta'
import {
  buildManagedRegisterPayload,
  buildManagedUpdatePayload,
  validateManagedUserForm,
} from '../../utils/userManagementPayload'
import { readCurrentUserRole, USER_ROLE_LABEL_VI } from '../../constants/userRoleLabels'
import {
  formatLifetimePaidAmount,
} from '../../utils/customerRankDisplay'
import {
  MANAGED_USER_ROLES,
  needsBankFieldsForRole,
} from '../../constants/userManagementOptions'

const GENDER_OPTIONS = [
  { value: Gender.MALE, label: 'Nam' },
  { value: Gender.FEMALE, label: 'Nữ' },
  { value: Gender.OTHER, label: 'Khác' },
]

export const USER_MODAL_MODES = {
  CREATE: 'create',
  EDIT: 'edit',
  VIEW: 'view',
}

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  phone: '',
  dob: '',
  gender: Gender.MALE,
  bankCode: '',
  accountNumber: '',
  accountName: '',
}

function userToForm(user) {
  if (!user) return { ...EMPTY_FORM }
  const dobRaw = user.dob ?? user.dateOfBirth ?? user.birthDate
  let dob = ''
  if (dobRaw) {
    const raw = String(dobRaw)
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      dob = raw.slice(0, 10)
    } else {
      const d = new Date(dobRaw)
      if (!Number.isNaN(d.getTime())) dob = d.toISOString().slice(0, 10)
    }
  }
  return {
    name: user.name || '',
    email: user.email || '',
    password: '',
    phone: user.phone || '',
    dob,
    gender: String(user.gender || Gender.MALE).trim().toUpperCase() || Gender.MALE,
    bankCode: user.bankCode || '',
    accountNumber: user.accountNumber || '',
    accountName: user.accountName || '',
  }
}

function UserModal({
  isOpen,
  mode = USER_MODAL_MODES.CREATE,
  managedRole = MANAGED_USER_ROLES.STAFF,
  userId,
  onCancel,
  onSubmitted,
}) {
  const toast = useToast()
  const isCreate = mode === USER_MODAL_MODES.CREATE
  const isEdit = mode === USER_MODAL_MODES.EDIT
  const isView = mode === USER_MODAL_MODES.VIEW
  const readOnly = isView
  const showBank = needsBankFieldsForRole(managedRole)
  const canEditCccd = isEdit && managedRole === MANAGED_USER_ROLES.STAFF && readCurrentUserRole() === 'ADMIN'
  const roleLabel = USER_ROLE_LABEL_VI[managedRole] || managedRole

  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [loadedDetailKey, setLoadedDetailKey] = useState('')
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [submitting, setSubmitting] = useState(false)
  const [banks, setBanks] = useState([])
  const expectedDetailKey = !isCreate && isOpen && userId ? String(userId) : ''
  const detailReady = isCreate || (expectedDetailKey && loadedDetailKey === expectedDetailKey)
  const shouldShowLoading = isOpen && !isCreate && (!detailReady || loadingDetail)

  useEffect(() => {
    if (!isOpen || !showBank) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const list = await getBanks()
        if (!cancelled) setBanks(list || [])
      } catch {
        if (!cancelled) setBanks([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isOpen, showBank])

  useEffect(() => {
    if (!isOpen) return undefined
    if (isCreate) {
      setDetail(null)
      setLoadedDetailKey('')
      setForm({ ...EMPTY_FORM })
      setSubmitting(false)
      return undefined
    }
    if (!userId) return undefined

    const controller = new AbortController()
    let cancelled = false
    setLoadedDetailKey('')
    setLoadingDetail(true)

    ;(async () => {
      try {
        const data = await getUserById(userId, { signal: controller.signal })
        if (cancelled) return
          setDetail(data)
          setForm(userToForm(data))
          setLoadedDetailKey(String(userId))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được thông tin người dùng')
        onCancel?.()
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isOpen, isCreate, userId, toast, onCancel])

  const handleChange = (e) => {
    if (readOnly) return
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (readOnly || submitting || loadingDetail) return

    const validationError = validateManagedUserForm(form, { isCreate, showBank })
    if (validationError) return toast.error(validationError)

    if (isCreate) {
      const payload = buildManagedRegisterPayload(form, managedRole)

      try {
        setSubmitting(true)
        let data
        if (managedRole === MANAGED_USER_ROLES.MANAGER) {
          data = await registerManager(payload)
        } else {
          data = await registerStaff(payload)
        }
        toast.success(data?.message || `Tạo ${roleLabel.toLowerCase()} thành công`)
        onSubmitted?.(data)
      } catch (err) {
        toast.error(err?.message || 'Tạo tài khoản thất bại')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!isEdit || !userId) return

    const payload = buildManagedUpdatePayload(form, managedRole)
    if (canEditCccd && form.cccdLastFive !== undefined) {
      if (form.cccdLastFive && !/^[0-9]{5}$/.test(form.cccdLastFive)) {
        return toast.error('Nhập đúng 5 số cuối CCCD')
      }
      payload.cccdLastFive = form.cccdLastFive
    }

    try {
      setSubmitting(true)
      const data = await updateManagedUserProfile(managedRole, userId, payload)
      toast.success(data?.message || `Cập nhật ${roleLabel.toLowerCase()} thành công`)
      onSubmitted?.(data)
    } catch (err) {
      toast.error(err?.message || 'Cập nhật thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const title = isView
    ? `Chi tiết ${roleLabel.toLowerCase()}`
    : isEdit
      ? `Chỉnh sửa ${roleLabel.toLowerCase()}`
      : `Tạo ${roleLabel.toLowerCase()} mới`

  const bankOptions = banks.map((bank) => ({
    value: bank.code,
    label: `${bank.shortName || bank.code} (${bank.name || bank.code})`,
  }))

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Đóng"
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
          <p className="text-sm text-slate-500 mb-4">Đang tải thông tin...</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Họ và tên"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Nguyễn Văn A"
                icon="person"
                disabled={readOnly}
                readOnly={readOnly}
              />
              <Input
                label="Số điện thoại"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="0901234567"
                icon="call"
                disabled={readOnly}
                readOnly={readOnly}
              />
            </div>

            <Input
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="email@example.com"
              icon="mail"
              disabled={readOnly}
              readOnly={readOnly}
            />

            {isCreate || isEdit ? (
              <div className="space-y-1">
                <Input
                  label={isCreate ? 'Mật khẩu' : 'Mật khẩu mới'}
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder={isCreate ? '••••••••' : 'Để trống nếu không đổi'}
                  icon="lock"
                  showPasswordToggle
                  disabled={readOnly}
                  readOnly={readOnly}
                />
                {!readOnly ? (
                  <p className="text-xs text-slate-500 ml-1">
                    {isCreate
                      ? '8–32 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (@$!%*?&)'
                      : 'Chỉ nhập khi muốn đặt lại mật khẩu cho người dùng'}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 ml-1">
                  Ngày sinh
                </label>
                <input
                  name="dob"
                  type="date"
                  value={form.dob}
                  onChange={handleChange}
                  disabled={readOnly}
                  readOnly={readOnly}
                  className="w-full rounded-lg border border-slate-200 dark:border-primary/20 bg-white dark:bg-slate-900/50 px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-60"
                />
              </div>
              {!readOnly ? (
                <CustomSelect
                  label="Giới tính"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  options={GENDER_OPTIONS}
                  icon="wc"
                />
              ) : (
                <Input
                  label="Giới tính"
                  name="genderView"
                  value={formatGenderLabel(form.gender)}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
              )}
            </div>

            {canEditCccd && (
              <div className="space-y-2">
                <Input
                  id="staff-cccd-last-five"
                  label="5 số cuối CCCD"
                  name="cccdLastFive"
                  value={form.cccdLastFive ?? ''}
                  onChange={handleChange}
                  placeholder={detail?.maskedCccd || 'Nhập 5 số cuối'}
                  inputMode="numeric"
                  autoComplete="off"
                />
                {detail?.maskedCccd && form.cccdLastFive !== '' && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => {
                    setForm((prev) => ({ ...prev, cccdLastFive: '' }))
                  }}>
                    Xóa 5 số cuối khi lưu
                  </Button>
                )}
                {detail?.maskedCccd && form.cccdLastFive === '' && (
                  <p role="status" className="text-sm">Sẽ xóa 5 số cuối khi lưu.</p>
                )}
              </div>
            )}

            {showBank ? (
              <>
              {!readOnly ? (
                  <SearchableSelect
                    label="Ngân hàng"
                    name="bankCode"
                    value={form.bankCode}
                    onChange={handleChange}
                    icon="account_balance"
                    placeholder="Chọn ngân hàng"
                    searchPlaceholder="Tìm ngân hàng"
                    options={bankOptions}
                  />
                ) : (
                  <Input
                    label="Mã ngân hàng"
                    name="bankCodeView"
                    value={form.bankCode || '—'}
                    onChange={() => {}}
                    disabled
                    readOnly
                  />
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Số tài khoản"
                    name="accountNumber"
                    value={form.accountNumber}
                    onChange={handleChange}
                    placeholder="Số tài khoản"
                    icon="vignette"
                    disabled={readOnly}
                    readOnly={readOnly}
                  />
                  <Input
                    label="Tên chủ tài khoản"
                    name="accountName"
                    value={form.accountName}
                    onChange={handleChange}
                    placeholder="NGUYEN VAN A"
                    icon="badge"
                    disabled={readOnly}
                    readOnly={readOnly}
                  />
                </div>
              </>
            ) : null}

            {isView && managedRole === MANAGED_USER_ROLES.CUSTOMER && detail ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-primary/20 bg-slate-50/80 dark:bg-slate-900/30 p-4">
                <div className="space-y-2 md:col-span-2">
                  <label className="ml-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Hạng khách hàng
                  </label>
                  <CustomerRankBadge rank={detail.customerRank} size="md" showCode />
                </div>
                <Input
                  label="Điểm thưởng"
                  name="loyaltyPointsView"
                  value={Number(detail.loyaltyPoints ?? 0).toLocaleString('vi-VN')}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
                <Input
                  label="Tổng chi tiêu"
                  name="lifetimePaidAmountView"
                  value={formatLifetimePaidAmount(detail.lifetimePaidAmount)}
                  onChange={() => {}}
                  disabled
                  readOnly
                />
              </div>
            ) : null}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
                {readOnly ? 'Đóng' : 'Hủy'}
              </Button>
              {!readOnly ? (
                <Button type="submit" variant="primary" disabled={submitting || loadingDetail}>
                  {submitting
                    ? isEdit
                      ? 'Đang lưu...'
                      : 'Đang tạo...'
                    : isEdit
                      ? 'Lưu thay đổi'
                      : 'Tạo tài khoản'}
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

export default UserModal
