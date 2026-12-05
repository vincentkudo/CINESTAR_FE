const DEFAULT_EARN_VND_PER_POINT = 1000

const CUSTOMER_RANK_VISUAL_BY_CODE = {
  BRONZE: {
    icon: 'workspace_premium',
    iconClass: 'text-amber-700 dark:text-amber-400',
    ringClass: 'bg-gradient-to-br from-amber-200/80 to-amber-500/30 border-amber-500/40 dark:from-amber-500/20 dark:to-amber-700/10',
    glowClass: 'shadow-amber-500/20',
  },
  SILVER: {
    icon: 'workspace_premium',
    iconClass: 'text-slate-500 dark:text-slate-300',
    ringClass: 'bg-gradient-to-br from-slate-200/90 to-slate-400/30 border-slate-400/50 dark:from-slate-500/20 dark:to-slate-300/10',
    glowClass: 'shadow-slate-400/20',
  },
  GOLD: {
    icon: 'workspace_premium',
    iconClass: 'text-yellow-600 dark:text-yellow-400',
    ringClass: 'bg-gradient-to-br from-yellow-200/90 to-yellow-500/35 border-yellow-500/45 dark:from-yellow-500/20 dark:to-amber-600/10',
    glowClass: 'shadow-yellow-500/25',
  },
  PLATINUM: {
    icon: 'diamond',
    iconClass: 'text-violet-500 dark:text-violet-300',
    ringClass: 'bg-gradient-to-br from-violet-200/80 to-fuchsia-400/25 border-violet-400/45 dark:from-violet-500/20 dark:to-fuchsia-500/10',
    glowClass: 'shadow-violet-500/20',
  },
  DIAMOND: {
    icon: 'diamond',
    iconClass: 'text-cyan-500 dark:text-cyan-300',
    ringClass: 'bg-gradient-to-br from-cyan-200/80 to-sky-400/25 border-cyan-400/45 dark:from-cyan-500/20 dark:to-sky-500/10',
    glowClass: 'shadow-cyan-500/20',
  },
}

const DEFAULT_RANK_VISUAL = {
  icon: 'military_tech',
  iconClass: 'text-primary',
  ringClass: 'bg-primary/10 border-primary/25',
  glowClass: 'shadow-primary/15',
}

export function getCustomerRankVisual(rank) {
  const code = String(rank?.code || '').trim().toUpperCase()
  if (code && CUSTOMER_RANK_VISUAL_BY_CODE[code]) {
    return CUSTOMER_RANK_VISUAL_BY_CODE[code]
  }

  const name = String(rank?.name || '').trim().toLowerCase()
  if (name.includes('bronze') || name.includes('đồng')) return CUSTOMER_RANK_VISUAL_BY_CODE.BRONZE
  if (name.includes('silver') || name.includes('bạc')) return CUSTOMER_RANK_VISUAL_BY_CODE.SILVER
  if (name.includes('gold') || name.includes('vàng')) return CUSTOMER_RANK_VISUAL_BY_CODE.GOLD
  if (name.includes('platinum') || name.includes('bạch kim')) return CUSTOMER_RANK_VISUAL_BY_CODE.PLATINUM
  if (name.includes('diamond') || name.includes('kim cương')) return CUSTOMER_RANK_VISUAL_BY_CODE.DIAMOND

  const level = Number(rank?.level)
  if (level === 1) return CUSTOMER_RANK_VISUAL_BY_CODE.BRONZE
  if (level === 2) return CUSTOMER_RANK_VISUAL_BY_CODE.SILVER
  if (level === 3) return CUSTOMER_RANK_VISUAL_BY_CODE.GOLD
  if (level >= 4) return CUSTOMER_RANK_VISUAL_BY_CODE.PLATINUM

  return DEFAULT_RANK_VISUAL
}

export function formatCustomerRankName(rank) {
  if (!rank) return '—'
  return String(rank.name || rank.code || '').trim() || '—'
}

export function formatCustomerRankLabel(rank) {
  if (!rank) return '—'
  const name = formatCustomerRankName(rank)
  const code = String(rank.code || '').trim()
  if (name && code && name.toLowerCase() !== code.toLowerCase()) return `${name} (${code})`
  return name || code || '—'
}

export function formatLifetimePaidAmount(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(num)
}

/** Khớp BE: ceil((amount / unit) * pointsPerUnit) */
export function calcLoyaltyEarnedFromRank(payableAmount, customerRank) {
  const amount = Math.max(0, Math.floor(Number(payableAmount) || 0))
  const unit = Number(customerRank?.earningAmountUnit) || DEFAULT_EARN_VND_PER_POINT
  const pointsPerUnit = Number(customerRank?.earningPointsPerUnit) || 1
  if (unit <= 0 || pointsPerUnit <= 0) return 0
  return Math.ceil((amount / unit) * pointsPerUnit)
}

export function formatLoyaltyEarnRule(customerRank) {
  const unit = Number(customerRank?.earningAmountUnit) || DEFAULT_EARN_VND_PER_POINT
  const pointsPerUnit = Number(customerRank?.earningPointsPerUnit) || 1
  const unitLabel = unit.toLocaleString('vi-VN')
  if (pointsPerUnit === 1) {
    return `Tích ${unitLabel}đ = 1 điểm sau thanh toán thành công.`
  }
  return `Tích ${unitLabel}đ = ${pointsPerUnit.toLocaleString('vi-VN')} điểm sau thanh toán thành công.`
}
