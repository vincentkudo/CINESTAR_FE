import { useMemo } from 'react'
import { buildFilmTypesSearchBody, searchFilmTypes } from '../api/filmType'
import { usePagedSelectOptions } from './usePagedSelectOptions'

function mapFilmTypeOption(item) {
  if (!item?.id) return null
  const name = item.name || String(item.id)
  return {
    value: String(item.id),
    label: name,
    tagLabel: name,
  }
}

export function usePagedFilmTypeOptions({
  enabled = true,
  includeAll = false,
  guest = false,
  allLabel = 'Tất cả thể loại',
} = {}) {
  const paged = usePagedSelectOptions({
    enabled,
    fetchPage: async ({ page, size, keyword, signal }) => {
      const data = await searchFilmTypes(
        buildFilmTypesSearchBody({ page, size, keyword }),
        { signal, guest },
      )
      return { items: data?.data || [], hasNext: data?.hasNext }
    },
    mapOption: mapFilmTypeOption,
  })

  const options = useMemo(() => {
    if (!includeAll) return paged.options
    return [{ value: '', label: allLabel }, ...paged.options]
  }, [includeAll, allLabel, paged.options])

  return { ...paged, options }
}
