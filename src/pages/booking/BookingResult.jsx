import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getBookingById, getCheckoutContext } from '../../api/booking'
import { completePaymentSession, getPaymentSession } from '../../api/payment'
import { Icon, useToast } from '../../components'
import CinemaBookingLayout from './CinemaBookingLayout'
import CinemaOrderSummary from './CinemaOrderSummary'
import CinemaTicketStatus from './CinemaTicketStatus'
import CinemaTicketOverview from './CinemaTicketOverview'
import ReservationCountdown from './ReservationCountdown'
import useBookingUpdates from './useBookingUpdates'
import {
  BOOKING_RESULT_STORAGE_KEY,
  formatCurrency,
  formatPaymentMethodLabel,
  getPaymentPayUrl,
  getPaymentQrCodeUrl,
  isOperatorRole,
  isStaffSellMode,
  readAuthUser,
  readJsonStorage,
  resolveCheckoutPricing,
  resolveOnlinePaymentDeadlineMs,
  resolveReservationDeadlineMs,
} from './bookingData'
import { buildTicketPriceRows, mergeVerifiedPaymentSession, resolveTicketState } from './bookingPresentation'

function getResultMessage({ confirmed, needsReview, waiting, refund, closed }, holdExpired) {
  if (confirmed) return ['Vé đã xác nhận', 'Xuất trình mã đặt vé khi vào rạp.']
  if (needsReview) return ['Đã thanh toán', 'Vé chưa thể cấp. Vui lòng liên hệ CinemaStar để được hỗ trợ.']
  if (waiting) return ['Đã thanh toán', 'Đang chờ xác nhận vé. Màn hình sẽ tự cập nhật.']
  if (refund) return ['Trạng thái hoàn tiền', 'Theo dõi trạng thái thanh toán của đơn bên dưới.']
  if (closed || holdExpired) return ['Không thể thanh toán đơn này', 'Bạn có thể chọn suất chiếu và đặt ghế lại.']
  return ['Thanh toán đơn đặt vé', 'Hoàn tất thanh toán trong thời gian giữ ghế để xác nhận vé.']
}

