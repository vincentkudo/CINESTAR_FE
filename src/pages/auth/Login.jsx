import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Input, useToast } from '../../components'
import CinemaAuthLayout from '../../components/auth/CinemaAuthLayout'
import { clearStoredAuth, login, redirectToGoogleLogin } from '../../api/auth'
import { getCurrentUser, USER_STORAGE_KEY } from '../../api/user'
import { getAuthCookieForForward } from '../../utils/authCookieStorage'
import { bookingReturnPath, resetAuthSessionRedirecting, saveGoogleBookingReturn } from '../../utils/authSession'

function Login() {
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const from = searchParams.get('from')
  const returnPath = bookingReturnPath(from)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [sessionCheck, setSessionCheck] = useState(() => (
    localStorage.getItem(USER_STORAGE_KEY) || getAuthCookieForForward() ? 'checking' : 'signed-out'
  ))

  useEffect(() => {
    resetAuthSessionRedirecting()
    document.title = 'Đăng nhập - CinemaStar'
  }, [])

  useEffect(() => {
    if (sessionCheck !== 'checking') return undefined
    const controller = new AbortController()
    getCurrentUser({ signal: controller.signal })
      .then((user) => {
        if (controller.signal.aborted) return
        if (user) {
          navigate(returnPath, { replace: true })
          return
        }
        clearStoredAuth()
        setSessionCheck('signed-out')
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error?.status === 401) {
          clearStoredAuth()
          setSessionCheck('signed-out')
        } else {
          setSessionCheck('failed')
        }
      })
    return () => controller.abort()
  }, [navigate, returnPath, sessionCheck])
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })

  useEffect(() => {
    const oauth = searchParams.get('oauth')
    const status = searchParams.get('status')
    const code = searchParams.get('code')
    if (oauth === 'google' && status === 'error') {
      const messages = {
        state_invalid: 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.',
        code_exchange_failed: 'Không thể xác thực với Google.',
        token_invalid: 'Token Google không hợp lệ.',
        email_conflict: 'Email đã được đăng ký bằng tài khoản khác.',
        login_failed: 'Đăng nhập Google thất bại.',
        profile_creation_failed: 'Không thể tạo hồ sơ người dùng.',
        oauth_denied: 'Bạn đã hủy đăng nhập Google.',
      }
      toast.error(messages[code] || 'Đăng nhập Google thất bại.')
    }
  }, [searchParams, toast])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((current) => ({ ...current, [name]: value }))
    setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const data = await login(formData.email, formData.password)
      toast.success(data?.message || 'Đăng nhập thành công!')
      navigate(returnPath, { replace: true })
    } catch (err) {
      setFormError(err.message || 'Đăng nhập thất bại.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleAuth = () => {
    saveGoogleBookingReturn(from)
    redirectToGoogleLogin()
  }

  if (sessionCheck !== 'signed-out') {
    return (
      <CinemaAuthLayout title="Kiểm tra phiên đăng nhập" layout="compact">
        {sessionCheck === 'checking' ? (
          <p role="status">Đang kiểm tra phiên đăng nhập…</p>
        ) : (
          <>
            <p role="alert">Chưa kiểm tra được phiên đăng nhập.</p>
            <button type="button" className="cinema-secondary-action" onClick={() => setSessionCheck('checking')}>
              Thử lại
            </button>
          </>
        )}
      </CinemaAuthLayout>
    )
  }

  return (
    <CinemaAuthLayout title="Đăng nhập" description="Truy cập tài khoản để đặt vé và xem vé của bạn.">
      <form className="cinema-auth-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <Input
          id="login-email"
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={formData.email}
          onChange={handleChange}
          placeholder="user@example.com"
          icon="person"
        />

        <div className="cinema-auth-password">
          <div>
            <label htmlFor="login-password" className="cinema-field-label">Mật khẩu</label>
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={formData.password}
            onChange={handleChange}
            placeholder="••••••••"
            icon="lock"
            showPasswordToggle
          />
        </div>

        {formError && <p className="cinema-form-error" role="alert">{formError}</p>}
        <button type="submit" className="cinema-action" disabled={submitting}>
          {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>

      <div className="cinema-auth-divider">hoặc</div>
      <button type="button" className="cinema-secondary-action cinema-google" disabled={submitting} onClick={handleGoogleAuth}>
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"></path>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z" fill="#EA4335"></path>
          </svg>
          Tiếp tục với Google
      </button>

      <p className="cinema-auth-footer">
        Bạn chưa có tài khoản?{' '}
        <Link to="/register">Đăng ký</Link>
      </p>
    </CinemaAuthLayout>
  )
}

export default Login
