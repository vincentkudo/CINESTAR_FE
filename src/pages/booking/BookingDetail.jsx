import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon, useToast } from '../../components'
import CinemaPage from '../../components/layout/CinemaPage'
import { getBookingById, cancelBooking } from '../../api/booking'
import { SEAT_TYPE_LABEL_VI } from '../../constants/hallStatusOptions'
import CinemaOrderSummary from './CinemaOrderSummary'
import CinemaTicketOverview from './CinemaTicketOverview'
import BookingTicketCodes from './BookingTicketCodes'
import CinemaTicketStatus from './CinemaTicketStatus'
import useBookingUpdates from './useBookingUpdates'
import {
  BOOKING_RESULT_STORAGE_KEY,
  canCancelBooking,
  formatCurrency,
  formatDateTime,
  getPaymentPayUrl,
  getReservationDeadlineMs,
  resolveCheckoutPricing,
  readAuthRole,
  readAuthUser,
  readJsonStorage,
} from './bookingData'
import { buildTicketPriceRows, resolveTicketState } from './bookingPresentation'

const DETAIL_DATE = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }

function BookingDetailContent({ id }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [paymentSession, setPaymentSession] = useState(null)
  const [paymentChecked, setPaymentChecked] = useState(false)

  useEffect(() => {
    document.title = 'Chi tiết vé - CinemaStar'
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const current = await getBookingById(id, { signal })
        if (!signal.aborted) setBooking(current)
      } catch (cause) {
        if (!signal.aborted) setError(cause?.message || 'Không tải được chi tiết đơn đặt vé.')
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [id])

  const status = resolveTicketState(booking, paymentSession)
  useBookingUpdates(id, {
    poll: !status.confirmed && !status.needsReview && !status.refund && (!status.closed || !paymentChecked),
    setBooking,
    setPaymentSession,
    setPaymentChecked,
  })

  const cachedResult = readJsonStorage(BOOKING_RESULT_STORAGE_KEY)
  const user = readAuthUser()
  const cachedContext = user?.id && cachedResult?.ownerUserId === user.id && cachedResult?.booking?.id === id
    ? cachedResult.context
    : null
  const pricing = resolveCheckoutPricing(booking, paymentSession, cachedContext)
  const unexpired = (getReservationDeadlineMs(booking) ?? Infinity) > Date.now()
  const canContinuePayment = Boolean(booking && paymentChecked && status.canPay && unexpired)
  const payUrl = canContinuePayment ? getPaymentPayUrl(paymentSession) : ''
  const showCancel = canContinuePayment && readAuthRole() === 'CUSTOMER' && canCancelBooking(booking)
  const hasOrder = Boolean(booking || paymentSession)
  const customer = booking?.customerInfo
  const seats = booking?.seatItems || []
  const products = booking?.productItems || []

  async function handleCancel() {
    if (!showCancel || cancelling || !window.confirm('Bạn có chắc muốn hủy đơn đặt vé này?')) return
    setCancelling(true)
    try {
      await cancelBooking(booking.id)
      toast.success('Đã hủy đơn đặt vé')
      navigate('/bookings')
    } catch (cause) {
      toast.error(cause?.message || 'Không thể hủy đơn đặt vé')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <CinemaPage>
      <main id="cinema-content" className="cinema-content cinema-ticket-page" tabIndex={-1}>
        <Link to="/bookings" className="cinema-back-link"><Icon name="arrow_back" aria-hidden="true" /> Vé của tôi</Link>
        <h1 className="cinema-page-title">Chi tiết vé</h1>
        {!hasOrder && (loading ? (
          <p className="cinema-panel cinema-empty" role="status">Đang tải chi tiết vé…</p>
        ) : <p className="cinema-panel cinema-empty" role="alert">{error || 'Không tìm thấy vé.'}</p>)}

        {hasOrder && (
          <div className={booking || paymentSession?.amount != null ? 'cinema-booking-grid' : 'cinema-booking-main cinema-booking-main--wide'}>
            <div className="cinema-booking-main">
              <section className="cinema-panel cinema-step-panel">
                <h2 className="cinema-section-title">Trạng thái đơn</h2>
                <CinemaTicketStatus status={status} announce />
                {status.waiting && <p className="cinema-muted">Hệ thống đang xác nhận vé. Màn hình sẽ tự cập nhật.</p>}
                {status.needsReview && <p className="cinema-muted">Đã thu tiền nhưng vé chưa thể cấp. Vui lòng liên hệ CinemaStar.</p>}
                {status.confirmed && <p className="cinema-muted">Xuất trình mã đặt vé bên dưới khi vào rạp.</p>}
                {(payUrl || showCancel) && (
                  <div className="cinema-step-actions cinema-step-actions--inline">
                    {payUrl && (paymentSession?.paymentMethod === 'SEPAY' ? (
                      <Link className="cinema-action" to={`/booking/result?bookingId=${id}`}>
                        Mở VietQR
                      </Link>
                    ) : (
                      <a className="cinema-action" href={payUrl}>
                        Thanh toán trực tuyến
                      </a>
                    ))}
                    {showCancel && (
                      <button className="cinema-secondary-action cinema-cancel-order" type="button" disabled={cancelling} onClick={handleCancel}>
                        {cancelling ? 'Đang hủy…' : 'Hủy đơn'}
                      </button>
                    )}
                  </div>
                )}
              </section>
              <CinemaTicketOverview booking={booking} bookingId={id} confirmed={status.confirmed} />
              {status.confirmed && ['CUSTOMER', 'USER'].includes(readAuthRole())
                && <BookingTicketCodes key={id} bookingId={id} />}

              {booking && (
                <>
                  <section className="cinema-panel cinema-step-panel">
                    <h2 className="cinema-section-title">Ghế trong đơn</h2>
                    {seats.length ? (
                      <ul className="cinema-ticket-items">
                        {seats.map((seat) => (
                          <li key={seat.id || seat.seatCode}>
                            <div><strong>{seat.seatCode}</strong><p>{SEAT_TYPE_LABEL_VI[seat.seatType] || seat.seatType || '—'}</p></div>
                            <strong>{formatCurrency(seat.seatPriceSnapshot)}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="cinema-muted">Không có dữ liệu ghế.</p>}
                  </section>
                  <section className="cinema-panel cinema-step-panel">
                    <h2 className="cinema-section-title">Combo và sản phẩm</h2>
                    {products.length ? (
                      <ul className="cinema-ticket-items">
                        {products.map((item) => (
                          <li key={item.id || item.productId}>
                            <div><strong>{item.productNameSnapshot || item.productId}</strong><p>Số lượng: {item.quantity}</p></div>
                            <strong>{formatCurrency(item.lineTotal)}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="cinema-muted">Không có sản phẩm đi kèm.</p>}
                  </section>
                  <section className="cinema-panel cinema-step-panel">
                    <h2 className="cinema-section-title">Thông tin đơn</h2>
                    <dl className="cinema-ticket-facts">
                      {booking.timeCreated && <div><dt>Ngày tạo</dt><dd>{formatDateTime(booking.timeCreated, DETAIL_DATE)}</dd></div>}
                      {status.canPay && booking.reservedUntil && <div><dt>Giữ ghế đến</dt><dd>{formatDateTime(booking.reservedUntil, DETAIL_DATE)}</dd></div>}
                      {customer?.fullName && <div><dt>Khách hàng</dt><dd>{customer.fullName}</dd></div>}
                      {customer?.email && <div><dt>Email</dt><dd>{customer.email}</dd></div>}
                      {customer?.phone && <div><dt>Số điện thoại</dt><dd>{customer.phone}</dd></div>}
                    </dl>
                  </section>
                </>
              )}
            </div>
            {(booking || paymentSession?.amount != null) && (
              <CinemaOrderSummary title="Chi tiết thanh toán" rows={buildTicketPriceRows(booking, pricing, status.confirmed)} total={pricing.payableAmount} />
            )}
          </div>
        )}
      </main>
    </CinemaPage>
  )
}

export default function BookingDetail() {
  const { id } = useParams()
  return <BookingDetailContent key={id} id={id} />
}
