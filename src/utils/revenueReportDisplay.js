export function formatConversionRate(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  return `${(num * 100).toFixed(1)}%`
}

export function formatOccupancyRate(value) {
  return formatConversionRate(value)
}

/** occupancyRate BE trả 0..1 → nhân 100, làm tròn 2 chữ số thập phân và hiển thị %. */
export function formatOccupancyPercent(value) {
  if (value == null || value === '') return '—'
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  return `${(num * 100).toFixed(2)}%`
}

export function formatShowtimeRange(start, end) {
  const startDate = start ? new Date(start) : null
  const endDate = end ? new Date(end) : null
  if (!startDate || Number.isNaN(startDate.getTime())) return '—'
  const startLabel = startDate.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  if (!endDate || Number.isNaN(endDate.getTime())) return startLabel
  const endLabel = endDate.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${startLabel} – ${endLabel}`
}

export function getReportRowId(reportType, row) {
  if (reportType === 'payment-film') return String(row?.filmId || '')
  if (reportType === 'showtime') return String(row?.showtimeId || '')
  return String(row?.cinemaId || '')
}

export function reportUsesCinemaSelection(reportType) {
  return reportType === 'payment' || reportType === 'booking'
}

export function reportUsesFilmSelection(reportType) {
  return reportType === 'payment-film'
}

export function reportSupportsExport() {
  return true
}

export function reportSupportsExportSelection() {
  return true
}

export function reportEntityLabel(reportType) {
  if (reportType === 'payment-film') return 'phim'
  if (reportType === 'showtime') return 'suất chiếu'
  return 'rạp'
}
