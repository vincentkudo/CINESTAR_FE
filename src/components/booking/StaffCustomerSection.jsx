import { useState } from 'react'
import { getCustomerByPhone, getUserById } from '../../api/user'
import Icon from '../Icon'
import Input from '../Input'
import { useToast } from '../useToast'

const EMPTY_CUSTOMER = {
  fullName: '',
  email: '',
  phone: '',
}

function StaffCustomerSection({
  customerInfo,
  onCustomerInfoChange,
  onCustomerIdChange,
  disabled = false,
}) {
  const toast = useToast()
  const [lookupPhone, setLookupPhone] = useState(() => customerInfo?.phone || '')
  const [lookingUp, setLookingUp] = useState(false)

  const handleLookup = async () => {
    const phone = lookupPhone.trim()
    if (!phone) {
      toast.error('Vui lòng nhập số điện thoại để tra cứu')
      return
    }

    setLookingUp(true)
    try {
      const basic = await getCustomerByPhone(phone)
      let email = ''
      try {
        const profile = await getUserById(basic.id)
        email = String(profile?.email || '').trim()
      } catch {
        email = ''
      }
      onCustomerIdChange?.(basic.id)
      onCustomerInfoChange?.({
        fullName: String(basic.name || '').trim(),
        email,
        phone: String(basic.phone || phone).trim(),
      })
      toast.success('Đã tìm thấy khách hàng')
    } catch (e) {
      onCustomerIdChange?.(null)
      onCustomerInfoChange?.({
        ...EMPTY_CUSTOMER,
        phone,
      })
      toast.info(e?.message || 'Chưa có tài khoản — vui lòng nhập thông tin khách mới')
    } finally {
      setLookingUp(false)
    }
  }

  const updateField = (field, value) => {
    onCustomerIdChange?.(null)
    onCustomerInfoChange?.({
      ...customerInfo,
      [field]: value,
    })
  }

  return (
    <section className="cinema-panel cinema-step-panel" aria-labelledby="staff-customer-title">
      <h2 id="staff-customer-title" className="cinema-section-title">Thông tin khách hàng</h2>
      <p className="cinema-muted">Tra cứu theo số điện thoại hoặc nhập thông tin khách mới.</p>
      <div className="cinema-box-note">
        <div className="cinema-inline-input">
          <Input
            id="staffLookupPhone"
            label="Tra cứu theo số điện thoại"
            type="tel"
            value={lookupPhone}
            onChange={(e) => setLookupPhone(e.target.value)}
            placeholder="0901234567"
            icon="phone"
            disabled={disabled || lookingUp}
          />
          <button
            type="button"
            className="cinema-secondary-action"
            disabled={disabled || lookingUp || !lookupPhone.trim()}
            onClick={handleLookup}
          >
            <Icon name="search" aria-hidden="true" />
            {lookingUp ? 'Đang tra…' : 'Tra cứu'}
          </button>
        </div>
      </div>

      <div className="cinema-checkout-fields">
        <Input
          id="staff-customer-name"
          label="Họ và tên"
          value={customerInfo.fullName}
          onChange={(e) => updateField('fullName', e.target.value)}
          placeholder="Nguyen Van A"
          icon="person"
          disabled={disabled}
        />
        <Input
          id="staff-customer-email"
          label="Email"
          type="email"
          value={customerInfo.email}
          onChange={(e) => updateField('email', e.target.value)}
          placeholder="email@example.com"
          icon="mail"
          disabled={disabled}
        />
        <Input
          id="staff-customer-phone"
          label="Số điện thoại"
          type="tel"
          value={customerInfo.phone}
          onChange={(e) => updateField('phone', e.target.value)}
          placeholder="0900000000"
          icon="phone"
          disabled={disabled}
        />
      </div>
    </section>
  )
}

export default StaffCustomerSection
