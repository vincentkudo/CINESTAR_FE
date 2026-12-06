const promotionDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function parsePromotionDateTime(value) {
  if (!value) return NaN
  // Payment-service stores unzoned promotion times in Vietnam local time.
  const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/
  return Date.parse(localDateTime.test(value) ? `${value}+07:00` : value)
}

export function formatPromotionDateTime(value) {
  const time = parsePromotionDateTime(value)
  return Number.isFinite(time) ? promotionDateTimeFormatter.format(time) : value || '—'
}

export function getPromotionValidity(promotion, now = Date.now()) {
  const start = parsePromotionDateTime(promotion.startAt)
  const end = parsePromotionDateTime(promotion.endAt)
  if (now < start) return 'UPCOMING'
  if (now > end) return 'EXPIRED'

  const { remainingUsageCount, maxUsageCount, usedCount } = promotion
  if (remainingUsageCount != null ? remainingUsageCount <= 0 : maxUsageCount > 0 && usedCount >= maxUsageCount) {
    return 'EXHAUSTED'
  }

  if (promotion.status !== 'ACTIVE') return null
  return (Number.isFinite(start) && Number.isFinite(end)) || promotion.activeNow ? 'CURRENT' : null
}

export function formatPromotionEligibility(promotion) {
  if (!promotion) return '—'
  if (promotion.customerRank?.name) {
    const code = promotion.customerRank.code
    return code
      ? `${promotion.customerRank.name} (${code})`
      : promotion.customerRank.name
  }
  return 'Mọi khách hàng'
}

export function formatPromotionUsage(promotion) {
  if (!promotion) return '—'
  const used = Number(promotion.usedCount ?? 0)
  const max = promotion.maxUsageCount
  if (max != null && max > 0) {
    const remaining = promotion.remainingUsageCount
    const remainLabel =
      remaining != null ? ` · còn ${Number(remaining).toLocaleString('vi-VN')}` : ''
    return `${used.toLocaleString('vi-VN')} / ${Number(max).toLocaleString('vi-VN')}${remainLabel}`
  }
  if (used > 0) return `${used.toLocaleString('vi-VN')} đã dùng`
  return 'Không giới hạn'
}

export function formatPromotionCreatedBy(promotion) {
  if (!promotion?.createdByRole) return '—'
  return promotion.createdByRole
}
