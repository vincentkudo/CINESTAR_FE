import { callApi, buildDelete, buildPost, buildQuery, buildPut, thirdPartyFetchDefaults } from './config/client'
import { commentPath, filmPath, reviewPath } from './config/paths'

const filmReviewsSearchUrl = (filmId) => filmPath(`${filmId}/reviews/search`)
const filmReviewsCreateUrl = (filmId) => filmPath(`${filmId}/reviews`)
const reviewUpdateUrl = (reviewId) => reviewPath(reviewId)
const reviewCommentsSearchUrl = (reviewId) => reviewPath(`${reviewId}/comments/search`)
const reviewCommentsCreateUrl = (reviewId) => reviewPath(`${reviewId}/comments`)
const commentReplyUrl = (commentId) => commentPath(`${commentId}/reply`)
const commentRepliesSearchUrl = (commentId) => commentPath(`${commentId}/replies/search`)
const commentUpdateUrl = (commentId) => commentPath(commentId)

export function buildReviewSearchBody({ cursor, size = 10, keyword } = {}) {
  const body = { size }
  if (cursor) body.cursor = cursor
  const kw = String(keyword || '').trim()
  if (kw) body.keyword = kw
  return body
}

export function buildCommentSearchBody({ cursor, size = 10, keyword } = {}) {
  const body = { size }
  if (cursor) body.cursor = cursor
  const kw = String(keyword || '').trim()
  if (kw) body.keyword = kw
  return body
}

/** QUERY /films/{filmId}/reviews/search */
export async function searchFilmReviews(filmId, body, { signal, guest = false } = {}) {
  const { url, options } = buildQuery(filmReviewsSearchUrl(filmId), body)
  const resp = await callApi({
    url,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được đánh giá',
    raw: resp,
  }
}

/** POST /films/{filmId}/reviews */
export async function createFilmReview(filmId, payload) {
  const { url, options } = buildPost(filmReviewsCreateUrl(filmId), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể gửi đánh giá',
    code: resp?.code,
    raw: resp,
  }
}

/** PUT /reviews/{reviewId} */
export async function updateReview(reviewId, payload) {
  const { url, options } = buildPut(reviewUpdateUrl(reviewId), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật đánh giá',
    raw: resp,
  }
}

/** DELETE /reviews/{reviewId} */
export async function deleteReview(reviewId) {
  const { url, options } = buildDelete(reviewUpdateUrl(reviewId))
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa đánh giá',
    raw: resp,
  }
}

/** QUERY /reviews/{reviewId}/comments/search */
export async function searchReviewComments(reviewId, body, { signal, guest = false } = {}) {
  const { url, options } = buildQuery(reviewCommentsSearchUrl(reviewId), body)
  const resp = await callApi({
    url,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được bình luận',
    raw: resp,
  }
}

/** POST /reviews/{reviewId}/comments */
export async function createReviewComment(reviewId, payload) {
  const { url, options } = buildPost(reviewCommentsCreateUrl(reviewId), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể gửi bình luận',
    raw: resp,
  }
}

/** POST /comments/{commentId}/reply */
export async function replyToComment(commentId, payload) {
  const { url, options } = buildPost(commentReplyUrl(commentId), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể trả lời bình luận',
    raw: resp,
  }
}

/** QUERY /comments/{commentId}/replies/search */
export async function searchCommentReplies(commentId, body, { signal, guest = false } = {}) {
  const { url, options } = buildQuery(commentRepliesSearchUrl(commentId), body)
  const resp = await callApi({
    url,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được phản hồi',
    raw: resp,
  }
}

/** PUT /comments/{commentId} */
export async function updateComment(commentId, payload) {
  const { url, options } = buildPut(commentUpdateUrl(commentId), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật bình luận',
    raw: resp,
  }
}

/** DELETE /comments/{commentId} */
export async function deleteComment(commentId) {
  const { url, options } = buildDelete(commentUpdateUrl(commentId))
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa bình luận',
    raw: resp,
  }
}

/** Quét cursor để tìm review của user hiện tại cho phim. */
export async function findMyReviewForFilm(filmId, userId, { signal, maxPages = 20 } = {}) {
  if (!filmId || !userId) return null
  let cursor = null
  for (let page = 0; page < maxPages; page += 1) {
    const data = await searchFilmReviews(
      filmId,
      buildReviewSearchBody({ cursor, size: 10 }),
      { signal },
    )
    const match = (data?.data || []).find((item) => String(item?.userId) === String(userId))
    if (match) return match
    if (!data?.hasNext || !data?.nextCursor) break
    cursor = data.nextCursor
  }
  return null
}
