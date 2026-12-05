export function normalizeBackendOrigin(value) {
  const input = String(value ?? '').trim()
  if (!input) return ''

  const address = new URL(input)
  if (!['http:', 'https:'].includes(address.protocol) || address.username || address.password ||
      address.search || address.hash || !['/', '/api', '/api/'].includes(address.pathname)) {
    throw new Error('VITE_CINEMA_API_BASE_URL phải là URL HTTP(S) của gateway, có thể kết thúc bằng /api.')
  }
  return address.origin
}
