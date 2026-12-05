import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Input, PagePagination } from '../../components'
import CinemaPage from '../../components/layout/CinemaPage'
import { buildBookingsSearchBody, searchMyBookingsByListType } from '../../api/booking'
import { CUSTOMER_BOOKING_LIST_META, CUSTOMER_BOOKING_LIST_OPTIONS } from '../../constants/customerBookingListOptions'
import { isCustomerRole } from '../../constants/userRoleLabels'
import CinemaTicketStatus from './CinemaTicketStatus'
import useBookingUpdates from './useBookingUpdates'
import {
  BOOKING_RESULT_STORAGE_KEY,
  formatCurrency,
  formatBookingLoyaltyPoints,
  getBookingCinemaName,
  getBookingHallName,
  getBookingLoyaltyPointsEarned,
  getBookingLoyaltyPointsUsed,
  getBookingPayableAmount,
  getBookingPromotionLabel,
  readAuthUser,
  readJsonStorage,
} from './bookingData'
import { formatBookingCode, formatTicketShowtime, getBookingSeatLabels, resolveTicketState } from './bookingPresentation'

const PAGE_SIZE = 12

function TicketCard({ booking, paymentSession, id, recent = false }) {
  const status = resolveTicketState(booking, paymentSession)
  const seats = getBookingSeatLabels(booking)
  const venue = [getBookingCinemaName(booking), getBookingHallName(booking)].filter((value) => value !== '—')
  const promotion = getBookingPromotionLabel(booking)
  const used = getBookingLoyaltyPointsUsed(booking)
  const earned = getBookingLoyaltyPointsEarned(booking)
  const paymentPage = status.canPay
  const href = paymentPage ? `/booking/result?bookingId=${id}` : `/bookings/${id}`

  return (
    <article className="cinema-panel cinema-ticket-card">
      <header>
        <p className="cinema-muted">{recent ? 'Đơn gần nhất' : status.confirmed ? 'Mã đặt vé' : 'Mã đơn'} <code>{formatBookingCode(id)}</code></p>
        <h2 className="cinema-section-title">{booking?.filmTitle || 'Đơn đặt vé'}</h2>
      </header>
      <CinemaTicketStatus status={status} announce={recent} />
      <dl className="cinema-ticket-facts">
        {venue.length > 0 && <div><dt>Rạp và phòng</dt><dd>{venue.join(' · ')}</dd></div>}
        {booking?.showtimeStartDateTime && <div><dt>Suất chiếu</dt><dd>{formatTicketShowtime(booking)}</dd></div>}
        {seats.length > 0 && <div><dt>Ghế</dt><dd>{seats.join(', ')}</dd></div>}
        {promotion && <div><dt>Khuyến mãi</dt><dd>{promotion}</dd></div>}
        {used > 0 && <div><dt>Điểm đã dùng</dt><dd>{formatBookingLoyaltyPoints(used)}</dd></div>}
        {earned > 0 && <div><dt>{status.confirmed ? 'Điểm thưởng' : 'Dự kiến tích'}</dt><dd>{formatBookingLoyaltyPoints(earned)}</dd></div>}
      </dl>
      <footer>
        {(booking || paymentSession?.amount != null) && (
          <p>Tổng tiền <strong>{formatCurrency(paymentSession?.amount ?? getBookingPayableAmount(booking))}</strong></p>
        )}
        <Link className="cinema-secondary-action" to={href}
          aria-label={`${paymentPage ? 'Xem đơn đặt vé' : 'Xem chi tiết vé'} ${formatBookingCode(id)}`}>
          {paymentPage ? 'Xem đơn đặt vé' : 'Xem chi tiết vé'}
        </Link>
      </footer>
    </article>
  )
}

