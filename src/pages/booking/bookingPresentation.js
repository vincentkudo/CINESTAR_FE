import { formatCurrency, formatShowtimeDate, formatShowtimeTime, mergePaymentSession } from './bookingData'

const PAYMENT_LABELS = {
  PAID: { label: 'Đã thanh toán', tone: 'success', icon: 'check_circle' },
  UNPAID: { label: 'Chưa thanh toán', tone: 'pending', icon: 'payments' },
  PENDING: { label: 'Chưa thanh toán', tone: 'pending', icon: 'payments' },
  FAILED: { label: 'Thanh toán thất bại', tone: 'error', icon: 'error' },
  EXPIRED: { label: 'Hết hạn thanh toán', tone: 'neutral', icon: 'timer_off' },
  REFUND_PENDING: { label: 'Đang xử lý hoàn tiền', tone: 'pending', icon: 'schedule' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'neutral', icon: 'undo' },
}

const REFUND_STATES = ['REFUNDED', 'REFUND_PENDING']
const CLOSED_BOOKINGS = ['CANCELLED', 'EXPIRED']
const UNKNOWN = { label: 'Đang kiểm tra', tone: 'neutral', icon: 'schedule' }

function paymentState(booking, session) {
  const statuses = [session?.status, booking?.paymentStatus]
  return [...REFUND_STATES, 'PAID'].find((status) => statuses.includes(status)) ||
    statuses.find(Boolean)
}

export function resolveTicketState(booking, session) {
  const paymentStatus = paymentState(booking, session)
  const paid = paymentStatus === 'PAID'
  const refund = REFUND_STATES.includes(paymentStatus)
  const bookingStatus = booking?.bookingStatus
  const closed = CLOSED_BOOKINGS.includes(bookingStatus)
  const confirmed = bookingStatus === 'CONFIRMED' && paid
  const needsReview = paid && !confirmed && (closed || Boolean(booking?.ticketConfirmationFailure))
  const waiting = paid && !confirmed && !needsReview
  const canPay = Boolean(paymentStatus || bookingStatus) && !paid && !refund && !closed &&
    bookingStatus !== 'CONFIRMED' && paymentStatus !== 'EXPIRED'
  let ticket = UNKNOWN

  if (needsReview) {
    ticket = { label: 'Cần hỗ trợ xác nhận vé', tone: 'error', icon: 'error' }
  } else if (waiting) {
    ticket = { label: 'Đang chờ xác nhận vé', tone: 'pending', icon: 'schedule' }
  } else if (confirmed) {
    ticket = { label: 'Vé đã xác nhận', tone: 'success', icon: 'confirmation_number' }
  } else if (bookingStatus === 'CANCELLED') {
    ticket = { label: 'Đã hủy', tone: 'neutral', icon: 'cancel' }
  } else if (bookingStatus === 'EXPIRED') {
    ticket = { label: 'Đã hết hạn giữ ghế', tone: 'neutral', icon: 'timer_off' }
  } else if (refund) {
    ticket = { label: 'Vé không còn hiệu lực', tone: 'neutral', icon: 'confirmation_number' }
  } else if (bookingStatus) {
    ticket = { label: bookingStatus === 'RESERVED' ? 'Đã giữ ghế' : 'Chưa xác nhận vé', tone: 'neutral', icon: 'event_seat' }
  }

  return {
    payment: PAYMENT_LABELS[paymentStatus] || UNKNOWN,
    ticket,
    paid,
    refund,
    closed,
    confirmed,
    needsReview,
    waiting,
    canPay,
  }
}

export function mergeVerifiedPaymentSession(next, current) {
  if (current?.status === 'REFUNDED' && next?.status !== 'REFUNDED') return current
  if (current?.status === 'REFUND_PENDING' && !REFUND_STATES.includes(next?.status)) return current
  if (current?.status === 'PAID' && !['PAID', ...REFUND_STATES].includes(next?.status)) return current
  return mergePaymentSession(next, current)
}

export function formatBookingCode(id) {
  return id ? String(id).slice(0, 8).toUpperCase() : '—'
}

export function getBookingSeatLabels(booking) {
  return (booking?.seatItems || []).map((seat) => seat.seatCode).filter(Boolean)
}

export function formatTicketShowtime(booking) {
  const start = booking?.showtimeStartDateTime
  const end = booking?.showtimeEndDateTime
  const date = formatShowtimeDate(start || end)
  const times = [formatShowtimeTime(start), formatShowtimeTime(end)].filter(Boolean)
  return [times.join('–'), date].filter(Boolean).join(' · ') || '—'
}

export function buildTicketPriceRows(booking, pricing, confirmed) {
  const rows = []
  if (booking) {
    rows.push(
      { label: 'Tiền vé', value: formatCurrency(booking.ticketSubtotal) },
      { label: 'Đồ ăn', value: formatCurrency(booking.productSubtotal) },
    )
  }
  if (pricing.promotionDiscount > 0) {
    rows.push({ label: pricing.promotionLabel || 'Khuyến mãi', value: `−${formatCurrency(pricing.promotionDiscount)}`, tone: 'discount' })
  }
  if (pricing.loyaltyPointsUsed > 0) {
    rows.push({
      label: `${pricing.loyaltyPointsUsed.toLocaleString('vi-VN')} điểm đã dùng`,
      value: `−${formatCurrency(pricing.loyaltyDiscount)}`,
      tone: 'discount',
    })
  }
  if (pricing.loyaltyPointsEarned > 0) {
    rows.push({
      label: confirmed ? 'Điểm thưởng' : 'Dự kiến tích',
      value: `+${pricing.loyaltyPointsEarned.toLocaleString('vi-VN')} điểm`,
    })
  }
  return rows
}
