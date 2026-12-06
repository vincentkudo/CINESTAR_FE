import { useMemo } from 'react'
import { buildActorsSearchBody, searchActors } from '../api/filmActor'
import { usePagedSelectOptions } from './usePagedSelectOptions'

function mapActorOption(item) {
  if (!item?.id) return null
  const name = item.name || String(item.id)
  return {
    value: String(item.id),
    label: name,
    tagLabel: name,
  }
}

export function usePagedActorOptions({
  enabled = true,
  includeAll = false,
  guest = false,
  allLabel = 'Tất cả diễn viên',
} = {}) {
  const paged = usePagedSelectOptions({
    enabled,
    fetchPage: async ({ page, size, keyword, signal }) => {
      const data = await searchActors(
        buildActorsSearchBody({ page, size, keyword }),
        { signal, guest },
      )
      return { items: data?.data || [], hasNext: data?.hasNext }
    },
    mapOption: mapActorOption,
  })

  const options = useMemo(() => {
    if (!includeAll) return paged.options
    return [{ value: '', label: allLabel }, ...paged.options]
  }, [includeAll, allLabel, paged.options])

  return { ...paged, options }
}
