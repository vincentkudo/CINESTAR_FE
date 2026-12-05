import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AppFooter,
  AppHeader,
  Button,
  CustomSelect,
  Input,
  PagePagination,
  Text,
  useToast,
} from '../../components'
import { buildBookingsSearchBody, searchMyBookingsByListType } from '../../api/booking'
import {
  PAYMENT_STATUS_BADGE_CLASS,
  PAYMENT_STATUS_LABEL_VI,
} from '../../constants/bookingStatusOptions'
import {
  CUSTOMER_BOOKING_LIST_META,
  CUSTOMER_BOOKING_LIST_OPTIONS,
} from '../../constants/customerBookingListOptions'
import { PAGE_MAIN, PAGE_SHELL } from '../../constants/pageLayout'
import {
  BOOKING_BORDER_B,
  BOOKING_BORDER_T,
  BOOKING_HERO,
  BOOKING_MUTED,
  BOOKING_PANEL_SOFT,
  BOOKING_TEXT,
  BOOKING_TITLE,
  BOOKING_TITLE_BLACK,
} from '../../constants/themeSurfaces'
import { isCustomerRole } from '../../constants/userRoleLabels'
import {
  formatCurrency,
  formatBookingLoyaltyPoints,
  getBookingCinemaName,
  getBookingHallName,
  getBookingLoyaltyPointsEarned,
  getBookingLoyaltyPointsUsed,
  getBookingPayableAmount,
  getBookingPromotionLabel,
  isBookingUnpaid,
} from './bookingData'

const PAGE_SIZE = 12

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

function formatShowtimeRange(booking) {
  const start = booking?.showtimeStartDateTime
  const end = booking?.showtimeEndDateTime
  if (!start && !end) return '—'
  if (start && end) return `${formatDateTime(start)} → ${formatDateTime(end)}`
  return formatDateTime(start || end)
}

function shortId(id) {
  if (!id) return '—'
  return String(id).slice(0, 8).toUpperCase()
}

function seatsText(booking) {
  const seats = booking?.seatItems?.map((seat) => seat.seatCode).filter(Boolean) || []
  return seats.length ? seats.join(', ') : '—'
}

