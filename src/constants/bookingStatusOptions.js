export const BOOKING_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Đang chờ' },
  { value: 'RESERVED', label: 'Đã giữ ghế' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'CANCELLED', label: 'Đã hủy' },
  { value: 'EXPIRED', label: 'Hết hạn' },
]

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'UNPAID', label: 'Chưa thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'REFUNDED', label: 'Đã hoàn tiền' },
]

export const BOOKING_STATUS_LABEL_VI = Object.fromEntries(
  BOOKING_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
)

export const PAYMENT_STATUS_LABEL_VI = Object.fromEntries(
  PAYMENT_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
)

export const BOOKING_STATUS_BADGE_CLASS = {
  PENDING: 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-500/20 dark:bg-slate-500/10 dark:text-slate-300',
  RESERVED: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300',
  CONFIRMED: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
  CANCELLED: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300',
  EXPIRED: 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-500/20 dark:bg-zinc-500/10 dark:text-zinc-300',
}

export const PAYMENT_STATUS_BADGE_CLASS = {
  UNPAID: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300',
  PAID: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
  FAILED: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300',
  REFUNDED: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300',
}
