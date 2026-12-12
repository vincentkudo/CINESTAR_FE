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

async function waitForUploadSlot(request, deadline) {
  while (true) {
    try {
      return await request()
    } catch (error) {
      if (error?.status !== 429 || Date.now() >= deadline) throw error
      const delayMs = Math.max(1, error.retryAfter || 2) * 1000 + Math.random() * 500
      await new Promise(resolve => setTimeout(resolve, delayMs))
    }
  }
}

/**
 * Upload video theo flow chunked của upload-service.
 * @returns {Promise<string>} public URL (`data.file.url`)
 */
export async function uploadVideoFile(file, { onProgress } = {}) {
  if (!file) {
    throw { message: 'Chưa chọn file video' }
  }
  const contentType = file.type || 'video/mp4'
  if (!ALLOWED_VIDEO_TYPES.has(contentType)) {
    throw { message: 'Định dạng video không hỗ trợ (mp4, mov, avi, mkv)' }
  }

  const session = await createVideoUploadSession(file)
  const sessionId = session?.sessionId
  const chunkSize = Number(session?.chunkSize)
  if (!sessionId || !Number.isFinite(chunkSize) || chunkSize <= 0) {
    throw { message: 'Không tạo được phiên upload video' }
  }

  const totalChunks = Math.ceil(file.size / chunkSize)
  const deadline = Date.now() + 2 * 60 * 60 * 1000
  let uploadedBytes = 0
  for (let index = 0; index < totalChunks; index += 1) {
    const start = index * chunkSize
    const chunk = file.slice(start, start + chunkSize)
    await waitForUploadSlot(async () => {
      await uploadRequest(uploadPath(`videos/sessions/${sessionId}/slot`), { method: 'POST' })
      await uploadVideoChunk(sessionId, index, chunk)
    }, deadline)
    uploadedBytes += chunk.size
    onProgress?.(Math.min(99, (uploadedBytes / file.size) * 100))
  }

  const complete = await waitForUploadSlot(() => completeVideoUpload(sessionId), deadline)
  const url = complete?.file?.url
  if (!url) {
    throw { message: 'Upload xong nhưng không nhận được URL video từ server' }
  }
  onProgress?.(100)
  return url
}
