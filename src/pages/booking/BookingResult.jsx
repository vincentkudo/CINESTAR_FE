import { useEffect, useMemo, useRef, useState } from 'react'
import ReservationCountdown from './ReservationCountdown'
import { Link, useSearchParams } from 'react-router-dom'
import { getBookingById, getCheckoutContext } from '../../api/booking'
import { completePaymentSession, getPaymentSession } from '../../api/payment'
import { Button, Icon, Text, useToast } from '../../components'
import {
  BOOKING_STATUS_BADGE_CLASS,
  BOOKING_STATUS_LABEL_VI,
  PAYMENT_STATUS_BADGE_CLASS,
  PAYMENT_STATUS_LABEL_VI,
} from '../../constants/bookingStatusOptions'
import {
  BOOKING_BORDER_T,
  BOOKING_HERO,
  BOOKING_MUTED,
  BOOKING_PANEL_SOFT,
  BOOKING_TEXT,
  BOOKING_TITLE,
  BOOKING_TITLE_BLACK,
} from '../../constants/themeSurfaces'
import BookingLayout from './BookingLayout'
import {
  BOOKING_RESULT_STORAGE_KEY,
  MOVIE_FALLBACK,
  formatCurrency,
  formatShowtimeDate,
  formatShowtimeTime,
  formatPaymentMethodLabel,
  getPaymentPayUrl,
  isOperatorRole,
  resolveCheckoutPricing,
  mergePaymentSession,
  readJsonStorage,
  resolveReservationDeadlineMs,
} from './bookingData'

const BOOKING_POLL_MS = 5000

