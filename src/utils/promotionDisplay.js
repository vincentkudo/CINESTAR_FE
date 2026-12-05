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