export default function BookingHistory() {
  const isCustomer = isCustomerRole()
  const [listType, setListType] = useState('history')
  const [rows, setRows] = useState([])
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [recentBooking, setRecentBooking] = useState(null)
  const [recentPayment, setRecentPayment] = useState(null)
  const wasWaiting = useRef(false)
  const [recentId] = useState(() => {
    const saved = readJsonStorage(BOOKING_RESULT_STORAGE_KEY)
    const owner = readAuthUser()?.id
    return owner && saved?.ownerUserId === owner ? saved.booking?.id : null
  })
  const recentStatus = resolveTicketState(recentBooking, recentPayment)
  useBookingUpdates(isCustomer ? recentId : null, {
    poll: recentStatus.waiting || recentStatus.canPay,
    loadBookingImmediately: true,
    setBooking: setRecentBooking,
    setPaymentSession: setRecentPayment,
  })

  useEffect(() => {
    document.title = 'Vé của tôi - CinemaStar'
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keyword.trim())
      setPage(1)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [keyword])

  useEffect(() => {
    if (wasWaiting.current && recentStatus.confirmed) setRefresh((value) => value + 1)
    wasWaiting.current = recentStatus.waiting
  }, [recentStatus.waiting, recentStatus.confirmed])

  useEffect(() => {
    if (!isCustomer) {
      setLoading(false)
      return undefined
    }

    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')

    async function load() {
      try {
        const data = await searchMyBookingsByListType(listType, buildBookingsSearchBody({
          page, size: PAGE_SIZE, keyword: debouncedKeyword,
        }), { signal })
        if (signal.aborted) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (cause) {
        if (!signal.aborted) {
          setError(cause?.message || 'Không tải được danh sách đặt vé.')
          setRows([])
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }

    load()
    return () => controller.abort()
  }, [page, debouncedKeyword, listType, isCustomer, refresh])

  const listMeta = CUSTOMER_BOOKING_LIST_META[listType]
  const showRecent = !debouncedKeyword && recentId &&
    (recentStatus.waiting || recentStatus.needsReview) &&
    (loading || !rows.some((row) => row.id === recentId))

  return (
    <CinemaPage>
      <main id="cinema-content" className="cinema-content cinema-ticket-page" tabIndex={-1}>
        <h1 className="cinema-page-title">Vé của tôi</h1>
        {isCustomer ? (
          <>
            <section className="cinema-panel cinema-step-panel cinema-ticket-filters" aria-label="Lọc vé">
              <div className="cinema-ticket-list-options" role="group" aria-label="Loại đơn đặt vé">
                {CUSTOMER_BOOKING_LIST_OPTIONS.map(({ value, label }) => (
                  <button type="button" key={value} aria-pressed={listType === value} className="cinema-booking-option"
                    onClick={() => { setListType(value); setPage(1) }}>
                    {label}
                  </button>
                ))}
              </div>
              <Input
                id="booking-history-search"
                label="Tìm vé"
                name="bookingSearch"
                type="search"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Tìm mã đơn, tên phim…"
                icon="search"
              />
            </section>

            {showRecent && (
              <div className="cinema-ticket-recent">
                <TicketCard id={recentId} booking={recentBooking} paymentSession={recentPayment} recent />
              </div>
            )}

            <section aria-busy={loading} aria-label={listMeta.title}>
              {loading ? <p className="cinema-panel cinema-empty" role="status">Đang tải vé…</p> : error ? (
                <div className="cinema-panel cinema-empty" role="alert">
                  <p>{error}</p>
                  <button type="button" className="cinema-secondary-action" onClick={() => setRefresh((value) => value + 1)}>Thử lại</button>
                </div>
              ) : rows.length === 0 ? (
                !showRecent && <p className="cinema-panel cinema-empty">{listMeta.empty}</p>
              ) : (
                <>
                  <div className="cinema-ticket-list">
                    {rows.map((row) => {
                      const isRecent = row.id === recentId
                      return (
                        <TicketCard key={row.id} id={row.id}
                          booking={isRecent ? recentBooking || row : row}
                          paymentSession={isRecent ? recentPayment : undefined} />
                      )
                    })}
                  </div>
                  <div className="cinema-ticket-pagination">
                    <p>{totalElements > 0 ? `${rows.length} / ${totalElements}` : rows.length} đơn đặt vé</p>
                    <PagePagination page={page} totalPages={totalPages} hasNext={hasNext}
                      hasPrevious={hasPrevious} onPageChange={setPage} />
                  </div>
                </>
              )}
            </section>
          </>
        ) : <p className="cinema-panel cinema-empty">Chỉ tài khoản khách hàng mới xem được vé cá nhân.</p>}
      </main>
    </CinemaPage>
  )
}
