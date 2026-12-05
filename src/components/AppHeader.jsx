import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { logout, clearStoredAuth } from '../api/auth'
import { Icon, Text, Button, Avatar, useToast } from '.'
import { isCustomerRole } from '../constants/userRoleLabels'

function readCurrentUserFromStorage() {
  try {
    const raw = localStorage.getItem('currentUser')
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function readRolesFromStorage() {
  const user = readCurrentUserFromStorage()
  const roleValue = user?.role
  if (Array.isArray(roleValue)) {
    return roleValue.map((r) => String(r).trim().toUpperCase()).filter(Boolean)
  }
  if (!roleValue) return []
  return String(roleValue)
    .split(/[,\s]+/)
    .map((r) => r.trim().toUpperCase())
    .filter(Boolean)
}

function AppHeader({ showLoginButton = true, cinemaTheme }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const currentUser = readCurrentUserFromStorage()
  const hasCurrentUser = Boolean(currentUser)
  const shouldShowLoginButton = showLoginButton && !hasCurrentUser
  const currentUserName = String(currentUser?.name || '').trim()
  const roles = readRolesFromStorage()
  const showMyBookings = hasCurrentUser && isCustomerRole()
  const canAccessManagement =
    roles.includes('ADMIN') || roles.includes('MANAGER') || roles.includes('STAFF')
  const managementPath = roles.includes('ADMIN')
    ? '/management/movies'
    : roles.includes('MANAGER') || roles.includes('STAFF')
      ? '/management/halls'
      : '/'
  const themeActionLabel = cinemaTheme?.value === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  const handleLogout = async () => {
    if (loggingOut) return
    try {
      setLoggingOut(true)
      await logout()
      clearStoredAuth()
      toast.success('Đăng xuất thành công')
      navigate('/login')
    } catch (err) {
      toast.error(err?.message || 'Không thể đăng xuất')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className={`sticky top-0 z-50 border-b border-slate-300/70 bg-white/95 shadow-sm backdrop-blur dark:border-primary/20 dark:bg-background-dark/95 ${cinemaTheme ? 'cinema-header' : ''}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={cinemaTheme ? 'cinema-header-inner' : 'flex items-center justify-between h-20'}>
          <div className="flex items-center gap-12">
            <Link className={cinemaTheme ? 'cinema-wordmark' : 'flex items-center gap-3 text-primary'} to="/movies">
              {!cinemaTheme && <Icon name="movie_filter" className="text-4xl font-bold" />}
              <Text
                variant="h2"
                className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Cinema<span className={cinemaTheme ? 'cinema-wordmark-accent' : ''}>Star</span>
              </Text>
            </Link>
            <nav className={cinemaTheme ? 'cinema-nav' : 'hidden md:flex items-center gap-8'} aria-label="Điều hướng chính">
              <NavLink className="text-sm font-semibold text-slate-700 transition-colors hover:text-primary dark:text-slate-300" to="/movies">
                Phim
              </NavLink>
              {showMyBookings ? (
                <Link className="text-sm font-semibold text-slate-700 transition-colors hover:text-primary dark:text-slate-300" to="/bookings">
                  Vé của tôi
                </Link>
              ) : null}
              {canAccessManagement ? (
                <Link
                  className="text-sm font-semibold text-slate-700 transition-colors hover:text-primary dark:text-slate-300"
                  to={managementPath}
                >
                  Quản lý
                </Link>
              ) : null}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {cinemaTheme && (
              <button type="button" className="cinema-theme-toggle" onClick={cinemaTheme.onToggle} aria-label={themeActionLabel} title={themeActionLabel}>
                <Icon name={cinemaTheme.value === 'dark' ? 'light_mode' : 'dark_mode'} aria-hidden="true" />
              </button>
            )}
            {shouldShowLoginButton ? (
              cinemaTheme ? <Link to="/login" className="cinema-action cinema-login">Đăng nhập</Link> : <Link to="/login">
                <Button
                  variant="primary"
                  size="sm"
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-full"
                >
                  <Icon name="login" className="text-lg" />
                  <span className="text-sm font-semibold">Đăng nhập</span>
                </Button>
              </Link>
            ) : null}

            {hasCurrentUser && cinemaTheme ? (
              <>
                <Link to="/profile" aria-label="Hồ sơ của tôi"><Avatar name={currentUserName} /></Link>
                <button
                  type="button"
                  className="cinema-sign-out"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label={loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
                >
                  <Icon name="logout" aria-hidden="true" />
                  <span>{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
                </button>
              </>
            ) : hasCurrentUser ? (
              <>
                <Avatar name={currentUserName} />
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex items-center justify-center p-1 bg-transparent border-none shadow-none hover:bg-transparent"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  title={loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
                >
                  <Icon name="logout" className="text-lg" />
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  )
}

export default AppHeader

