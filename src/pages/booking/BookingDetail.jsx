import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppFooter, AppHeader, Button, Icon, Text, useToast } from '../../components'
import { getBookingById, cancelBooking } from '../../api/booking'
import { getPaymentSession } from '../../api/payment'
import {
  BOOKING_STATUS_BADGE_CLASS,
  BOOKING_STATUS_LABEL_VI,
  PAYMENT_STATUS_BADGE_CLASS,
  PAYMENT_STATUS_LABEL_VI,
} from '../../constants/bookingStatusOptions'
import { PAGE_MAIN, PAGE_SHELL } from '../../constants/pageLayout'
import {
  BOOKING_BORDER_B,
  BOOKING_BORDER_T,
  BOOKING_CARD,
  BOOKING_HERO,
  BOOKING_MUTED,
  BOOKING_PANEL,
  BOOKING_PANEL_SOFT,
  BOOKING_TEXT,
  BOOKING_TITLE,
  BOOKING_TITLE_BLACK,
} from '../../constants/themeSurfaces'
import {
  BOOKING_RESULT_STORAGE_KEY,
  canCancelBooking,
  formatCurrency,
  getBookingCinemaName,
  getBookingGrossAmount,
  getPaymentPayUrl,
  resolveCheckoutPricing,
  readAuthRole,
  readJsonStorage,
} from './bookingData'

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function shortId(id) {
  if (!id) return '—'
  return String(id).slice(0, 8).toUpperCase()
}

function DetailCard({ icon, label, value }) {
  return (
    <div className={`p-5 ${BOOKING_PANEL_SOFT}`}>
      <div className={`mb-3 flex items-center gap-2 ${BOOKING_MUTED}`}>
        <Icon name={icon} className="text-lg" />
        <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className={`break-words font-bold ${BOOKING_TITLE_BLACK}`}>{value || '—'}</p>
    </div>
  )
}

function BookingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [paymentSession, setPaymentSession] = useState(null)

  useEffect(() => {
    document.title = 'Chi tiết đơn đặt vé - CinemaStar'
  }, [])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    setLoading(true)

    ;(async () => {
      try {
        const data = await getBookingById(id, { signal: ac.signal })
        if (!cancelled) {
          setBooking(data)
        }
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được chi tiết đơn đặt vé')
        navigate('/bookings')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [id, navigate, toast])

  useEffect(() => {
    if (!booking?.id) return undefined

    const cachedResult = readJsonStorage(BOOKING_RESULT_STORAGE_KEY)
    if (cachedResult?.booking?.id === booking.id && cachedResult?.paymentSession) {
      setPaymentSession(cachedResult.paymentSession)
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    ;(async () => {
      try {
        const session = await getPaymentSession(booking.id, { signal: ac.signal })
        if (!cancelled) setPaymentSession(session)
      } catch {
        if (!cancelled) setPaymentSession(null)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [booking?.id])

  const handleCancel = async () => {
    if (!booking?.id || cancelling) return
    if (!window.confirm('Bạn có chắc muốn hủy đơn đặt vé này?')) return
    try {
      setCancelling(true)
      await cancelBooking(booking.id)
      toast.success('Đã hủy đơn đặt vé')
      navigate('/bookings')
    } catch (e) {
      toast.error(e?.message || 'Không thể hủy đơn đặt vé')
    } finally {
      setCancelling(false)
    }
  }

  const cachedResult = readJsonStorage(BOOKING_RESULT_STORAGE_KEY)
  const pricing = resolveCheckoutPricing(booking, paymentSession, cachedResult?.context)
  const payUrl = getPaymentPayUrl(paymentSession)
  const canPay = booking?.paymentStatus !== 'PAID' && Boolean(payUrl)
  const showCancel =
    readAuthRole() === 'CUSTOMER' && canCancelBooking(booking) && booking?.paymentStatus !== 'PAID'

  return (
    <div className={PAGE_SHELL}>
      <AppHeader />
      <main className={`${PAGE_MAIN} space-y-8`}>
        <header className={`p-6 shadow-xl shadow-primary/10 md:p-8 ${BOOKING_HERO}`}>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <Text variant="h1" className={`text-4xl ${BOOKING_TITLE_BLACK}`}>
                Chi tiết đơn đặt vé
              </Text>
              <p className="mt-2 font-mono text-xl font-black tracking-[0.24em] text-primary">
                {shortId(booking?.id || id)}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {canPay ? (
                <a href={payUrl} target="_blank" rel="noreferrer">
                  <Button className="rounded-full px-5">
                    <Icon name="payments" />
                    Thanh toán
                    <Icon name="open_in_new" className="shrink-0 text-lg" aria-hidden />
                  </Button>
                </a>
              ) : null}
              {showCancel ? (
                <Button
                  variant="secondary"
                  className="rounded-full px-5"
                  disabled={cancelling}
                  onClick={handleCancel}
                >
                  {cancelling ? 'Đang hủy...' : 'Hủy đơn'}
                </Button>
              ) : null}
              <Link to="/bookings">
                <Button variant="secondary" className="rounded-full px-5">
                  <Icon name="arrow_back" />
                  Lịch sử
                </Button>
              </Link>
            </div>
          </div>
        </header>

        {loading ? (
          <section className={`p-8 text-center ${BOOKING_PANEL_SOFT} ${BOOKING_MUTED}`}>
            Đang tải chi tiết đơn đặt vé...
          </section>
        ) : null}

        {!loading && booking ? (
          <>
            <section className="grid gap-4 md:grid-cols-3">
              <DetailCard icon="theaters" label="Rạp" value={getBookingCinemaName(booking)} />
              <DetailCard icon="event" label="Ngày tạo" value={formatDateTime(booking.timeCreated)} />
              <DetailCard icon="timer" label="Giữ đến" value={formatDateTime(booking.reservedUntil)} />
            </section>

            <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-6">
                <div className={`p-6 ${BOOKING_PANEL_SOFT}`}>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                      Ghế đã đặt
                    </Text>
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${
                        BOOKING_STATUS_BADGE_CLASS[booking.bookingStatus] || ''
                      }`}
                    >
                      {BOOKING_STATUS_LABEL_VI[booking.bookingStatus] || booking.bookingStatus}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className={`${BOOKING_BORDER_B} ${BOOKING_MUTED}`}>
                        <tr>
                          <th className="py-3 pr-4">Mã ghế</th>
                          <th className="py-3 pr-4">Loại</th>
                          <th className="py-3 text-right">Giá</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {(booking.seatItems || []).map((seat) => (
                          <tr key={seat.id || seat.seatCode}>
                            <td className={`py-4 pr-4 font-bold ${BOOKING_TITLE}`}>{seat.seatCode}</td>
                            <td className={`py-4 pr-4 ${BOOKING_TEXT}`}>{seat.seatType}</td>
                            <td className="py-4 text-right font-bold text-primary">
                              {formatCurrency(Number(seat.seatPriceSnapshot || 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className={`p-6 ${BOOKING_PANEL_SOFT}`}>
                  <Text variant="h2" className={`mb-5 text-2xl ${BOOKING_TITLE_BLACK}`}>
                    Combo / sản phẩm
                  </Text>
                  {(booking.productItems || []).length === 0 ? (
                    <p className={`text-sm ${BOOKING_MUTED}`}>Không có sản phẩm đi kèm.</p>
                  ) : (
                    <div className="space-y-3">
                      {booking.productItems.map((item) => (
                        <div
                          key={item.id || item.productId}
                          className={`flex items-center justify-between gap-4 rounded-2xl p-4 ${BOOKING_CARD}`}
                        >
                          <div>
                            <p className={`font-bold ${BOOKING_TITLE}`}>{item.productNameSnapshot || item.productId}</p>
                            <p className={`text-sm ${BOOKING_MUTED}`}>Số lượng: {item.quantity}</p>
                          </div>
                          <p className="font-bold text-primary">
                            {formatCurrency(Number(item.lineTotal || 0))}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <aside className="space-y-6">
                <div className={`p-6 shadow-xl shadow-primary/10 ${BOOKING_PANEL}`}>
                <Text variant="h2" className={`mb-5 text-2xl ${BOOKING_TITLE_BLACK}`}>
                  Tổng quan
                </Text>
                <div className="space-y-4 text-sm">
                  <div>
                    <p className={BOOKING_MUTED}>Rạp</p>
                    <p className={`mt-1 font-bold ${BOOKING_TITLE}`}>{getBookingCinemaName(booking)}</p>
                  </div>
                  <div>
                    <p className={BOOKING_MUTED}>Khách hàng</p>
                    <p className={`mt-1 font-bold ${BOOKING_TITLE}`}>{booking.customerInfo?.fullName || '—'}</p>
                    <p className={BOOKING_MUTED}>{booking.customerInfo?.email || '—'}</p>
                    <p className={BOOKING_MUTED}>{booking.customerInfo?.phone || '—'}</p>
                  </div>
                  <div className={`flex items-center justify-between pt-4 ${BOOKING_BORDER_T}`}>
                    <span className={BOOKING_TEXT}>Trạng thái thanh toán</span>
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${
                        PAYMENT_STATUS_BADGE_CLASS[booking.paymentStatus] || ''
                      }`}
                    >
                      {PAYMENT_STATUS_LABEL_VI[booking.paymentStatus] || booking.paymentStatus}
                    </span>
                  </div>
                  <div className={`flex justify-between ${BOOKING_TEXT}`}>
                    <span>Tiền vé</span>
                    <span>{formatCurrency(Number(booking.ticketSubtotal || 0))}</span>
                  </div>
                  <div className={`flex justify-between ${BOOKING_TEXT}`}>
                    <span>Đồ ăn</span>
                    <span>{formatCurrency(Number(booking.productSubtotal || 0))}</span>
                  </div>
                  {pricing.promotionDiscount > 0 ? (
                    <>
                      <div className={`flex justify-between ${BOOKING_TEXT}`}>
                        <span>Tạm tính</span>
                        <span>{formatCurrency(pricing.grossAmount || getBookingGrossAmount(booking))}</span>
                      </div>
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Giảm giá</span>
                        <span>-{formatCurrency(pricing.promotionDiscount)}</span>
                      </div>
                    </>
                  ) : null}
                  {pricing.loyaltyPointsUsed > 0 ? (
                    <div className="flex justify-between text-violet-600 dark:text-violet-300">
                      <span>Điểm thưởng</span>
                      <span>
                        −{formatCurrency(pricing.loyaltyDiscount)} ({pricing.loyaltyPointsUsed.toLocaleString('vi-VN')} điểm)
                      </span>
                    </div>
                  ) : null}
                  {pricing.loyaltyPointsEarned > 0 ? (
                    <div className="flex justify-between text-amber-600 dark:text-amber-300">
                      <span>{booking?.paymentStatus === 'PAID' ? 'Điểm tích' : 'Dự kiến tích'}</span>
                      <span>+{pricing.loyaltyPointsEarned.toLocaleString('vi-VN')} điểm</span>
                    </div>
                  ) : null}
                  <div className={`flex justify-between pt-4 text-lg font-black ${BOOKING_BORDER_T} ${BOOKING_TITLE_BLACK}`}>
                    <span>Tổng</span>
                    <span className="text-primary">{formatCurrency(pricing.payableAmount)}</span>
                  </div>
                </div>
                </div>
              </aside>
            </section>
          </>
        ) : null}
      </main>
      <AppFooter />
    </div>
  )
}

export default BookingDetail
