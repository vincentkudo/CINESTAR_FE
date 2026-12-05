import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Input, useToast } from '../../components'
import CinemaAuthLayout from '../../components/auth/CinemaAuthLayout'
import { register, toRegisterPayload } from '../../api/auth'
import { REGISTER_GENDER_OPTIONS } from '../../constants/genderMeta'

function Register() {
  const toast = useToast()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    dateOfBirth: '',
    gender: '',
    terms: false,
  })

  useEffect(() => {
    document.title = 'Đăng ký - CinemaStar'
  }, [])

  function handleChange(event) {
    const { name, value, type, checked } = event.target
    setFormData((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const data = await register(toRegisterPayload(formData))
      toast.success(data?.message || 'Đăng ký thành công. Vui lòng nhập mã OTP đã gửi tới email.')
      navigate('/verify-otp', { state: { needPassword: false } })
    } catch (error) {
      setFormError(error.message || 'Đăng ký thất bại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CinemaAuthLayout
      title="Tạo tài khoản"
      description="Đăng ký để đặt vé và theo dõi vé của bạn."
      layout="wide"
    >
      <form className="cinema-auth-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <div className="cinema-auth-fields">
          <Input id="register-name" label="Họ và tên" name="fullName" autoComplete="name"
            value={formData.fullName} onChange={handleChange} placeholder="Nguyễn Văn A" required />
          <Input id="register-phone" label="Số điện thoại" name="phone" type="tel" autoComplete="tel"
            value={formData.phone} onChange={handleChange} placeholder="0901234567" required />

          <div className="cinema-auth-field-wide">
            <Input id="register-email" label="Email" name="email" type="email" autoComplete="email"
              value={formData.email} onChange={handleChange} placeholder="email@example.com" required />
          </div>
          <div className="cinema-auth-field-wide">
            <Input id="register-password" label="Mật khẩu" name="password" type="password" autoComplete="new-password"
              value={formData.password} onChange={handleChange} showPasswordToggle required />
          </div>

          <Input id="register-birthday" label="Ngày sinh" name="dateOfBirth" type="date" autoComplete="bday"
            value={formData.dateOfBirth} onChange={handleChange} required />
          <div className="space-y-2">
            <label className="cinema-field-label" htmlFor="register-gender">Giới tính</label>
            <select
              id="register-gender"
              className="surface-input cinema-auth-select"
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              required
            >
              <option value="" disabled>Chọn giới tính</option>
              {REGISTER_GENDER_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>

        <label className="cinema-check cinema-auth-terms">
          <input type="checkbox" name="terms" checked={formData.terms} onChange={handleChange} required />
          <span>Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật của CinemaStar.</span>
        </label>
        {formError && <p className="cinema-form-error" role="alert">{formError}</p>}
        <button type="submit" className="cinema-action" disabled={submitting}>
          {submitting ? 'Đang tạo tài khoản…' : 'Đăng ký'}
        </button>
      </form>
      <p className="cinema-auth-footer">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
    </CinemaAuthLayout>
  )
}

export default Register
