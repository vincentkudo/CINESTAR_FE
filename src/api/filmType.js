import { callApi, buildDelete, buildGet, buildPost, buildQuery, buildPut, thirdPartyFetchDefaults } from './config/client'
import { filmPath } from './config/paths'

const FILM_TYPES_URL = filmPath('types')
const FILM_TYPES_SEARCH_URL = filmPath('types/search')
const filmTypeDetailUrl = (id) => filmPath(`types/${id}`)

/** Body QUERY /films/types/search */
export function buildFilmTypesSearchBody({ page = 1, size = 12, keyword, filterBy } = {}) {
  return {
    page,
    size,
    keyword: keyword?.trim() ?? '',
    filterBy: filterBy ?? [],
    sortBy: [{ field: 'NAME', direction: 'ASC' }],
  }
}

/** BE FilmResponse.types brief có thể chỉ có name — tra id/name qua search NAME EQ hoặc GET theo id */
export async function resolveFilmTypeIds(briefs, { signal } = {}) {
  const items = Array.isArray(briefs) ? briefs : []
  const resolved = []

  for (const item of items) {
    const name = String(item?.name || '').trim()
    if (item?.id && name) {
      resolved.push({ id: String(item.id), name })
      continue
    }
    if (item?.id && !name) {
      try {
        const detail = await getFilmTypeById(item.id, { signal })
        resolved.push({
          id: String(detail?.id || item.id),
          name: detail?.name || String(item.id),
        })
      } catch {
        resolved.push({ id: String(item.id), name: String(item.id) })
      }
      continue
    }
    if (!name) continue

    const data = await searchFilmTypes(
      buildFilmTypesSearchBody({
        page: 1,
        size: 1,
        filterBy: [{ field: 'NAME', operator: 'EQ', value: name }],
      }),
      { signal },
    )
    const match = data?.data?.[0]
    if (match?.id) {
      resolved.push({ id: String(match.id), name: match.name || name })
    }
  }

  return resolved
}

/** QUERY /films/types/search */
export async function searchFilmTypes(body, { signal, guest = false } = {}) {
  const { url, options } = buildQuery(FILM_TYPES_SEARCH_URL, body)
  const resp = await callApi({
    url,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được danh sách thể loại',
    raw: resp,
  }
}

/** GET /films/types/{id} */
export async function getFilmTypeById(id, { signal } = {}) {
  const { url, options } = buildGet(filmTypeDetailUrl(id))
  const resp = await callApi({
    url,
    options: { ...options, ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được thể loại',
    raw: resp,
  }
}

/** POST /films/types */
export async function createFilmType(payload) {
  const { url, options } = buildPost(FILM_TYPES_URL, payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể tạo thể loại',
    raw: resp,
  }
}

/** PUT /films/types/{id} */
export async function updateFilmType(id, payload) {
  const { url, options } = buildPut(filmTypeDetailUrl(id), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật thể loại',
    raw: resp,
  }
}

/** DELETE /films/types/{id} */
export async function deleteFilmType(id) {
  const { url, options } = buildDelete(filmTypeDetailUrl(id))
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa thể loại',
    raw: resp,
  }
}
