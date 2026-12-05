import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Input, useToast } from '../../components'
import CinemaAuthLayout from '../../components/auth/CinemaAuthLayout'
import { forgotPassword } from '../../api/auth'

function ForgotPassword() {
  const toast = useToast()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    document.title = 'Quên mật khẩu - CinemaStar'
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const data = await forgotPassword({ email: email.trim() })
      toast.success(data?.message || 'Đã gửi mã OTP. Vui lòng nhập mã và mật khẩu mới.')
      navigate('/verify-otp')
    } catch (error) {
      setFormError(error.message || 'Không gửi được mã xác nhận.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CinemaAuthLayout
      title="Quên mật khẩu"
      description="Nhập email của tài khoản để nhận mã xác nhận."
      layout="compact"
    >
      <form className="cinema-auth-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <Input
          id="forgot-email"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setFormError('')
          }}
          placeholder="user@example.com"
          icon="mail"
          required
        />
        {formError && <p className="cinema-form-error" role="alert">{formError}</p>}
        <button type="submit" className="cinema-action" disabled={submitting}>
          {submitting ? 'Đang gửi mã…' : 'Gửi mã xác nhận'}
        </button>
      </form>
      <p className="cinema-auth-footer"><Link to="/login">Quay lại đăng nhập</Link></p>
    </CinemaAuthLayout>
  )
}

export default ForgotPassword
