import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  Avatar,
  ConfirmModal,
  CustomerRankBadge,
  Icon,
  Input,
  CustomSelect,
  SearchableSelect,
  useToast,
} from '../../components'
import CinemaPage from '../../components/layout/CinemaPage'
import { getBanks } from '../../api/bank'
import {
  getCurrentUser,
  updateCustomerProfile,
  updateManagerProfile,
  updateStaffProfile,
} from '../../api/user'
import { formatGenderLabel, Gender } from '../../constants/genderMeta'
import { formatRoleLabel } from '../../constants/userRoleLabels'
import {
  formatLifetimePaidAmount,
  formatLoyaltyEarnRule,
} from '../../utils/customerRankDisplay'
import './userProfile.css'

function ProfileSection({ title, icon, children }) {
  return (
    <section className="cinema-panel profile-section">
      <h2><Icon name={icon} aria-hidden="true" />{title}</h2>
      {children}
    </section>
  )
}

function ProfileField({ label, value, wide = false }) {
  return (
    <div className={wide ? 'profile-field profile-field-wide' : 'profile-field'}>
      <dt className="profile-field-label">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem('currentUser')
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function formatDisplayDate(value) {
  if (value == null || value === '') return '—'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatBirth(value) {
  if (value == null || value === '') return '—'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('vi-VN')
}

function normalizeRole(role) {
  return String(role || '')
    .trim()
    .toUpperCase()
}

const GENDER_FORM_OPTIONS = [
  { value: Gender.MALE, label: 'Nam' },
  { value: Gender.FEMALE, label: 'Nữ' },
  { value: Gender.OTHER, label: 'Khác' },
]

function toDateInputValue(value) {
  if (value == null || value === '') return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function getProfileUpdateFn(roleKey) {
  const r = normalizeRole(roleKey)
  if (r === 'STAFF') return updateStaffProfile
  if (r === 'MANAGER') return updateManagerProfile
  if (r === 'ADMIN') return null
  return updateCustomerProfile
}

/** Chỉ quản lý có mục ngân hàng trên trang hồ sơ cá nhân. */
function needsBankFields(roleKey) {
  return normalizeRole(roleKey) === 'MANAGER'
}

const EMPTY_FORM = {
  name: '',
  email: '',
  dob: '',
  gender: Gender.MALE,
  phone: '',
  bankCode: '',
  accountNumber: '',
  accountName: '',
}

function buildFormDataFromUser(user) {
  if (!user) return { ...EMPTY_FORM }
  const birthRaw = user?.birthDate ?? user?.dateOfBirth ?? user?.dob
  return {
    name: String(user?.name || user?.fullName || '').trim(),
    email: String(user?.email || '').trim(),
    dob: toDateInputValue(birthRaw),
    gender: String(user?.gender || Gender.MALE).trim().toUpperCase() || Gender.MALE,
    phone: String(user?.phone || user?.phoneNumber || '').trim(),
    bankCode: String(user?.bankCode ?? '').trim(),
    accountNumber: String(user?.accountNumber ?? '').trim(),
    accountName: String(user?.accountName ?? '').trim(),
  }
}

function UserProfile() {
  const toast = useToast()
  const navigate = useNavigate()
  const [user, setUser] = useState(() => readStoredUser())
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({ ...EMPTY_FORM })
  const [showSaveConfirm, setShowSaveConfirm] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [banks, setBanks] = useState([])

  const showBankSection = needsBankFields(user?.role)

  useEffect(() => {
    if (!showBankSection) {
      setBanks([])
      return undefined
    }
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
  }, [showBankSection])

  const bankOptions = useMemo(
    () =>
      banks.map((bank) => ({
        value: bank.code,
        label: `${bank.shortName || bank.code} (${bank.name || bank.code})`,
      })),
    [banks],
  )

  const bankDisplayLabel = useMemo(() => {
    const code = String(user?.bankCode ?? '').trim()
    if (!code) return '—'
    const match = banks.find((b) => String(b.code) === code)
    if (!match) return code
    return `${match.shortName || match.code} (${match.name || match.code})`
  }, [banks, user?.bankCode])

  useEffect(() => {
    const onStorage = () => setUser(readStoredUser())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    ;(async () => {
      try {
        setLoading(true)
        const data = await getCurrentUser({ signal: ac.signal })
        if (!cancelled && data) {
          setUser(data)
        }
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return
        if (err?.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        toast.error(err?.message || 'Không tải được hồ sơ')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [navigate, toast])

  const role = normalizeRole(user?.role)
  const canEditProfile = role !== 'ADMIN'
  const isCustomerRole = role === 'CUSTOMER' || role === 'USER'

  const display = useMemo(() => {
    const name =
      String(user?.name || user?.fullName || '').trim() || 'Người dùng'
    const email = String(user?.email || '').trim() || '—'
    const phone = String(user?.phone || user?.phoneNumber || '').trim() || '—'
    const gender = formatGenderLabel(user?.gender)
    const birthRaw = user?.birthDate ?? user?.dateOfBirth ?? user?.dob
    const created =
      user?.timeCreated ?? user?.createdAt ?? user?.created_at
    const updated =
      user?.timeUpdated ?? user?.updatedAt ?? user?.updated_at
    const bankCode = String(user?.bankCode ?? '').trim()
    const accountNumber = String(user?.accountNumber ?? '').trim()
    const accountName = String(user?.accountName ?? '').trim()

    return {
      name,
      email,
      phone,
      gender,
      birth: formatBirth(birthRaw),
      created: formatDisplayDate(created),
      updated: formatDisplayDate(updated),
      roleLabel: formatRoleLabel(user?.role),
      avatarUrl: String(user?.avatarUrl || user?.avatar || user?.photoUrl || '').trim(),
      bankCode,
      accountNumber,
      accountName,
      hasBank: Boolean(bankCode && accountNumber),
    }
  }, [user])

  const syncFormFromUser = () => {
    if (!user) return
    setFormData(buildFormDataFromUser(user))
  }

  const isProfileDirty = useMemo(() => {
    if (!editing || !user) return false
    const b = buildFormDataFromUser(user)
    const baseDirty =
      formData.name.trim() !== b.name ||
      formData.email.trim() !== b.email ||
      (formData.dob || '') !== (b.dob || '') ||
      formData.gender !== b.gender ||
      formData.phone.trim() !== b.phone
    if (!needsBankFields(user?.role)) return baseDirty
    return (
      baseDirty ||
      formData.bankCode.trim() !== b.bankCode ||
      formData.accountNumber.trim() !== b.accountNumber ||
      formData.accountName.trim() !== b.accountName
    )
  }, [editing, user, formData])

  const startEditing = () => {
    if (!user || !canEditProfile) return
    syncFormFromUser()
    setEditing(true)
  }

  useEffect(() => {
    if (normalizeRole(user?.role) !== 'ADMIN') return
    setEditing(false)
    setShowSaveConfirm(false)
    setShowCancelConfirm(false)
  }, [user?.role])

  const cancelEditing = () => {
    if (saving) return
    syncFormFromUser()
    setEditing(false)
    setShowCancelConfirm(false)
  }

  const requestCancelEdit = () => {
    if (saving || !canEditProfile) return
    if (isProfileDirty) {
      setShowCancelConfirm(true)
      return
    }
    cancelEditing()
  }

  const requestSaveProfile = () => {
    if (!user || saving || !canEditProfile) return
    const name = formData.name.trim()
    const email = formData.email.trim()
    if (!name) {
      toast.error('Vui lòng nhập họ và tên')
      return
    }
    if (!email) {
      toast.error('Vui lòng nhập email')
      return
    }
    setShowSaveConfirm(true)
  }

  const handleFormChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const performSaveProfile = async () => {
    if (!user || saving) return
    if (normalizeRole(user?.role) === 'ADMIN') {
      toast.error('Quản trị viên không thể chỉnh sửa hồ sơ tại đây.')
      setShowSaveConfirm(false)
      return
    }
    const name = formData.name.trim()
    const email = formData.email.trim()
    if (!name) {
      toast.error('Vui lòng nhập họ và tên')
      setShowSaveConfirm(false)
      return
    }
    if (!email) {
      toast.error('Vui lòng nhập email')
      setShowSaveConfirm(false)
      return
    }

    const basePayload = {
      name,
      email,
      dob: formData.dob.trim() || undefined,
      gender: formData.gender,
      phone: formData.phone.trim(),
    }

    let payload = basePayload
    if (needsBankFields(user?.role)) {
      payload = {
        ...basePayload,
        bankCode: formData.bankCode.trim(),
        accountNumber: formData.accountNumber.trim(),
        accountName: formData.accountName.trim(),
      }
    }

    try {
      setSaving(true)
      const updateFn = getProfileUpdateFn(user?.role)
      if (!updateFn) {
        toast.error('Không thể cập nhật hồ sơ cho vai trò này.')
        setShowSaveConfirm(false)
        return
      }
      const data = await updateFn(payload)
      setUser({ ...user, ...payload, dob: payload.dob ?? user.dob })
      const fresh = await getCurrentUser().catch(() => null)
      if (fresh) setUser(fresh)
      toast.success(
        typeof data?.message === 'string'
          ? data.message
          : 'Cập nhật hồ sơ thành công',
      )
      setShowSaveConfirm(false)
      setEditing(false)
    } catch (err) {
      toast.error(err?.message || 'Không thể cập nhật hồ sơ')
    } finally {
      setSaving(false)
    }
  }

  if (loading && !user) {
    return (
      <CinemaPage showLoginButton={false}>
        <main id="cinema-content" className="cinema-content profile-page" tabIndex={-1}>
          <p className="cinema-muted" role="status">Đang tải hồ sơ…</p>
        </main>
      </CinemaPage>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <CinemaPage showLoginButton={false}>
      <main id="cinema-content" className="cinema-content profile-page" tabIndex={-1}>
        <nav aria-label="Đường dẫn" className="profile-breadcrumb">
          <Link to="/">Trang chủ</Link>
          <Icon name="chevron_right" aria-hidden="true" />
          <span aria-current="page">Hồ sơ</span>
        </nav>
        <header className="profile-heading">
          <h1 className="cinema-page-title">Hồ sơ của tôi</h1>
          {canEditProfile && (
            <div className="profile-actions">
              {editing ? (
                <>
                  <button type="button" className="cinema-secondary-action" disabled={saving} onClick={requestCancelEdit}>
                    Hủy
                  </button>
                  <button type="button" className="cinema-action" disabled={saving} onClick={requestSaveProfile}>
                    {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                  </button>
                </>
              ) : (
                <button type="button" className="cinema-action" onClick={startEditing}>
                  <Icon name="edit" aria-hidden="true" />
                  Chỉnh sửa hồ sơ
                </button>
              )}
            </div>
          )}
        </header>
        {loading && <p className="profile-loading cinema-muted" role="status">Đang đồng bộ hồ sơ…</p>}

        <div className="profile-layout">
          <div className="profile-stack">
            <section className="cinema-panel profile-identity" aria-label="Tóm tắt hồ sơ">
              <Avatar
                name={display.name}
                src={display.avatarUrl}
                asLink={false}
                className="size-14 shrink-0 text-xl"
              />
              <div className="profile-identity-copy">
                <h2>{editing ? formData.name.trim() || display.name : display.name}</h2>
                <p>{display.roleLabel}</p>
              </div>
            </section>
            {isCustomerRole && (
              <ProfileSection title="Điểm thưởng" icon="loyalty">
                <p className="profile-points">
                  <strong>{Number(user?.loyaltyPoints || 0).toLocaleString('vi-VN')}</strong> điểm
                </p>
                {user?.customerRank && (
                  <div className="profile-membership">
                    <p className="profile-field-label">Hạng thành viên</p>
                    <CustomerRankBadge rank={user.customerRank} showCode />
                    {user.customerRank.level != null && (
                      <p className="cinema-muted">Cấp {user.customerRank.level}</p>
                    )}
                  </div>
                )}
                {user?.lifetimePaidAmount != null && (
                  <p className="profile-loyalty-note">
                    Tổng chi tiêu <strong>{formatLifetimePaidAmount(user.lifetimePaidAmount)}</strong>
                  </p>
                )}
                <p className="profile-loyalty-note">
                  1 điểm = 1đ giảm giá khi đặt vé · {formatLoyaltyEarnRule(user?.customerRank)}
                </p>
              </ProfileSection>
            )}
          </div>

          <div className="profile-stack">
            <ProfileSection title="Thông tin cá nhân" icon="person">
              {editing ? (
                <div className="profile-field-grid">
                  <Input label="Họ và tên" name="name" value={formData.name} onChange={handleFormChange} />
                  <Input label="Ngày sinh" name="dob" type="date" value={formData.dob} onChange={handleFormChange} />
                  <CustomSelect
                    label="Giới tính"
                    name="gender"
                    value={formData.gender}
                    onChange={handleFormChange}
                    placeholder="Chọn giới tính"
                    options={GENDER_FORM_OPTIONS}
                  />
                  <Input label="Số điện thoại" name="phone" type="tel" value={formData.phone} onChange={handleFormChange} />
                </div>
              ) : (
                <dl className="profile-field-grid">
                  <ProfileField label="Họ và tên" value={display.name} />
                  <ProfileField label="Ngày sinh" value={display.birth} />
                  <ProfileField label="Giới tính" value={display.gender} />
                  <ProfileField label="Số điện thoại" value={display.phone} />
                </dl>
              )}
            </ProfileSection>

            <ProfileSection title="Chi tiết tài khoản" icon="settings_account_box">
              {editing ? (
                <Input label="Email" name="email" type="email" value={formData.email} onChange={handleFormChange} />
              ) : null}
              <dl className="profile-field-grid">
                {!editing && <ProfileField label="Email" value={display.email} wide />}
                <ProfileField label="Ngày tạo" value={display.created} />
                <ProfileField label="Ngày cập nhật" value={display.updated} />
              </dl>
            </ProfileSection>

            {showBankSection && (
              <ProfileSection title="Thông tin ngân hàng" icon="account_balance">
                {editing ? (
                  <div className="profile-field-grid">
                    <div className="profile-field-wide">
                      <SearchableSelect
                        label="Ngân hàng"
                        name="bankCode"
                        value={formData.bankCode}
                        onChange={handleFormChange}
                        placeholder="Ngân hàng"
                        searchPlaceholder="Tìm ngân hàng"
                        options={bankOptions}
                      />
                    </div>
                    <Input label="Số tài khoản" name="accountNumber" value={formData.accountNumber} onChange={handleFormChange} />
                    <Input label="Chủ tài khoản" name="accountName" value={formData.accountName} onChange={handleFormChange} />
                  </div>
                ) : display.hasBank ? (
                  <dl className="profile-field-grid">
                    <ProfileField label="Ngân hàng" value={bankDisplayLabel} wide />
                    <ProfileField label="Số tài khoản" value={display.accountNumber} />
                    <ProfileField label="Chủ tài khoản" value={display.accountName || '—'} />
                  </dl>
                ) : (
                  <p className="cinema-muted text-sm">Chưa có thông tin ngân hàng.</p>
                )}
              </ProfileSection>
            )}
          </div>
        </div>
      </main>

      <ConfirmModal
        isOpen={showSaveConfirm}
        title="Lưu thay đổi hồ sơ"
        message="Bạn có chắc muốn lưu các thay đổi thông tin hồ sơ không?"
        onConfirm={performSaveProfile}
        onCancel={() => setShowSaveConfirm(false)}
        disableConfirm={saving}
      />
      <ConfirmModal
        isOpen={showCancelConfirm}
        title="Hủy chỉnh sửa"
        message="Các thay đổi chưa được lưu sẽ bị mất. Bạn có muốn hủy chỉnh sửa không?"
        onConfirm={cancelEditing}
        onCancel={() => setShowCancelConfirm(false)}
        confirmVariant="primary"
      />
    </CinemaPage>
  )
}

export default UserProfile