function BookingResultContent({ bookingId, counterSale, vnpayReportedSuccess }) {
  const toast = useToast()
  const [cachedResult] = useState(() => {
    const saved = readJsonStorage(BOOKING_RESULT_STORAGE_KEY)
    const owner = readAuthUser()?.id
    return owner && saved?.ownerUserId === owner && String(saved?.booking?.id) === bookingId ? saved : null
  })
  const staffSellMode = isOperatorRole() && (counterSale || Boolean(cachedResult?.staffSellMode))
  const [booking, setBooking] = useState(cachedResult?.booking || null)
  const [paymentSession, setPaymentSession] = useState(cachedResult?.paymentSession || null)
  const [checkoutContext, setCheckoutContext] = useState(cachedResult?.context || null)
  const [checkoutDeadline, setCheckoutDeadline] = useState(null)
  const [loading, setLoading] = useState(Boolean(bookingId))
  const [error, setError] = useState('')
  const [completing, setCompleting] = useState(false)
  const [holdExpired, setHoldExpired] = useState(false)

  useEffect(() => {
    document.title = 'Kết quả đặt vé - CinemaStar'
  }, [])

  useEffect(() => {
    if (!bookingId) return undefined
    const controller = new AbortController()
    const { signal } = controller

    async function load() {
      try {
        if (staffSellMode) {
          const current = await getBookingById(bookingId, { signal })
          if (!signal.aborted && current) setBooking(current)
          return
        }
        const context = await getCheckoutContext(bookingId, { signal })
        if (signal.aborted) return
        if (context?.booking) setBooking(context.booking)
        if (context?.paymentSession) {
          setPaymentSession((current) => mergeVerifiedPaymentSession(context.paymentSession, current))
        }
        if (context) {
          setCheckoutContext(context)
          setCheckoutDeadline(resolveReservationDeadlineMs({ secondsToExpire: context.secondsToExpire }))
        }
      } catch (checkoutError) {
        if (signal.aborted) return
        if (staffSellMode) {
          setError(checkoutError?.message || 'Không tải được đơn đặt vé.')
          return
        }
        try {
          const current = await getBookingById(bookingId, { signal })
          if (!signal.aborted && current) setBooking(current)
        } catch (bookingError) {
          if (!signal.aborted) setError(bookingError?.message || 'Không tải được đơn đặt vé.')
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }

    load()
    return () => controller.abort()
  }, [bookingId, staffSellMode])

  const status = resolveTicketState(booking, paymentSession)
  useBookingUpdates(bookingId, {
    poll: !status.confirmed && !status.needsReview && !status.refund,
    setBooking,
    setPaymentSession,
  })

  const sepay = paymentSession?.paymentMethod === 'SEPAY'
  const onlinePayment = !staffSellMode || paymentSession?.paymentMethod === 'VNPAY' || sepay
  const deadline = onlinePayment
    ? resolveOnlinePaymentDeadlineMs({ booking, paymentSession, checkoutDeadline })
    : checkoutDeadline ?? resolveReservationDeadlineMs({ booking, paymentSession })
  useEffect(() => {
    if (!deadline || !status.canPay) return undefined
    const tick = () => setHoldExpired(Date.now() >= deadline)
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [deadline, status.canPay])

  const verifyingPayment = vnpayReportedSuccess && !status.paid && !status.refund
    && paymentSession?.status !== 'FAILED'
  const visibleStatus = verifyingPayment
    ? { ...status, payment: { label: 'Đang xác minh thanh toán', tone: 'pending', icon: 'schedule' } }
    : status
  const showExpired = status.canPay && holdExpired
  const canComplete = staffSellMode && !onlinePayment && status.canPay && !showExpired && Boolean(bookingId)
  const canPayOnline = status.canPay && !showExpired && !verifyingPayment
  const payUrl = canPayOnline && !sepay ? getPaymentPayUrl(paymentSession) : ''
  const qrUrl = canPayOnline && sepay ? getPaymentQrCodeUrl(paymentSession) || getPaymentPayUrl(paymentSession) : ''
  const pricing = resolveCheckoutPricing(booking, paymentSession, checkoutContext)
  const hasOrder = Boolean(booking || paymentSession)
  const hasPrice = Boolean(booking || paymentSession?.amount != null)
  const [message, description] = verifyingPayment
    ? ['Đang xác minh thanh toán', 'CinemaStar đang kiểm tra kết quả với VNPAY và sẽ tự cập nhật trạng thái đơn.']
    : getResultMessage(status, showExpired)

  async function completeAtCounter() {
    if (!canComplete || completing) return
    setCompleting(true)
    try {
      await completePaymentSession(bookingId)
      const [current, session] = await Promise.all([
        getBookingById(bookingId).catch(() => null),
        getPaymentSession(bookingId).catch(() => null),
      ])
      if (current) setBooking(current)
      if (session) setPaymentSession((previous) => mergeVerifiedPaymentSession(session, previous))
      toast.success('Đã ghi nhận thanh toán tại quầy.')
    } catch (cause) {
      toast.error(cause?.message || 'Không xác nhận được thanh toán.')
    } finally {
      setCompleting(false)
    }
  }

  const summary = hasPrice && (
    <CinemaOrderSummary
      title="Chi tiết thanh toán"
      rows={[
        { label: 'Phương thức', value: formatPaymentMethodLabel(paymentSession?.paymentMethod || cachedResult?.paymentMethod) },
        ...buildTicketPriceRows(booking, pricing, status.confirmed),
      ]}
      total={pricing.payableAmount}
    />
  )

  return (
    <CinemaBookingLayout
      title="Kết quả đặt vé"
      counterSale={staffSellMode}
      backTo={staffSellMode ? '/booking/showtimes?staffSell=1' : '/bookings'}
      backLabel={staffSellMode ? 'Bán vé khác' : 'Vé của tôi'}
      aside={summary}
    >
      {!bookingId && <p className="cinema-panel cinema-empty">Thiếu mã đơn đặt vé.</p>}
      {bookingId && loading && !hasOrder && (
        <p className="cinema-panel cinema-empty" role="status">Đang tải đơn đặt vé…</p>
      )}
      {bookingId && !loading && !hasOrder && (
        <p className="cinema-panel cinema-empty" role="alert">{error || 'Chưa tải được thông tin đơn đặt vé.'}</p>
      )}
      {hasOrder && (
        <>
          <section className="cinema-panel cinema-step-panel">
            <h2 className="cinema-section-title">{message}</h2>
            <p className="cinema-muted">{description}</p>
            <CinemaTicketStatus status={visibleStatus} announce />
            {qrUrl && (
              <div className="cinema-box-note">
                <p>Quét VietQR bằng ứng dụng ngân hàng để chuyển {formatCurrency(pricing.payableAmount)}.</p>
                <img src={qrUrl} alt="Mã VietQR thanh toán đơn đặt vé" width="240"
                  style={{ maxWidth: '100%', height: 'auto' }} />
                <p>Nội dung chuyển khoản <strong>{paymentSession.orderInvoiceNumber}</strong></p>
                <p className="cinema-muted">Trạng thái vé sẽ tự cập nhật sau khi nhận tiền.</p>
              </div>
            )}
            {(payUrl || canComplete) && (
              <div className="cinema-step-actions cinema-step-actions--inline">
                {payUrl && (
                  <a href={payUrl} className="cinema-action">
                    Thanh toán trực tuyến · {formatCurrency(pricing.payableAmount)}
                  </a>
                )}
                {canComplete && (
                  <button type="button" className="cinema-secondary-action" disabled={completing} onClick={completeAtCounter}>
                    {completing ? 'Đang xác nhận…' : 'Xác nhận thanh toán tại quầy'}
                  </button>
                )}
              </div>
            )}
            {status.canPay && !verifyingPayment && deadline && <ReservationCountdown deadlineMs={deadline} onlinePayment={onlinePayment} />}
          </section>
          <CinemaTicketOverview booking={booking} bookingId={bookingId} confirmed={status.confirmed} />
          <div className="cinema-step-actions cinema-step-actions--inline">
            {status.confirmed && !staffSellMode && (
              <Link to={`/bookings/${bookingId}`} className="cinema-action">Xem chi tiết vé</Link>
            )}
            <Link to={staffSellMode ? '/booking/showtimes?staffSell=1' : '/movies'} className="cinema-secondary-action">
              {staffSellMode ? 'Bán vé khác' : 'Xem phim khác'}
            </Link>
          </div>
        </>
      )}
    </CinemaBookingLayout>
  )
}

export default function BookingResult() {
  const [searchParams] = useSearchParams()
  const bookingId = searchParams.get('bookingId')
  const vnpayReportedSuccess = searchParams.get('vnp_ResponseCode') === '00'
    && searchParams.get('vnp_TransactionStatus') === '00'
  return (
    <BookingResultContent
      key={bookingId || 'missing'}
      bookingId={bookingId}
      counterSale={isStaffSellMode(searchParams)}
      vnpayReportedSuccess={vnpayReportedSuccess}
    />
  )
}
