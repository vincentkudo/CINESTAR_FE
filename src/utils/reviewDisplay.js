export function readStoredCurrentUser() {
  try {
    const raw = localStorage.getItem('currentUser')
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function formatReviewRating(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return '0.0'
  return num.toFixed(1)
}

export function formatReviewCount(count) {
  const num = Number(count || 0)
  return num.toLocaleString('vi-VN')
}

export function formatReviewDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatReviewAuthorLabel(userId, currentUserId, currentUserName, displayName) {
  const resolvedName = String(displayName || '').trim()
  if (currentUserId && userId && String(userId) === String(currentUserId)) {
    return currentUserName?.trim() || resolvedName || 'Bạn'
  }
  if (resolvedName) return resolvedName
  const id = String(userId || '').replace(/-/g, '')
  if (id.length >= 6) {
    return `Khách #${id.slice(-6).toUpperCase()}`
  }
  return 'Khách hàng'
}

export function isReviewAlreadyExistsError(err) {
  const code = String(err?.code || err?.raw?.code || '').toUpperCase()
  const message = String(err?.message || err?.raw?.message || '').toLowerCase()
  return code === 'ID_EXISTED' || message.includes('existed') || message.includes('đã tồn tại')
}

export function isReviewForbiddenError(err) {
  const code = String(err?.code || err?.raw?.code || '').toUpperCase()
  return code === 'FORBIDDEN'
}