function formatReservedUntil(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function BookingResult() {
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const bookingId = searchParams.get('bookingId')
  const cachedResultRef = useRef(readJsonStorage(BOOKING_RESULT_STORAGE_KEY))
  const cachedResult = String(cachedResultRef.current?.booking?.id) === bookingId
    ? cachedResultRef.current
    : null
  const staffSellMode = Boolean(cachedResult?.staffSellMode)
  const [booking, setBooking] = useState(() => cachedResult?.booking || null)
  const [paymentSession, setPaymentSession] = useState(
    () => cachedResult?.paymentSession || null,
  )
  const [loading, setLoading] = useState(Boolean(bookingId))
  const [completing, setCompleting] = useState(false)
  const [error, setError] = useState('')
  const [checkoutContext, setCheckoutContext] = useState(() => cachedResult?.context || null)
  const [reservationDeadlineMs, setReservationDeadlineMs] = useState(null)

  useEffect(() => {
    document.title = 'Kết Quả Đặt Vé - CinemaStar'
  }, [])

  useEffect(() => {
    if (!bookingId) {
      setLoading(false)
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    setLoading(true)
    setError('')
    setReservationDeadlineMs(null)
    setCheckoutContext(null)

    ;(async () => {
      const cached = cachedResultRef.current
      const cachedMatches = cached?.booking?.id && String(cached.booking.id) === String(bookingId)

      setBooking(cachedMatches ? cached.booking : null)
      setPaymentSession(cachedMatches ? cached.paymentSession || null : null)
      setCheckoutContext(cachedMatches ? cached.context || null : null)

      const applyCheckout = (context) => {
        const nextBooking = context?.booking || (cachedMatches ? cached.booking : null)
        const nextSession = context?.paymentSession || (cachedMatches ? cached.paymentSession : null)
        setBooking(nextBooking || null)
        if (nextSession) {
          setPaymentSession((current) => (
            current?.status === 'PAID' && nextSession.status !== 'PAID'
              ? current
              : mergePaymentSession(nextSession, current)
          ))
        }
        setCheckoutContext(context || null)
        setReservationDeadlineMs(
          resolveReservationDeadlineMs({
            booking: nextBooking,
            paymentSession: nextSession,
            secondsToExpire: context?.secondsToExpire,
          }),
        )
      }

      try {
        if (staffSellMode) {
          const data = await getBookingById(bookingId, { signal: ac.signal })
          if (!cancelled) applyCheckout({ booking: data })
          return
        }

        const context = await getCheckoutContext(bookingId, { signal: ac.signal })
        if (cancelled) return
        applyCheckout(context)
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return

        if (staffSellMode) {
          if (cachedMatches) {
            setReservationDeadlineMs(
              resolveReservationDeadlineMs({
                booking: cached.booking,
                paymentSession: cached.paymentSession,
              }),
            )
          } else {
            setError(e?.message || 'Không tải được đơn đặt vé')
          }
          return
        }

        try {
          const data = await getBookingById(bookingId, { signal: ac.signal })
          if (cancelled) return
          applyCheckout({ booking: data })
        } catch (fallbackError) {
          if (cancelled || fallbackError?.name === 'AbortError') return
          if (cachedMatches) {
            setReservationDeadlineMs(
              resolveReservationDeadlineMs({
                booking: cached.booking,
                paymentSession: cached.paymentSession,
              }),
            )
          } else {
            setError(fallbackError?.message || e?.message || 'Không tải được đơn đặt vé')
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [bookingId, staffSellMode])

  const ticketConfirmed = booking?.bookingStatus === 'CONFIRMED'
  const paymentStatus = paymentSession?.status || booking?.paymentStatus
  const paymentRecorded = paymentStatus === 'PAID' || booking?.paymentStatus === 'PAID'
  const ticketRequiresReview = paymentRecorded && !ticketConfirmed && (
    Boolean(booking?.ticketConfirmationFailure) ||
    ['EXPIRED', 'CANCELLED'].includes(booking?.bookingStatus)
  )

  useEffect(() => {
    if (!bookingId || ticketConfirmed || ticketRequiresReview) {
      return undefined
    }

    const ac = new AbortController()
    let paymentInFlight = false
    let bookingInFlight = false

    const refreshPayment = async () => {
      if (paymentInFlight) return
      paymentInFlight = true
      try {
        const session = await getPaymentSession(bookingId, { signal: ac.signal })
        if (!ac.signal.aborted && session) {
          setPaymentSession((current) => mergePaymentSession(session, current))
        }
      } catch {
        // Keep the last known payment status while the next poll is pending.
      } finally {
        paymentInFlight = false
      }
    }

    const refreshBooking = async () => {
      if (bookingInFlight) return
      bookingInFlight = true
      try {
        const data = await getBookingById(bookingId, { signal: ac.signal })
        if (!ac.signal.aborted && data) setBooking(data)
      } catch {
        // Booking can be unavailable independently of Payment.
      } finally {
        bookingInFlight = false
      }
    }

    refreshPayment()
    const timer = setInterval(() => {
      refreshPayment()
      refreshBooking()
    }, BOOKING_POLL_MS)
    return () => {
      ac.abort()
      clearInterval(timer)
    }
  }, [bookingId, ticketConfirmed, ticketRequiresReview])

  const seats = booking?.seatItems?.map((item) => item.seatCode).filter(Boolean) || []
  const filmTitle = booking?.filmTitle || MOVIE_FALLBACK.title
  const pricing = useMemo(
    () => resolveCheckoutPricing(booking, paymentSession, checkoutContext),
    [booking, paymentSession, checkoutContext],
  )
  const { payableAmount, promotionDiscount, loyaltyDiscount, loyaltyPointsUsed, loyaltyPointsEarned } =
    pricing
  const bookingCode = booking?.id ? String(booking.id).slice(0, 8).toUpperCase() : 'BOOKING'
  const showtimeDate = formatShowtimeDate(booking?.showtimeStartDateTime)
  const showtimeTime = formatShowtimeTime(booking?.showtimeStartDateTime)
  const payUrl = getPaymentPayUrl(paymentSession)
  const isUnpaid = !paymentRecorded && !['REFUND_PENDING', 'REFUNDED'].includes(paymentStatus)
  const canPayOnline = isUnpaid && Boolean(payUrl)
  const reservedUntilLabel = formatReservedUntil(booking?.reservedUntil)

  const showReservationTimer =
    isUnpaid && (staffSellMode || canPayOnline || checkoutContext?.canPay)

  const [holdExpired, setHoldExpired] = useState(false)

  useEffect(() => {
    if (!reservationDeadlineMs || !isUnpaid) {
      setHoldExpired(false)
      return undefined
    }
    const tick = () => setHoldExpired(Date.now() >= reservationDeadlineMs)
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [reservationDeadlineMs, isUnpaid])

  const canShowPayButton = canPayOnline && !holdExpired
  const canCompleteAtCounter =
    staffSellMode && isOperatorRole() && isUnpaid && !holdExpired && Boolean(bookingId)

  const handleCompleteAtCounter = async () => {
    if (!bookingId || !canCompleteAtCounter) return
    setCompleting(true)
    try {
      await completePaymentSession(bookingId)
      const [data, session] = await Promise.all([
        getBookingById(bookingId).catch(() => null),
        getPaymentSession(bookingId).catch(() => null),
      ])
      if (data) setBooking(data)
      if (session) setPaymentSession(session)
      toast.success('Đã ghi nhận thanh toán tại quầy. Đang xác nhận vé.')
    } catch (e) {
      toast.error(e?.message || 'Không xác nhận được thanh toán')
    } finally {
      setCompleting(false)
    }
  }

  const resultTitle = ticketConfirmed
    ? 'Đặt vé thành công'
    : paymentRecorded
      ? 'Thanh toán thành công'
      : booking ? 'Đã giữ ghế' : 'Kết quả đặt vé'
  const resultDetail = ticketConfirmed
    ? 'Xuất trình mã vé khi vào rạp.'
    : ticketRequiresReview
      ? 'Đã thu tiền nhưng vé chưa thể cấp. Vui lòng liên hệ CinemaStar để được hỗ trợ.'
      : paymentRecorded
        ? 'Đang xác nhận vé. Màn hình sẽ tự cập nhật.'
        : 'Hoàn tất thanh toán trong thời gian giữ ghế để xác nhận vé.'

  return (
    <BookingLayout
      eyebrow={staffSellMode ? 'Bán vé tại quầy' : 'Hoàn tất'}
      title={staffSellMode ? 'Đơn bán tại quầy' : 'Kết Quả Đặt Vé'}
      subtitle={resultDetail}
    >
      <div className="mx-auto max-w-5xl">
        {loading && !paymentRecorded ? (
          <div className={`mb-6 p-6 text-center ${BOOKING_PANEL_SOFT} ${BOOKING_TEXT}`}>
            Đang tải đơn đặt vé...
          </div>
        ) : null}

        {error && !paymentRecorded ? (
          <div className="mb-6 rounded-3xl border border-red-500/20 bg-red-500/10 p-6 text-center text-red-200">
            {error}
          </div>
        ) : null}

        <section className={`overflow-hidden ${BOOKING_HERO}`}>
          <div className="bg-gradient-to-r from-primary to-fuchsia-700 p-8 text-center text-white">
            <div className="mx-auto mb-4 flex size-20 items-center justify-center rounded-full bg-white/20">
              <Icon name={ticketConfirmed || paymentRecorded ? "check_circle" : "schedule"} className="text-5xl" />
            </div>
            <Text variant="h1" className="text-3xl font-black text-white md:text-5xl">
              {resultTitle}
            </Text>
            <p className="mt-3 text-white/80">{ticketConfirmed ? "Mã đặt vé" : "Mã đơn"}</p>
            <p className="mt-2 font-mono text-2xl font-black tracking-[0.28em] md:text-4xl">
              {bookingCode}
            </p>
            {reservedUntilLabel && isUnpaid ? (
              <p className="mt-3 text-sm text-white/80">Giữ ghế đến {reservedUntilLabel}</p>
            ) : null}
          </div>

          <div className="grid gap-6 p-5 md:p-8 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-5">
              <div className={`p-5 md:p-6 ${BOOKING_PANEL_SOFT}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                    {filmTitle}
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${
                        BOOKING_STATUS_BADGE_CLASS[booking?.bookingStatus] || ''
                      }`}
                    >
                      {BOOKING_STATUS_LABEL_VI[booking?.bookingStatus] || booking?.bookingStatus || '—'}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${
                        PAYMENT_STATUS_BADGE_CLASS[paymentRecorded ? 'PAID' : paymentStatus] || ''
                      }`}
                    >
                      {PAYMENT_STATUS_LABEL_VI[paymentRecorded ? 'PAID' : paymentStatus] || paymentStatus || '—'}
                    </span>
                  </div>
                </div>
                <div className={`mt-5 grid gap-3 text-sm sm:grid-cols-2 ${BOOKING_TEXT}`}>
                  <p className="flex items-center gap-2">
                    <Icon name="calendar_month" className={`text-lg ${BOOKING_MUTED}`} />
                    {showtimeDate || 'Chưa có ngày'}
                  </p>
                  <p className="flex items-center gap-2">
                    <Icon name="schedule" className={`text-lg ${BOOKING_MUTED}`} />
                    {showtimeTime || '--:--'}
                  </p>
                  <p className="flex items-center gap-2 sm:col-span-2">
                    <Icon name="event_seat" className={`text-lg ${BOOKING_MUTED}`} />
                    Ghế {seats.join(', ') || 'Chưa có'}
                  </p>
                </div>
              </div>

              <div className={`p-5 md:p-6 ${BOOKING_PANEL_SOFT}`}>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-wider ${BOOKING_MUTED}`}>Thanh toán</p>
                    <p className={`mt-2 font-bold ${BOOKING_TITLE}`}>
                      {formatPaymentMethodLabel(
                        paymentSession?.paymentMethod || cachedResult?.paymentMethod,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-wider ${BOOKING_MUTED}`}>Tổng tiền</p>
                    <p className={`mt-2 text-xl font-black ${BOOKING_TITLE_BLACK}`}>
                      {formatCurrency(payableAmount)}
                    </p>
                  </div>
                </div>
                <div className={`mt-4 space-y-1 text-sm ${BOOKING_BORDER_T} pt-4`}>
                  {promotionDiscount > 0 ? (
                    <p className="text-emerald-600 dark:text-emerald-400">
                      Giảm KM {formatCurrency(promotionDiscount)}
                    </p>
                  ) : null}
                  {loyaltyDiscount > 0 ? (
                    <p className="text-emerald-600 dark:text-emerald-400">
                      Dùng {loyaltyPointsUsed.toLocaleString('vi-VN')} điểm (−{formatCurrency(loyaltyDiscount)})
                    </p>
                  ) : null}
                  {loyaltyPointsEarned > 0 ? (
                    <p className={BOOKING_TEXT}>
                      {ticketConfirmed ? 'Điểm thưởng' : 'Dự kiến tích'}{' '}
                      {loyaltyPointsEarned.toLocaleString('vi-VN')} điểm
                      {ticketConfirmed ? '' : ' sau khi xác nhận vé'}
                    </p>
                  ) : promotionDiscount <= 0 && loyaltyDiscount <= 0 ? (
                    <p className={BOOKING_MUTED}>Đã gồm combo (nếu có)</p>
                  ) : null}
                </div>
              </div>
            </div>

            <aside className={`flex flex-col justify-center p-5 md:p-6 ${BOOKING_PANEL_SOFT}`}>
              {isUnpaid && (canShowPayButton || showReservationTimer || canCompleteAtCounter) ? (
                <>
                  {canShowPayButton ? (
                    <a
                      href={payUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <Button fullWidth className="rounded-full">
                        <Icon name="payments" />
                        <span className="min-w-0 flex-1">
                          Thanh toán MoMo · {formatCurrency(payableAmount)}
                        </span>
                        <Icon name="open_in_new" className="shrink-0 text-lg" aria-hidden />
                      </Button>
                    </a>
                  ) : null}
                  {canCompleteAtCounter ? (
                    <Button
                      fullWidth
                      variant="secondary"
                      className="mt-4 rounded-full"
                      disabled={completing}
                      onClick={handleCompleteAtCounter}
                    >
                      <Icon name="point_of_sale" />
                      {completing ? 'Đang xác nhận...' : 'Xác nhận thanh toán tại quầy'}
                    </Button>
                  ) : null}
                  {showReservationTimer && reservationDeadlineMs ? (
                    <ReservationCountdown deadlineMs={reservationDeadlineMs} />
                  ) : showReservationTimer && loading ? (
                    <p className={`mt-4 text-center text-xs ${BOOKING_MUTED}`}>Đang tải thời gian giữ ghế...</p>
                  ) : null}
                </>
              ) : (
                <>
                  <p className={`text-center text-xs font-bold uppercase tracking-wider ${BOOKING_MUTED}`}>
                    {ticketConfirmed ? 'Mã đặt vé' : 'Mã đơn'}
                  </p>
                  <p className={`mt-2 text-center font-mono text-2xl font-black ${BOOKING_TITLE_BLACK}`}>
                    {bookingCode}
                  </p>
                  <p className={`mt-4 text-center text-sm ${BOOKING_MUTED}`}>
                    {resultDetail}
                  </p>
                </>
              )}
            </aside>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {staffSellMode ? (
            <Link to="/booking/showtimes?staffSell=1">
              <Button variant="secondary" className="w-full rounded-full px-8 sm:w-auto">
                <Icon name="point_of_sale" />
                Bán vé khác
              </Button>
            </Link>
          ) : (
            <Link to="/movies">
              <Button variant="secondary" className="w-full rounded-full px-8 sm:w-auto">
                <Icon name="movie" />
                Xem phim khác
              </Button>
            </Link>
          )}
        </div>
      </div>
    </BookingLayout>
  )
}

export default BookingResult
