import { buildCookieHeaders } from '../utils/authCookieStorage'
import { uploadPath } from './config/paths'
import { BASE_URL, parseResponse } from './config/transport'

const UPLOAD_IMAGES_URL = uploadPath('images')
const videoSessionsUrl = () => uploadPath('videos/sessions')
const videoSessionUrl = (sessionId) => uploadPath(`videos/sessions/${sessionId}`)
const videoChunkUrl = (sessionId, index) =>
  uploadPath(`videos/sessions/${sessionId}/chunks/${index}`)
const videoCompleteUrl = (sessionId) => uploadPath(`videos/sessions/${sessionId}/complete`)

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
])

async function uploadRequest(url, { method = 'GET', body, headers = {}, signal } = {}) {
  const finalUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`
  const response = await fetch(finalUrl, {
    method,
    credentials: 'include',
    signal,
    body,
    headers: {
      ...buildCookieHeaders(),
      ...headers,
    },
  })
  if (response.status === 204) return null
  const payload = await parseResponse(response)
  if (!payload?.success) {
    throw {
      status: response.status,
      retryAfter: Number(response.headers.get('Retry-After')),
      message: payload?.message || 'Upload thất bại',
      code: payload?.code,
      raw: payload,
    }
  }
  return payload.data
}

/** POST /uploads/images — tối đa 5 file. */
export async function uploadImages(files) {
  const list = Array.from(files || []).filter(Boolean)
  if (list.length === 0) {
    throw { message: 'Chưa chọn file ảnh' }
  }
  if (list.length > 5) {
    throw { message: 'Chỉ được tải tối đa 5 ảnh mỗi lần' }
  }
  const formData = new FormData()
  for (const file of list) {
    formData.append('files', file)
  }
  const data = await uploadRequest(UPLOAD_IMAGES_URL, { method: 'POST', body: formData })
  return data?.files || []
}

/**
 * Upload một ảnh — POST /uploads/images.
 * @returns {Promise<string>} public URL (`data.files[0].url`)
 */
export async function uploadImageFile(file) {
  if (!file) {
    throw { message: 'Chưa chọn file ảnh' }
  }
  const contentType = file.type || 'image/jpeg'
  if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
    throw { message: 'Định dạng ảnh không hỗ trợ (jpeg, png, webp, gif)' }
  }
  const files = await uploadImages([file])
  const url = files[0]?.url
  if (!url) {
    throw { message: 'Upload xong nhưng không nhận được URL ảnh từ server' }
  }
  return url
}

export async function createVideoUploadSession(file) {
  return uploadRequest(videoSessionsUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originalFileName: file.name,
      contentType: file.type || 'video/mp4',
      size: file.size,
    }),
  })
}

export async function uploadVideoChunk(sessionId, index, chunk, { signal } = {}) {
  return uploadRequest(videoChunkUrl(sessionId, index), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: chunk,
    signal,
  })
}

export async function getVideoUploadSessionStatus(sessionId) {
  return uploadRequest(videoSessionUrl(sessionId), { method: 'GET' })
}

export async function completeVideoUpload(sessionId) {
  return uploadRequest(videoCompleteUrl(sessionId), { method: 'POST' })
}

const SESSION_KEY_PREFIX = 'cinemastar.video-upload.'
const RETRY_WINDOW_MS = 2 * 60 * 60 * 1000
const FINGERPRINT_BLOCK_SIZE = 8 * 1024 * 1024

async function videoSessionKey(file) {
  const blockHashes = new Uint8Array(Math.ceil(file.size / FINGERPRINT_BLOCK_SIZE) * 32)
  for (let offset = 0; offset < file.size; offset += FINGERPRINT_BLOCK_SIZE) {
    const bytes = await file.slice(offset, offset + FINGERPRINT_BLOCK_SIZE).arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    blockHashes.set(new Uint8Array(hash), (offset / FINGERPRINT_BLOCK_SIZE) * 32)
  }
  const fingerprint = await crypto.subtle.digest('SHA-256', blockHashes)
  const hex = Array.from(new Uint8Array(fingerprint), byte => byte.toString(16).padStart(2, '0')).join('')
  return SESSION_KEY_PREFIX + JSON.stringify([BASE_URL, file.name, file.type, hex])
}

function isInterrupted(error) {
  return error instanceof TypeError || [408, 500, 502, 503, 504].includes(error?.status)
}

function retryDelay(error) {
  const seconds = error?.retryAfter || 2
  return new Promise(resolve => setTimeout(resolve, Math.max(1, seconds) * 1000 + Math.random() * 500))
}

async function retryUpload(request, deadline, onStatus, { retryNetwork = true } = {}) {
  while (true) {
    try {
      return await request()
    } catch (error) {
      const queued = error?.status === 429
      if (Date.now() >= deadline || (!queued && !(retryNetwork && isInterrupted(error)))) throw error
      onStatus?.(queued ? 'queued' : 'reconnecting')
      await retryDelay(error)
    }
  }
}

function isSessionGone(error) {
  return error?.status === 404 || error?.status === 410
}

async function restoreVideoSession(key, deadline, onStatus) {
  let cached
  try {
    cached = JSON.parse(localStorage.getItem(key) || 'null')
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    localStorage.removeItem(key)
    return null
  }
  if (!cached?.sessionId || !(cached.chunkSize > 0)) return null

  try {
    const status = await retryUpload(() => getVideoUploadSessionStatus(cached.sessionId), deadline, onStatus)
    if (['INITIATED', 'UPLOADING', 'COMPLETING', 'READY'].includes(status.status)) {
      return { ...cached, status }
    }
  } catch (error) {
    if (!isSessionGone(error)) throw error
  }

  localStorage.removeItem(key)
  return null
}

/**
 * Upload video theo flow chunked của upload-service.
 * @returns {Promise<string>} public URL
 */
export async function uploadVideoFile(file, { onProgress, onStatus } = {}) {
  if (!file || file.size === 0) {
    throw { message: 'Chưa chọn file video hợp lệ' }
  }
  if (!ALLOWED_VIDEO_TYPES.has(file.type || 'video/mp4')) {
    throw { message: 'Định dạng video không hỗ trợ (mp4, mov, avi, mkv)' }
  }

  onStatus?.('checking')
  const key = await videoSessionKey(file)
  const deadline = Date.now() + RETRY_WINDOW_MS
  const session = await restoreVideoSession(key, deadline, onStatus)
    ?? await retryUpload(() => createVideoUploadSession(file), deadline, onStatus, { retryNetwork: false })
  const { sessionId, chunkSize } = session
  if (!sessionId || !Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw { message: 'Không tạo được phiên upload video' }
  }

  localStorage.setItem(key, JSON.stringify({ sessionId, chunkSize }))
  const totalChunks = Math.ceil(file.size / chunkSize)
  let received = new Set(session.status?.receivedChunks || [])
  let ready = session.status?.status === 'READY'
  const updateProgress = () => {
    let bytes = 0
    for (const index of received) {
      bytes += Math.min(chunkSize, file.size - index * chunkSize)
    }
    onProgress?.(Math.min(99, bytes / file.size * 100))
  }
  updateProgress()

  try {
    for (let index = 0; index < totalChunks && !ready; index += 1) {
      if (received.has(index)) continue
      const start = index * chunkSize
      const chunk = file.slice(start, start + chunkSize)
      let refreshStatus = false

      await retryUpload(async () => {
        if (refreshStatus) {
          const status = await getVideoUploadSessionStatus(sessionId)
          received = new Set(status.receivedChunks)
          ready = status.status === 'READY'
          refreshStatus = false
          if (ready || received.has(index)) return
        }

        await uploadRequest(uploadPath('videos/sessions/' + sessionId + '/slot'), { method: 'POST' })
        onStatus?.('uploading')
        try {
          await uploadVideoChunk(sessionId, index, chunk)
        } catch (error) {
          refreshStatus = isInterrupted(error)
          throw error
        }
      }, deadline, onStatus)

      received.add(index)
      updateProgress()
    }

    const complete = await retryUpload(() => {
      onStatus?.('completing')
      return completeVideoUpload(sessionId)
    }, deadline)
    const url = complete?.file?.url
    if (!url) throw { message: 'Upload xong nhưng không nhận được URL video từ server' }
    localStorage.removeItem(key)
    onProgress?.(100)
    return url
  } catch (error) {
    if (isSessionGone(error)) localStorage.removeItem(key)
    throw error
  }
}
