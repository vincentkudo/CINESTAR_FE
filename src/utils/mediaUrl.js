import { BACKEND_ORIGIN } from '../api/config/backendConfig'

export function resolveMediaUrl(url) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw.startsWith('/') && !raw.startsWith('/assets/')) {
    return `${BACKEND_ORIGIN}${raw}`
  }
  return raw
}

const youtubeHosts = new Set([
  'youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com',
  'youtube-nocookie.com', 'www.youtube-nocookie.com',
])

function parseYoutubeUrl(value) {
  const raw = String(value || '').trim()
  if (!raw) return null
  try {
    const candidate = raw.startsWith('//') ? `https:${raw}` : raw
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(candidate) ? candidate : `https://${candidate}`)
    return /^https?:$/.test(url.protocol) && youtubeHosts.has(url.hostname) ? url : null
  } catch {
    return null
  }
}

export function isYoutubeTrailerUrl(url) {
  return Boolean(parseYoutubeUrl(url))
}

export function isDirectVideoUrl(url) {
  const raw = String(url || '').trim()
  if (!raw || isYoutubeTrailerUrl(raw)) return false
  if (/\/media\//i.test(raw)) return true
  return /\.(mp4|webm|mov|mkv|avi)(\?.*)?$/i.test(raw)
}

export function getYoutubeEmbedUrl(trailerUrl) {
  const url = parseYoutubeUrl(trailerUrl)
  if (!url) return ''

  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : (
    url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)\/?$/)?.[1]
  )
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return ''
  const host = url.hostname.endsWith('youtube-nocookie.com') ? 'www.youtube-nocookie.com' : 'www.youtube.com'
  return `https://${host}/embed/${id}?rel=0&modestbranding=1`
}