function BookingHistory() {
  const toast = useToast()
  const navigate = useNavigate()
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

  const isActiveList = listType === 'active'
  const listMeta = CUSTOMER_BOOKING_LIST_META[listType] || CUSTOMER_BOOKING_LIST_META.active
  const tableColSpan = 12

  useEffect(() => {
    document.title = 'Vé của tôi - CinemaStar'
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
  }, [debouncedKeyword, listType])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    setLoading(true)

    if (!isCustomerRole()) {
      if (!cancelled) {
        setRows([])
        setLoading(false)
      }
      return () => {
        cancelled = true
        ac.abort()
      }
    }

    const body = buildBookingsSearchBody({
      page,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
    })

    ;(async () => {
      try {
        const data = await searchMyBookingsByListType(listType, body, { signal: ac.signal })
        if (cancelled) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách đặt vé')
        setRows([])
        setTotalPages(0)
        setTotalElements(0)
        setHasNext(false)
        setHasPrevious(false)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [page, debouncedKeyword, listType, toast])

  const isCustomer = isCustomerRole()

  const openBooking = (booking) => {
    if (!booking?.id) return
    if (isBookingUnpaid(booking)) {
      navigate(`/booking/result?bookingId=${booking.id}`)
      return
    }
    navigate(`/bookings/${booking.id}`)
  }

  const loadingLabel = useMemo(
    () => (isActiveList ? 'Đang tải đơn đang xử lý...' : 'Đang tải vé đã thanh toán...'),
    [isActiveList],
  )

  return (
    <div className={PAGE_SHELL}>
      <AppHeader />
      <main className={`${PAGE_MAIN} space-y-8`}>
        <header className={`flex flex-col gap-4 p-6 shadow-xl shadow-primary/10 md:p-8 ${BOOKING_HERO}`}>
          <div>
            <Text variant="h1" className={`text-4xl ${BOOKING_TITLE_BLACK}`}>
              Vé của tôi
            </Text>
            <p className={`mt-2 ${BOOKING_MUTED}`}>{listMeta.description}</p>
          </div>
          <div className="relative z-20 grid grid-cols-1 gap-4 md:grid-cols-2">
            <CustomSelect
              name="bookingListType"
              value={listType}
              onChange={(e) => setListType(e.target.value)}
              options={CUSTOMER_BOOKING_LIST_OPTIONS}
            />
            <Input
              name="bookingSearch"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm mã đơn, tên phim..."
              icon="search"
            />
          </div>
        </header>

        <section className={`overflow-hidden ${BOOKING_PANEL_SOFT}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] text-left">
              <thead className={`text-sm ${BOOKING_BORDER_B} bg-slate-50 dark:bg-white/5 ${BOOKING_TEXT}`}>
                <tr>
                  <th className="px-5 py-4">Mã</th>
                  <th className="px-5 py-4">Rạp</th>
                  <th className="px-5 py-4">Phim</th>
                  <th className="px-5 py-4">Phòng chiếu</th>
                  <th className="px-5 py-4">Suất chiếu</th>
                  <th className="px-5 py-4">Ghế</th>
                  <th className="px-5 py-4">Mã giảm giá</th>
                  <th className="px-5 py-4">Điểm dùng</th>
                  <th className="px-5 py-4">Điểm tích</th>
                  <th className="px-5 py-4">Tổng tiền</th>
                  <th className="px-5 py-4 whitespace-nowrap">Thanh toán</th>
                  <th className="px-5 py-4">Ngày tạo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {loading ? (
                  <tr>
                    <td className={`px-5 py-8 text-center ${BOOKING_MUTED}`} colSpan={tableColSpan}>
                      {loadingLabel}
                    </td>
                  </tr>
                ) : null}
                {!loading && !isCustomer ? (
                  <tr>
                    <td className={`px-5 py-8 text-center ${BOOKING_MUTED}`} colSpan={tableColSpan}>
                      Chỉ tài khoản khách hàng mới xem được vé cá nhân.
                    </td>
                  </tr>
                ) : null}
                {!loading && isCustomer && rows.length === 0 ? (
                  <tr>
                    <td className={`px-5 py-8 text-center ${BOOKING_MUTED}`} colSpan={tableColSpan}>
                      {listMeta.empty}
                    </td>
                  </tr>
                ) : null}
                {!loading && isCustomer
                  ? rows.map((booking) => (
                      <tr
                        key={booking.id}
                        className={`cursor-pointer text-sm hover:bg-slate-50 dark:hover:bg-white/5 ${BOOKING_TEXT}`}
                        onClick={() => openBooking(booking)}
                      >
                        <td className={`px-5 py-4 font-mono font-bold ${BOOKING_TITLE_BLACK}`}>
                          {shortId(booking.id)}
                        </td>
                        <td className={`px-5 py-4 font-medium ${BOOKING_TITLE}`}>
                          {getBookingCinemaName(booking)}
                        </td>
                        <td className={`px-5 py-4 font-semibold ${BOOKING_TITLE}`}>
                          {booking.filmTitle || '—'}
                        </td>
                        <td className={`px-5 py-4 font-medium ${BOOKING_TITLE}`}>
                          {getBookingHallName(booking)}
                        </td>
                        <td className={`px-5 py-4 text-xs ${BOOKING_MUTED}`}>
                          {formatShowtimeRange(booking)}
                        </td>
                        <td className="px-5 py-4">{seatsText(booking)}</td>
                        <td className={`px-5 py-4 text-xs ${BOOKING_MUTED}`}>
                          {getBookingPromotionLabel(booking) || '—'}
                        </td>
                        <td className="px-5 py-4 tabular-nums text-violet-600 dark:text-violet-300">
                          {formatBookingLoyaltyPoints(getBookingLoyaltyPointsUsed(booking))}
                        </td>
                        <td className="px-5 py-4 tabular-nums text-amber-600 dark:text-amber-300">
                          {formatBookingLoyaltyPoints(getBookingLoyaltyPointsEarned(booking))}
                        </td>
                        <td className="px-5 py-4 font-bold text-primary">
                          {formatCurrency(getBookingPayableAmount(booking))}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold ${
                              PAYMENT_STATUS_BADGE_CLASS[booking.paymentStatus] || ''
                            }`}
                          >
                            {PAYMENT_STATUS_LABEL_VI[booking.paymentStatus] || booking.paymentStatus}
                          </span>
                        </td>
                        <td className={`px-5 py-4 text-xs ${BOOKING_MUTED}`}>
                          {formatDateTime(booking.timeCreated)}
                        </td>
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>

          {!loading && rows.length > 0 && (
            <div className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${BOOKING_BORDER_T}`}>
              <Text variant="small" className={`text-sm ${BOOKING_MUTED}`}>
                {totalElements > 0
                  ? `Hiển thị ${rows.length} / ${totalElements} đơn — ${listMeta.title}`
                  : `Đang hiển thị ${rows.length} đơn — ${listMeta.title}`}
              </Text>
              <PagePagination
                page={page}
                totalPages={totalPages}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                loading={loading}
                onPageChange={setPage}
                className="self-end sm:self-auto"
              />
            </div>
          )}
        </section>
      </main>
      <AppFooter />
    </div>
  )
}

export default BookingHistory
