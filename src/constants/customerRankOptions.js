export const CUSTOMER_RANK_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Đang áp dụng' },
  { value: 'INACTIVE', label: 'Ngừng áp dụng' },
]

export const CUSTOMER_RANK_STATUS_LABEL_VI = Object.fromEntries(
  CUSTOMER_RANK_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
)

export const CUSTOMER_RANK_STATUS_BADGE_CLASS = {
  ACTIVE: 'bg-green-500/10 text-green-500 border-green-500/20',
  INACTIVE: 'bg-slate-500/10 text-slate-500 border-slate-500/20',
}
