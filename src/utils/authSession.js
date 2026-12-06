import { AUTH_COOKIE_STORAGE_KEY } from './authCookieStorage'
import { notifyChatUserChanged } from './chatMessageStorage'
import { isCustomerRole, managementHomePath, readCurrentUserRole } from '../constants/userRoleLabels'

const USER_STORAGE_KEY = 'currentUser'
const BOOKING_PATH = '/booking/showtimes'
const GOOGLE_RETURN_KEY = 'cinemastar:google-booking-return'

const AUTH_PUBLIC_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/verify-otp',
  '/auth/callback',
])

let authSessionRedirecting = false

export function isAuthSessionRedirecting() {
  return authSessionRedirecting
}

export function resetAuthSessionRedirecting() {
  authSessionRedirecting = false
}

export function bookingSignInLink(bookingPath) {
  return `/login?from=${encodeURIComponent(bookingPath)}`
}

function bookingReturnPath(from) {
  if (!from?.startsWith(`${BOOKING_PATH}?`)) return '/movies'
  const filmId = new URLSearchParams(from.slice(BOOKING_PATH.length + 1)).get('filmId')
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(filmId ?? '')) return '/movies'
  return `${BOOKING_PATH}?filmId=${filmId}`
}

export function postSignInPath(from, role = readCurrentUserRole()) {
  const path = bookingReturnPath(from)
  if (path === '/movies' || !role) return '/movies'
  return isCustomerRole(role) ? path : managementHomePath(role)
}

export function saveGoogleBookingReturn(from) {
  sessionStorage.setItem(GOOGLE_RETURN_KEY, bookingReturnPath(from))
}

export function takeGoogleBookingReturn(role) {
  const from = sessionStorage.getItem(GOOGLE_RETURN_KEY)
  sessionStorage.removeItem(GOOGLE_RETURN_KEY)
  return postSignInPath(from, role)
}

export function isAuthSessionExpiredError(err) {
  return err?.authSessionExpired === true
}

function clearLocalAuthState() {
  localStorage.removeItem(USER_STORAGE_KEY)
  localStorage.removeItem(AUTH_COOKIE_STORAGE_KEY)
  notifyChatUserChanged()
}

/** Refresh token hết hạn / thất bại — về login, không toast. */
export function redirectToLoginOnAuthFailure() {
  if (typeof window === 'undefined') return
  if (authSessionRedirecting) return

  const path = window.location.pathname || ''
  if (AUTH_PUBLIC_PATHS.has(path)) return

  authSessionRedirecting = true
  clearLocalAuthState()

  const from = `${path}${window.location.search || ''}`
  const next =
    from && from !== '/login'
      ? `/login?from=${encodeURIComponent(from)}`
      : '/login'

  window.location.replace(next)
}

export function createAuthSessionExpiredError() {
  return {
    status: 401,
    authSessionExpired: true,
    message: '',
  }
}
