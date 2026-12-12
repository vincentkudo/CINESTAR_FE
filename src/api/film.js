import { callApi, buildDelete, buildGet, buildPost, buildQuery, buildPut, thirdPartyFetchDefaults } from './config/client'
import { filmPath } from './config/paths'

const FILMS_SEARCH_URL = filmPath('search')
const FILMS_CUSTOMER_SEARCH_URL = filmPath('customer/search')
const FILMS_DIRECTORS_SEARCH_URL = filmPath('directors/search')
const FILMS_CREATE_URL = filmPath('')
const filmDetailUrl = (id) => filmPath(id)
const MAX_FILM_CURSOR_PAGES = 50

export async function listFilmImportDrafts({ page, keyword, source, signal }) {
  const params = new URLSearchParams({ page: String(page), keyword, source })
  const { url, options } = buildGet(filmPath(`import-drafts?${params}`))
  const response = await callApi({ url, options: { ...options, signal } })
  if (!response?.success) throw new Error(response?.message || 'Không tải được phim chờ duyệt.')
  return response.data
}

export async function reviewFilmImportDraft(id, action, payload = {}) {
  const { url, options } = buildPost(filmPath(`import-drafts/${id}/${action}`), payload)
  const response = await callApi({ url, options })
  if (!response?.success) {
    throw Object.assign(new Error(response?.message || 'Không xử lý được bản nháp.'), { code: response?.code })
  }
  return response.data
}

export async function runFilmImport() {
  const { url, options } = buildPost(filmPath('import-drafts/run'), {})
  const response = await callApi({ url, options })
  if (!response?.success) throw new Error(response?.message || 'Không chạy được job lấy phim.')
  return response.data
}

export const isExpiredFilmSearchCursor = (error) => error?.code === 'FILM_SEARCH_CURSOR_EXPIRED'

export function buildFilmsSearchBody({
  cursor,
  size = 12,
  title,
  status,
  statusIn,
  country,
  language,
  ageRating,
}) {
  const filterBy = []
  const t = title?.trim()
  if (t) {
    filterBy.push({ field: 'TITLE', operator: 'LIKE', value: t })
  }
  if (Array.isArray(statusIn) && statusIn.length > 0) {
    filterBy.push({ field: 'STATUS', operator: 'IN', value: statusIn })
  } else if (status && status !== 'all') {
    filterBy.push({ field: 'STATUS', operator: 'EQ', value: status })
  }
  const rating = String(ageRating || '').trim()
  if (rating && rating !== 'all') {
    filterBy.push({ field: 'AGE_RATING', operator: 'EQ', value: rating })
  }
  const c = country?.trim()
  if (c && c !== 'all') {
    filterBy.push({ field: 'COUNTRY', operator: 'LIKE', value: c })
  }
  const lang = language?.trim()
  if (lang && lang !== 'all') {
    filterBy.push({ field: 'LANGUAGE', operator: 'LIKE', value: lang })
  }
  const body = {
    size,
    filterBy,
    sortBy: [{ field: 'TIME_CREATED', direction: 'ASC' }],
  }
  if (cursor) {
    body.cursor = cursor
  }
  return body
}

/** Body QUERY /films/customer/search — cinemaId, showtimeDate, filterBy (AGE_RATING...). */
export function buildFilmsCustomerSearchBody({
  cursor,
  size = 12,
  title,
  cinemaId,
  showtimeDate,
  ageRating,
  genre,
  actor,
  director,
  releaseYear,
  status,
}) {
  const body = buildFilmsSearchBody({ cursor, size, title, ageRating, status })
  const year = String(releaseYear ?? '').trim()
  if (/^[1-9]\d{3}$/.test(year)) {
    body.filterBy.push({ field: 'RELEASE_DATE', operator: 'BETWEEN', value: [`${year}-01-01`, `${year}-12-31`] })
  }
  const id = cinemaId?.trim()
  if (id) {
    body.cinemaId = id
  }
  const date = String(showtimeDate || '').trim()
  if (date) {
    body.showtimeDate = date
  }
  const genreName = String(genre || '').trim()
  if (genreName) {
    body.genre = genreName
  }
  const actorName = String(actor || '').trim()
  if (actorName) {
    body.filterBy.push({ field: 'ACTOR', operator: 'EQ', value: actorName })
  }
  const directorName = String(director || '').trim()
  if (directorName) {
    body.filterBy.push({ field: 'DIRECTOR', operator: 'EQ', value: directorName })
  }
  return body
}

/** Gom toàn bộ trang cursor (dropdown cần danh sách đầy đủ). */
export async function searchAllFilms({
  signal,
  size = 12,
  title,
  status,
  statusIn,
} = {}) {
  const all = []
  let cursor
  for (let i = 0; i < MAX_FILM_CURSOR_PAGES; i += 1) {
    const data = await searchFilms(
      buildFilmsSearchBody({ size, cursor, title, status, statusIn }),
      { signal },
    )
    all.push(...(data?.data || []))
    if (!data?.hasNext) break
    cursor = data?.nextCursor
    if (!cursor) break
  }
  return all
}

async function queryFilmsSearch(url, body, { signal, guest = false } = {}) {
  const { url: requestUrl, options } = buildQuery(url, body)
  const resp = await callApi({
    url: requestUrl,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) {
    return resp.data
  }
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được danh sách phim',
    raw: resp,
  }
}

export async function searchFilms(body, { signal } = {}) {
  return queryFilmsSearch(FILMS_SEARCH_URL, body, { signal })
}

/** QUERY /films/customer/search — danh sách phim công khai (/movies). */
export async function searchFilmsForCustomer(body, options = {}) {
  return queryFilmsSearch(FILMS_CUSTOMER_SEARCH_URL, body, options)
}

/** Body QUERY /films/directors/search — PageResponse danh sách tên đạo diễn unique. */
export function buildDirectorsSearchBody({ page = 1, size = 12, keyword } = {}) {
  return {
    page,
    size,
    keyword: keyword?.trim() ?? '',
    filterBy: [],
    sortBy: [],
  }
}

/** QUERY /films/directors/search */
export async function searchDirectors(body, options = {}) {
  return queryFilmsSearch(FILMS_DIRECTORS_SEARCH_URL, body, options)
}

export async function createFilm(payload) {
  const { url, options } = buildPost(FILMS_CREATE_URL, payload)
  const resp = await callApi({ url, options })
  if (resp?.success) {
    return resp.data
  }
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể tạo phim',
    raw: resp,
  }
}

export async function getFilmById(id, { signal, guest = false } = {}) {
  if (guest) {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null
    const page = await searchFilmsForCustomer(
      { size: 1, filterBy: [{ field: 'ID', operator: 'EQ', value: id }] },
      { signal, guest: true },
    )
    return page?.data?.[0] ?? null
  }
  const { url, options } = buildGet(filmDetailUrl(id))
  const resp = await callApi({
    url,
    options: { ...options, ...(signal ? { signal } : {}) },
  })
  if (resp?.success) {
    return resp.data
  }
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được thông tin phim',
    raw: resp,
  }
}

export async function updateFilm(id, payload) {
  const { url, options } = buildPut(filmDetailUrl(id), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) {
    return resp.data
  }
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật phim',
    raw: resp,
  }
}

export async function deleteFilm(id) {
  const { url, options } = buildDelete(filmDetailUrl(id))
  const resp = await callApi({ url, options })
  if (resp?.success) {
    return resp.data
  }
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa phim',
    raw: resp,
  }
}
