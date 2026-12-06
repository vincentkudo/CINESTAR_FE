import { callApi, buildDelete, buildGet, buildPost, buildQuery, buildPut, thirdPartyFetchDefaults } from './config/client'
import { filmPath } from './config/paths'

const FILM_ACTORS_URL = filmPath('actors')
const FILM_ACTORS_SEARCH_URL = filmPath('actors/search')
const filmActorDetailUrl = (id) => filmPath(`actors/${id}`)

/** Body QUERY /films/actors/search */
export function buildActorsSearchBody({ page = 1, size = 12, keyword, filterBy } = {}) {
  return {
    page,
    size,
    keyword: keyword?.trim() ?? '',
    filterBy: filterBy ?? [],
    sortBy: [{ field: 'NAME', direction: 'ASC' }],
  }
}

/** BE FilmResponse.actors brief có thể không có id — tra id/name qua search NAME EQ hoặc GET theo id */
export async function resolveActorIds(briefs, { signal } = {}) {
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
        const detail = await getActorById(item.id, { signal })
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

    const data = await searchActors(
      buildActorsSearchBody({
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

/** QUERY /films/actors/search */
export async function searchActors(body, { signal, guest = false } = {}) {
  const { url, options } = buildQuery(FILM_ACTORS_SEARCH_URL, body)
  const resp = await callApi({
    url,
    options: { ...options, ...(guest ? thirdPartyFetchDefaults : {}), ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được danh sách diễn viên',
    raw: resp,
  }
}

/** GET /films/actors/{id} */
export async function getActorById(id, { signal } = {}) {
  const { url, options } = buildGet(filmActorDetailUrl(id))
  const resp = await callApi({
    url,
    options: { ...options, ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được diễn viên',
    raw: resp,
  }
}

/** POST /films/actors */
export async function createActor(payload) {
  const { url, options } = buildPost(FILM_ACTORS_URL, payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể tạo diễn viên',
    raw: resp,
  }
}

/** PUT /films/actors/{id} */
export async function updateActor(id, payload) {
  const { url, options } = buildPut(filmActorDetailUrl(id), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật diễn viên',
    raw: resp,
  }
}

/** DELETE /films/actors/{id} */
export async function deleteActor(id) {
  const { url, options } = buildDelete(filmActorDetailUrl(id))
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa diễn viên',
    raw: resp,
  }
}
