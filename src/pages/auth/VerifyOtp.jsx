import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Input, useToast } from '../../components'
import CinemaAuthLayout from '../../components/auth/CinemaAuthLayout'
import { resendOtp, verifyOtp } from '../../api/auth'

const OTP_LEN = 6
const RESEND_INTERVAL_SEC = 60

function VerifyOtp() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const needPassword = Boolean(location.state?.needPassword ?? true)

  const [digits, setDigits] = useState(() => Array(OTP_LEN).fill(''))
  const [password, setPassword] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(RESEND_INTERVAL_SEC)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [formError, setFormError] = useState('')

  const inputRefs = useRef([])

  useEffect(() => {
    document.title = 'Xác nhận OTP - CinemaStar'
    inputRefs.current[0]?.focus()
  }, [])

  useEffect(() => {
    const t = setInterval(() => {
      setSecondsLeft((s) => (s <= 0 ? 0 : s - 1))
    }, 1000)
    return () => clearInterval(t)
  }, [])

  const setDigit = useCallback((index, value) => {
    const d = value.replace(/\D/g, '').slice(-1)
    setDigits((prev) => {
      const next = [...prev]
      next[index] = d
      return next
    })
    return d
  }, [])

  const handleDigitChange = (index, e) => {
    setFormError('')
    const value = e.target.value.replace(/\D/g, '')
    if (index === 0 && value.length > 1) {
      fillCode(value)
      return
    }
    const d = setDigit(index, e.target.value)
    if (d && index < OTP_LEN - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  function fillCode(value) {
    setDigits(Array.from({ length: OTP_LEN }, (_, index) => value[index] || ''))
    inputRefs.current[Math.min(value.length, OTP_LEN - 1)]?.focus()
  }

  const handleOtpPaste = (e) => {
    const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LEN)
    if (!code) return
    e.preventDefault()
    setFormError('')
    fillCode(code)
  }

  const handleResend = async () => {
    if (secondsLeft > 0 || resending || submitting) return
    setResending(true)
    try {
      const data = await resendOtp()
      toast.success(data?.message || 'Đã gửi lại mã OTP.')
      setFormError('')
      setSecondsLeft(RESEND_INTERVAL_SEC)
    } catch (err) {
      setFormError(err.message || 'Không thể gửi lại mã.')
    } finally {
      setResending(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting || resending) return
    const otp = digits.join('')
    if (otp.length !== OTP_LEN) {
      setFormError(`Vui lòng nhập đủ ${OTP_LEN} số mã OTP.`)
      inputRefs.current[digits.indexOf('')]?.focus()
      return
    }
    if (needPassword && !password.trim()) {
      setFormError('Vui lòng nhập mật khẩu mới.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      let data
      if (needPassword) {
        data = await verifyOtp({ otp, password })
      } else {
        data = await verifyOtp({ otp })
      }
      toast.success(
        data?.message ||
          (needPassword
            ? 'Đặt lại mật khẩu thành công!'
            : 'Xác nhận OTP thành công!')
      )
      navigate('/login')
    } catch (err) {
      setFormError(err.message || 'Mã OTP không đúng hoặc đã hết hạn.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CinemaAuthLayout
      title={needPassword ? 'Đặt lại mật khẩu' : 'Xác nhận OTP'}
      description={needPassword
        ? 'Nhập mã 6 số đã gửi qua email và chọn mật khẩu mới.'
        : 'Nhập mã 6 số đã gửi qua email để hoàn tất đăng ký.'}
      layout="compact"
    >
      <form className="cinema-auth-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <fieldset className="cinema-otp">
          <legend className="cinema-field-label">Mã OTP</legend>
          <div className="cinema-otp-grid" onPaste={handleOtpPaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => { inputRefs.current[index] = element }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={index === 0 ? OTP_LEN : 1}
                value={digit}
                onChange={(event) => handleDigitChange(index, event)}
                onKeyDown={(event) => handleDigitKeyDown(index, event)}
                aria-label={`Số ${index + 1} của mã OTP`}
                className="surface-input cinema-otp-digit"
              />
            ))}
          </div>
        </fieldset>
        {needPassword && (
          <Input
            id="otp-new-password"
            label="Mật khẩu mới"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
              setFormError('')
            }}
            icon="lock"
            showPasswordToggle
            required
          />
        )}
        {formError && <p className="cinema-form-error" role="alert">{formError}</p>}
        <button type="submit" className="cinema-action" disabled={submitting || resending}>
          {submitting ? 'Đang xác nhận…' : 'Xác nhận'}
        </button>
      </form>
      <button
        type="button"
        className="cinema-secondary-action"
        disabled={secondsLeft > 0 || resending || submitting}
        onClick={handleResend}
      >
        {resending ? 'Đang gửi…' : secondsLeft > 0 ? `Gửi lại mã (${secondsLeft}s)` : 'Gửi lại mã OTP'}
      </button>
      <p className="cinema-auth-footer"><Link to="/login">Quay lại đăng nhập</Link></p>
    </CinemaAuthLayout>
  )
}

export default VerifyOtp
