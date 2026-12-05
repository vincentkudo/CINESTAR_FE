function pathUnderPrefix(prefix, segment) {
  const p = String(prefix).replace(/\/+$/, '')
  const s = String(segment ?? '').replace(/^\/+/, '')
  if (!s) return p
  return `${p}/${s}`
}

export const AUTH_PREFIX = '/auth'
export const FILMS_PREFIX = '/films'
export const USERS_PREFIX = '/users'
export const CUSTOMER_RANKS_PREFIX = '/customer-ranks'
export const CINEMAS_PREFIX = '/cinemas'
export const HALLS_PREFIX = '/halls'
export const SHOWTIMES_PREFIX = '/showtimes'
export const PAYMENTS_PREFIX = '/payments'
export const PROMOTIONS_PREFIX = '/promotions'
export const BOOKINGS_PREFIX = '/bookings'
export const UPLOADS_PREFIX = '/uploads'
export const REVIEWS_PREFIX = '/reviews'
export const COMMENTS_PREFIX = '/comments'

export function uploadPath(segment) {
  return pathUnderPrefix(UPLOADS_PREFIX, segment)
}

export function authPath(segment) {
  return pathUnderPrefix(AUTH_PREFIX, segment)
}

export function filmPath(segment) {
  return pathUnderPrefix(FILMS_PREFIX, segment)
}

export function userPath(segment) {
  return pathUnderPrefix(USERS_PREFIX, segment)
}

export function customerRankPath(segment) {
  return pathUnderPrefix(CUSTOMER_RANKS_PREFIX, segment)
}

export function cinemaPath(segment) {
  return pathUnderPrefix(CINEMAS_PREFIX, segment)
}

export function hallPath(segment) {
  return pathUnderPrefix(HALLS_PREFIX, segment)
}

export function showtimePath(segment) {
  return pathUnderPrefix(SHOWTIMES_PREFIX, segment)
}

export function paymentPath(segment) {
  return pathUnderPrefix(PAYMENTS_PREFIX, segment)
}

export function promotionPath(segment) {
  return pathUnderPrefix(PROMOTIONS_PREFIX, segment)
}

export function bookingPath(segment) {
  return pathUnderPrefix(BOOKINGS_PREFIX, segment)
}

export function reviewPath(segment) {
  return pathUnderPrefix(REVIEWS_PREFIX, segment)
}

export function commentPath(segment) {
  return pathUnderPrefix(COMMENTS_PREFIX, segment)
}
