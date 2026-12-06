import { useMemo } from 'react'
import { buildDirectorsSearchBody, searchDirectors } from '../api/film'
import { usePagedSelectOptions } from './usePagedSelectOptions'

function mapDirectorOption(name) {
  const label = String(name || '').trim()
  if (!label) return null
  return {
    value: label,
    label,
    tagLabel: label,
  }
}

export function usePagedDirectorOptions({
  enabled = true,
  includeAll = false,
  guest = false,
  allLabel = 'Tất cả đạo diễn',
} = {}) {
  const paged = usePagedSelectOptions({
    enabled,
    fetchPage: async ({ page, size, keyword, signal }) => {
      const data = await searchDirectors(
        buildDirectorsSearchBody({ page, size, keyword }),
        { signal, guest },
      )
      return { items: data?.data || [], hasNext: data?.hasNext }
    },
    mapOption: mapDirectorOption,
  })

  const options = useMemo(() => {
    if (!includeAll) return paged.options
    return [{ value: '', label: allLabel }, ...paged.options]
  }, [includeAll, allLabel, paged.options])

  return { ...paged, options }
}
