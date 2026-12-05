import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createBookingAndResolve } from '../../api/booking'
import { createPaymentSession, getPaymentSession, previewPromotion } from '../../api/payment'
import { getCurrentUser, getUserById } from '../../api/user'
import StaffCustomerSection from '../../components/booking/StaffCustomerSection'
import { Button, CustomerRankBadge, Icon, Input, SearchableSelect, Text, useToast } from '../../components'
import { formatLoyaltyEarnRule } from '../../utils/customerRankDisplay'
import { useBookingPromotionOptions } from '../../hooks/useBookingPromotionOptions'
import {
  BOOKING_BORDER_T,
  BOOKING_CARD,
  BOOKING_INPUT,
  BOOKING_MUTED,
  BOOKING_PANEL,
  BOOKING_PANEL_SOFT,
  BOOKING_TEXT,
  BOOKING_TITLE_BLACK,
} from '../../constants/themeSurfaces'
import BookingLayout from './BookingLayout'
import {
  BOOKING_DRAFT_STORAGE_KEY,
  BOOKING_RESULT_STORAGE_KEY,
  MOMO_PAYMENT_METHOD,
  MOVIE_FALLBACK,
  appendStaffSellQuery,
  formatCurrency,
  formatShowtimeTime,
  getFilmPoster,
  getFilmTitle,
  isOperatorRole,
  isStaffSellMode,
  readAuthRole,
  enrichBookingWithPaymentSession,
  readJsonStorage,
  removeJsonStorage,
  writeJsonStorage,
  calcLoyaltyDiscountAmount,
  calcLoyaltyEarnedPreview,
  calcMaxRedeemableLoyaltyPoints,
  normalizeLoyaltyPoints,
} from './bookingData'

function getCurrentUserDefaults() {
  try {
    const raw = localStorage.getItem('currentUser')
    const user = raw ? JSON.parse(raw) : null
    return {
      fullName: user?.fullName || user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    }
  } catch {
    return { fullName: '', email: '', phone: '' }
  }
}

function validateCustomerInfo(customerInfo) {
  const fullName = customerInfo.fullName.trim()
  const email = customerInfo.email.trim()
  const phone = customerInfo.phone.trim()
  if (!fullName || !email || !phone) {
    return 'Vui lòng nhập đầy đủ thông tin khách hàng'
  }
  return null
}

function buildCreateBookingPayload(draft, customerInfo, customerId = null) {
  const cinemaId = draft.cinema?.id || draft.showtime?.cinemaId || draft.hall?.cinemaId
  const payload = {
    showtimeId: draft.showtime.id,
    cinemaId,
    customerInfo: {
      fullName: customerInfo.fullName.trim(),
      email: customerInfo.email.trim(),
      phone: customerInfo.phone.trim(),
    },
    seatItems: draft.seatItems,
    productItems: draft.productItems || [],
  }
  if (customerId) {
    payload.customerId = customerId
  }
  return payload
}

function computePayTotals(draft, appliedPromotion, loyaltyPointsUsed = 0, customerRank = null) {
  const totals = draft?.totals || {}
  const subtotal = Number(
    totals.subtotal ?? Number(totals.ticketTotal || 0) + Number(totals.foodTotal || 0),
  )
  let promotionDiscount = 0
  let afterPromotion = subtotal
  if (appliedPromotion?.finalAmount != null) {
    promotionDiscount = Number(appliedPromotion.discountAmount || 0)
    afterPromotion = Number(appliedPromotion.finalAmount)
  } else {
    promotionDiscount = Number(totals.promotionDiscount || 0)
    afterPromotion = Number(totals.total ?? subtotal)
  }
  const appliedPoints = normalizeLoyaltyPoints(loyaltyPointsUsed)
  const loyaltyDiscount = calcLoyaltyDiscountAmount(
    Math.min(appliedPoints, Math.max(0, Math.floor(afterPromotion))),
  )
  const total = Math.max(0, afterPromotion - loyaltyDiscount)
  return {
    subtotal,
    promotionDiscount,
    afterPromotion,
    loyaltyDiscount,
    loyaltyPointsApplied: loyaltyDiscount,
    earnedPointsPreview: calcLoyaltyEarnedPreview(total, customerRank),
    total,
  }
}

function totalsFromPromotionPreview(draft, preview) {
  const base = draft?.totals || {}
  const subtotal = Number(
    base.subtotal ?? Number(base.ticketTotal || 0) + Number(base.foodTotal || 0),
  )
  const originalAmount = Number(preview?.originalAmount ?? subtotal)
  const promotionDiscount = Number(preview?.discountAmount || 0)
  const total = Number(preview?.finalAmount ?? Math.max(0, originalAmount - promotionDiscount))
  return {
    ...base,
    subtotal,
    promotionDiscount,
    total,
  }
}

function mergeDraftWithPromotion(draft, { promotionCode, appliedPromotion }) {
  const { subtotal, promotionDiscount, total } = computePayTotals(draft, appliedPromotion)
  return {
    ...draft,
    promotionCode: promotionCode ?? '',
    promotionPreview: appliedPromotion || null,
    totals: {
      ...draft.totals,
      subtotal,
      promotionDiscount,
      total,
    },
  }
}

function Payment() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const filmId = searchParams.get('filmId')
  const staffSellMode = isStaffSellMode(searchParams) && isOperatorRole()
  const [draft, setDraft] = useState(() => readJsonStorage(BOOKING_DRAFT_STORAGE_KEY))
  const [customerInfo, setCustomerInfo] = useState(() =>
    staffSellMode ? { fullName: '', email: '', phone: '' } : getCurrentUserDefaults(),
  )
  const [customerId, setCustomerId] = useState(null)
  const [selectedPromotionId, setSelectedPromotionId] = useState('')
  const [promotionBookingId, setPromotionBookingId] = useState(null)
  const [ensuringPromotionBooking, setEnsuringPromotionBooking] = useState(false)
  const [appliedPromotion, setAppliedPromotion] = useState(null)
  const [pendingBooking, setPendingBooking] = useState(null)
  const [applyingPromotion, setApplyingPromotion] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [availableLoyaltyPoints, setAvailableLoyaltyPoints] = useState(0)
  const [customerRankProfile, setCustomerRankProfile] = useState(null)
  const [loyaltyPointsInput, setLoyaltyPointsInput] = useState('')
  const [loadingLoyaltyPoints, setLoadingLoyaltyPoints] = useState(false)

  useEffect(() => {
    document.title = staffSellMode ? 'Bán Vé Tại Quầy - CinemaStar' : 'Thanh Toán - CinemaStar'
  }, [staffSellMode])

  useEffect(() => {
    if (isStaffSellMode(searchParams) && !isOperatorRole()) {
      toast.error('Chỉ nhân viên/manager/admin mới dùng được bán vé tại quầy')
      navigate('/login', { state: { from: '/booking/showtimes?staffSell=1' } })
    }
  }, [navigate, searchParams, toast])

  useEffect(() => {
    setDraft(readJsonStorage(BOOKING_DRAFT_STORAGE_KEY))
  }, [])

  const showtime = draft?.showtime
  const hall = draft?.hall
  const cinema = draft?.cinema
  const selectedSeats = draft?.selectedSeats || []
  const appliedPromotionCode = String(appliedPromotion?.promotionCode || '').trim()
  const canUseBookingFlow = staffSellMode || readAuthRole() === 'CUSTOMER'
  const canApplyPromotion = !staffSellMode && readAuthRole() === 'CUSTOMER'
  const canUseLoyaltyPoints =
    !staffSellMode || Boolean(customerId)

  const {
    promotionDiscount,
    loyaltyDiscount,
    loyaltyPointsApplied,
    earnedPointsPreview,
    afterPromotion,
    total,
  } = useMemo(
    () => computePayTotals(draft, appliedPromotion, loyaltyPointsInput, customerRankProfile),
    [draft, appliedPromotion, loyaltyPointsInput, customerRankProfile],
  )

  const maxRedeemablePoints = useMemo(
    () => calcMaxRedeemableLoyaltyPoints(afterPromotion, availableLoyaltyPoints),
    [afterPromotion, availableLoyaltyPoints],
  )

  useEffect(() => {
    if (!canUseLoyaltyPoints) {
      setAvailableLoyaltyPoints(0)
      setCustomerRankProfile(null)
      setLoyaltyPointsInput('')
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    ;(async () => {
      setLoadingLoyaltyPoints(true)
      try {
        let points = 0
        let rank = null
        if (staffSellMode && customerId) {
          const profile = await getUserById(customerId, { signal: ac.signal })
          points = normalizeLoyaltyPoints(profile?.loyaltyPoints)
          rank = profile?.customerRank || null
        } else if (!staffSellMode) {
          const profile = await getCurrentUser({ signal: ac.signal })
          points = normalizeLoyaltyPoints(profile?.loyaltyPoints)
          rank = profile?.customerRank || null
        }
        if (!cancelled) {
          setAvailableLoyaltyPoints(points)
          setCustomerRankProfile(rank)
        }
      } catch {
        if (!cancelled) {
          setAvailableLoyaltyPoints(0)
          setCustomerRankProfile(null)
        }
      } finally {
        if (!cancelled) setLoadingLoyaltyPoints(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [canUseLoyaltyPoints, customerId, staffSellMode])

  useEffect(() => {
    const current = normalizeLoyaltyPoints(loyaltyPointsInput)
    if (current > maxRedeemablePoints) {
      setLoyaltyPointsInput(maxRedeemablePoints > 0 ? String(maxRedeemablePoints) : '')
    }
  }, [maxRedeemablePoints, loyaltyPointsInput])

  const {
    options: promotionOptions,
    loading: promotionOptionsLoading,
    loadingMore: promotionLoadingMore,
    hasMore: promotionHasMore,
    onSearchChange: onPromotionSearchChange,
    onLoadMore: onPromotionLoadMore,
    mergeOption: mergePromotionOption,
    findOptionByValue: findPromotionOption,
  } = useBookingPromotionOptions({
    bookingId: promotionBookingId,
    enabled: Boolean(promotionBookingId) && canApplyPromotion,
  })

  const filmTitle = showtime ? getFilmTitle(showtime) : MOVIE_FALLBACK.title
  const poster = showtime ? getFilmPoster(showtime) : MOVIE_FALLBACK.poster
  const showtimeTime = formatShowtimeTime(showtime?.startDateTime)
  const cinemaId = draft?.cinema?.id || draft?.showtime?.cinemaId || draft?.hall?.cinemaId

  const persistDraft = useCallback(
    (nextApplied, code, previewAfterClear) => {
      if (!draft) return
      let nextDraft = mergeDraftWithPromotion(draft, {
        promotionCode: code ?? appliedPromotionCode,
        appliedPromotion: nextApplied,
      })
      if (previewAfterClear && !nextApplied) {
        nextDraft = {
          ...nextDraft,
          promotionCode: '',
          promotionPreview: null,
          totals: totalsFromPromotionPreview(draft, previewAfterClear),
        }
      }
      setDraft(nextDraft)
      writeJsonStorage(BOOKING_DRAFT_STORAGE_KEY, nextDraft)
    },
    [draft, appliedPromotionCode],
  )

  useEffect(() => {
    if (pendingBooking?.id) {
      setPromotionBookingId(pendingBooking.id)
    }
  }, [pendingBooking?.id])

  useEffect(() => {
    if (!appliedPromotion?.promotionId) return
    const id = String(appliedPromotion.promotionId)
    setSelectedPromotionId(id)
    mergePromotionOption(
      id,
      appliedPromotion.promotionCode && appliedPromotion.promotionName
        ? `${appliedPromotion.promotionCode} — ${appliedPromotion.promotionName}`
        : appliedPromotion.promotionCode || appliedPromotion.promotionName,
      appliedPromotion.promotionCode,
      appliedPromotion.promotionName,
    )
  }, [appliedPromotion, mergePromotionOption])

  const resetPendingState = useCallback(() => {
    setPendingBooking(null)
    setPromotionBookingId(null)
    setSelectedPromotionId('')
    setAppliedPromotion(null)
  }, [])

  const updateCustomerInfo = (field, value) => {
    setCustomerInfo((prev) => ({ ...prev, [field]: value }))
    resetPendingState()
  }

  const handleStaffCustomerInfoChange = (nextInfo) => {
    setCustomerInfo(nextInfo)
    resetPendingState()
  }

  const handleStaffCustomerIdChange = (nextCustomerId) => {
    setCustomerId(nextCustomerId)
    setLoyaltyPointsInput('')
    resetPendingState()
  }

  const handleLoyaltyPointsChange = (e) => {
    const raw = String(e.target.value || '').replace(/\D/g, '')
    if (!raw) {
      setLoyaltyPointsInput('')
      return
    }
    const next = Math.min(normalizeLoyaltyPoints(raw), maxRedeemablePoints)
    setLoyaltyPointsInput(String(next))
  }

  const handleUseMaxLoyaltyPoints = () => {
    setLoyaltyPointsInput(maxRedeemablePoints > 0 ? String(maxRedeemablePoints) : '')
  }

  const ensurePendingBooking = useCallback(async () => {
    if (pendingBooking?.id) return pendingBooking
    const customerError = validateCustomerInfo(customerInfo)
    if (customerError) {
      throw { message: customerError }
    }
    const payload = buildCreateBookingPayload(draft, customerInfo, staffSellMode ? customerId : null)
    const booking = await createBookingAndResolve(payload, {
      isOperator: staffSellMode,
      showtimeId: draft?.showtime?.id,
      cinemaId,
      phone: customerInfo.phone,
    })
    setPendingBooking(booking)
    return booking
  }, [cinemaId, customerId, customerInfo, draft, pendingBooking, staffSellMode])

  const ensureBookingForPromotions = useCallback(async () => {
    if (!canApplyPromotion) return null
    if (promotionBookingId) return promotionBookingId
    if (ensuringPromotionBooking) return null
    const customerError = validateCustomerInfo(customerInfo)
    if (customerError) {
      toast.error(customerError)
      return null
    }
    setEnsuringPromotionBooking(true)
    try {
      const booking = await ensurePendingBooking()
      setPromotionBookingId(booking.id)
      return booking.id
    } catch (e) {
      toast.error(e?.message || 'Không tạo được đơn giữ ghế')
      return null
    } finally {
      setEnsuringPromotionBooking(false)
    }
  }, [canApplyPromotion, promotionBookingId, ensuringPromotionBooking, customerInfo, ensurePendingBooking, toast])

  const handlePromotionSelect = (e) => {
    setSelectedPromotionId(String(e.target.value || ''))
    setAppliedPromotion(null)
  }

  const handleApplyPromotion = async () => {
    const selected = findPromotionOption(selectedPromotionId)
    const code = String(selected?.promotionCode || '').trim()
    if (!selectedPromotionId && !code) {
      toast.error('Vui lòng chọn mã khuyến mãi')
      return
    }
    if (!canApplyPromotion) {
      toast.error('Mã khuyến mãi chỉ áp dụng khi khách tự đặt vé online')
      return
    }
    const customerError = validateCustomerInfo(customerInfo)
    if (customerError) {
      toast.error(customerError)
      return
    }

    setApplyingPromotion(true)
    try {
      let bookingId = pendingBooking?.id
      if (!bookingId) {
        const booking = await ensurePendingBooking()
        bookingId = booking.id
      }
      const preview = await previewPromotion({
        bookingId,
        promotionId: selectedPromotionId || undefined,
        promotionCode: code || undefined,
      })
      const discount = Number(preview?.discountAmount || 0)
      if (discount <= 0) {
        const note = String(preview?.note || '').trim()
        toast.error(note || 'Mã không áp dụng được cho đơn này')
        setAppliedPromotion(null)
        persistDraft(null, code)
        return
      }
      setAppliedPromotion(preview)
      if (preview?.promotionId) {
        setSelectedPromotionId(String(preview.promotionId))
      }
      persistDraft(preview, preview?.promotionCode || code)
      toast.success('Đã áp dụng mã khuyến mãi')
    } catch (e) {
      setAppliedPromotion(null)
      persistDraft(null, code)
      toast.error(e?.message || 'Không áp dụng được mã khuyến mãi')
    } finally {
      setApplyingPromotion(false)
    }
  }

  const handleClearPromotion = async () => {
    setSelectedPromotionId('')
    setAppliedPromotion(null)

    const bookingId = pendingBooking?.id
    if (!bookingId) {
      persistDraft(null, '')
      return
    }

    setApplyingPromotion(true)
    try {
      const preview = await previewPromotion({ bookingId })
      persistDraft(null, '', preview)
    } catch (e) {
      persistDraft(null, '')
      toast.error(e?.message || 'Không cập nhật được tổng tiền')
    } finally {
      setApplyingPromotion(false)
    }
  }

  const handleConfirmPayment = async () => {
    if (!canUseBookingFlow) {
      toast.error('Vui lòng đăng nhập tài khoản khách hàng để đặt vé')
      navigate('/login', { state: { from: '/booking/payment' } })
      return
    }
    if (!draft?.showtime?.id) {
      toast.error('Vui lòng chọn suất chiếu trước khi thanh toán')
      navigate(staffSellMode ? '/booking/showtimes?staffSell=1' : '/booking/showtimes')
      return
    }
    if (!draft?.seatItems?.length) {
      toast.error('Vui lòng chọn ghế trước khi thanh toán')
      navigate(
        appendStaffSellQuery(
          `/booking/seats?showtimeId=${draft.showtime.id}${filmId ? `&filmId=${filmId}` : ''}`,
          searchParams,
        ),
      )
      return
    }
    const customerError = validateCustomerInfo(customerInfo)
    if (customerError) {
      toast.error(customerError)
      return
    }
    if (selectedPromotionId && !appliedPromotionCode && !staffSellMode) {
      toast.error('Vui lòng bấm «Áp dụng» mã khuyến mãi (cần tạo đơn giữ ghế trước)')
      return
    }

    setSubmitting(true)
    try {
      const booking = await ensurePendingBooking()
      const attemptStorageKey = "cinemastar:checkout-attempt:" + booking.id
      const points = loyaltyPointsApplied > 0 ? loyaltyPointsApplied : undefined
      const options = JSON.stringify([appliedPromotionCode || null, points || 0])
      const previousAttempt = readJsonStorage(attemptStorageKey)
      const idempotencyKey = previousAttempt?.options === options
        ? previousAttempt.idempotencyKey
        : globalThis.crypto?.randomUUID?.()
      if (idempotencyKey) {
        writeJsonStorage(attemptStorageKey, { options, idempotencyKey })
      }
      await createPaymentSession({
        bookingId: booking.id,
        idempotencyKey,
        promotionCode: appliedPromotionCode || undefined,
        loyaltyPointsUsed: points,
      })
      const paymentSession = await getPaymentSession(booking.id).catch(() => null)
      const bookingForResult = enrichBookingWithPaymentSession(booking, paymentSession, {
        promotionCode: appliedPromotionCode || undefined,
      })
      writeJsonStorage(BOOKING_RESULT_STORAGE_KEY, {
        booking: bookingForResult,
        paymentSession,
        context: mergeDraftWithPromotion(draft, {
          promotionCode: appliedPromotionCode,
          appliedPromotion,
        }),
        paymentMethod: MOMO_PAYMENT_METHOD.code,
        staffSellMode,
      })
      removeJsonStorage(BOOKING_DRAFT_STORAGE_KEY)
      removeJsonStorage(attemptStorageKey)
      toast.success(staffSellMode ? 'Đã tạo đơn cho khách' : 'Đã giữ ghế. Vui lòng thanh toán.')
      navigate(`/booking/result?bookingId=${booking.id}`)
    } catch (e) {
      toast.error(e?.message || 'Đặt vé thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const backToSeatsUrl = appendStaffSellQuery(
    showtime?.id
      ? `/booking/seats?showtimeId=${showtime.id}${filmId ? `&filmId=${filmId}` : ''}`
      : '/booking/seats',
    searchParams,
  )

  const aside = (
    <div className={`p-5 shadow-xl shadow-primary/10 ${BOOKING_PANEL}`}>
      <Text variant="h3" className={`mb-5 text-xl ${BOOKING_TITLE_BLACK}`}>
        Chi tiết đơn hàng
      </Text>
      <div className="flex gap-4">
        <img alt={filmTitle} className="h-28 w-20 rounded-xl object-cover" src={poster} />
        <div>
          <p className={`font-black ${BOOKING_TITLE_BLACK}`}>{filmTitle}</p>
          <p className={`mt-2 text-sm ${BOOKING_MUTED}`}>{cinema?.name || 'Rạp chiếu'}</p>
          <p className={`text-sm ${BOOKING_MUTED}`}>
            {showtimeTime || '--:--'} · {hall?.name || 'Phòng chiếu'}
          </p>
        </div>
      </div>

      <div className={`mt-6 space-y-3 pt-5 text-sm ${BOOKING_BORDER_T}`}>
        <div className={`flex justify-between ${BOOKING_TEXT}`}>
          <span>Ghế</span>
          <span className={`font-bold ${BOOKING_TITLE_BLACK}`}>{selectedSeats.join(', ') || 'Chưa chọn'}</span>
        </div>
        <div className={`flex justify-between ${BOOKING_TEXT}`}>
          <span>Tiền vé</span>
          <span>{formatCurrency(draft?.totals?.ticketTotal || 0)}</span>
        </div>
        <div className={`flex justify-between ${BOOKING_TEXT}`}>
          <span>Đồ ăn</span>
          <span>{formatCurrency(draft?.totals?.foodTotal || 0)}</span>
        </div>
        {promotionDiscount > 0 ? (
          <div className="flex justify-between text-emerald-400">
            <span>Giảm giá KM</span>
            <span>−{formatCurrency(promotionDiscount)}</span>
          </div>
        ) : null}
        {loyaltyDiscount > 0 ? (
          <div className="flex justify-between text-emerald-400">
            <span>Điểm thưởng ({loyaltyPointsApplied.toLocaleString('vi-VN')} điểm)</span>
            <span>−{formatCurrency(loyaltyDiscount)}</span>
          </div>
        ) : null}
        {loyaltyPointsApplied > 0 ? (
          <div className={`flex justify-between text-xs ${BOOKING_MUTED}`}>
            <span>Dự kiến tích thêm</span>
            <span>+{earnedPointsPreview.toLocaleString('vi-VN')} điểm</span>
          </div>
        ) : null}
        <div className={`flex justify-between pt-4 text-lg font-black ${BOOKING_BORDER_T} ${BOOKING_TITLE_BLACK}`}>
          <span>Cần thanh toán</span>
          <span className="text-primary">{formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  )

  return (
    <BookingLayout
      eyebrow={staffSellMode ? 'Bán vé tại quầy' : 'Bước 03'}
      title={staffSellMode ? 'Thanh toán cho khách' : 'Thanh Toán'}
      subtitle={
        staffSellMode
          ? 'Nhập hoặc tra cứu khách, tạo đơn giữ ghế. Khách có thể quét MoMo QR hoặc staff xác nhận thanh toán tại quầy.'
          : 'Hoàn tất giao dịch trong thời gian giữ ghế. Sau khi thanh toán thành công, vé điện tử sẽ được gửi về tài khoản của bạn.'
      }
      aside={aside}
    >
      <div className="space-y-8">
        {!draft ? (
          <section className="rounded-3xl border border-red-500/20 bg-red-500/10 p-5 text-red-200 md:p-8">
            Chưa có thông tin đặt vé.{' '}
            <Link
              to={staffSellMode ? '/booking/showtimes?staffSell=1' : '/booking/showtimes'}
              className="font-bold text-primary hover:underline"
            >
              Chọn suất chiếu
            </Link>
          </section>
        ) : null}

        {staffSellMode ? (
          <StaffCustomerSection
            customerInfo={customerInfo}
            customerId={customerId}
            onCustomerInfoChange={handleStaffCustomerInfoChange}
            onCustomerIdChange={handleStaffCustomerIdChange}
            disabled={submitting || applyingPromotion}
          />
        ) : (
          <section className={`p-5 md:p-8 ${BOOKING_PANEL}`}>
            <div className="mb-8">
              <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                Thông tin khách hàng
              </Text>
              <p className={`mt-2 text-sm ${BOOKING_MUTED}`}>
                Hệ thống yêu cầu họ tên, email và số điện thoại để giữ ghế.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Input
                label="Họ và tên"
                value={customerInfo.fullName}
                onChange={(e) => updateCustomerInfo('fullName', e.target.value)}
                placeholder="Nguyen Van A"
                icon="person"
              />
              <Input
                label="Email"
                type="email"
                value={customerInfo.email}
                onChange={(e) => updateCustomerInfo('email', e.target.value)}
                placeholder="email@example.com"
                icon="mail"
              />
              <Input
                label="Số điện thoại"
                value={customerInfo.phone}
                onChange={(e) => updateCustomerInfo('phone', e.target.value)}
                placeholder="0900000000"
                icon="phone"
              />
            </div>
          </section>
        )}

        {!staffSellMode ? (
          <section className={`p-5 md:p-8 ${BOOKING_PANEL}`}>
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                  Mã khuyến mãi
                </Text>
                <p className={`mt-2 text-sm ${BOOKING_MUTED}`}>
                  Chọn mã khuyến mãi áp dụng cho đơn (theo rạp/phim). Mở danh sách sẽ tạo đơn giữ ghế trước.
                </p>
              </div>
              <Icon name="sell" className="text-4xl text-primary" />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <SearchableSelect
                  label="Mã khuyến mãi"
                  name="paymentPromotionId"
                  value={selectedPromotionId}
                  onChange={handlePromotionSelect}
                  options={promotionOptions}
                  placeholder="Chọn mã khuyến mãi"
                  searchPlaceholder="Tìm mã hoặc tên..."
                  icon="sell"
                  disabled={applyingPromotion || submitting || ensuringPromotionBooking}
                  serverSearch
                  onSearchChange={onPromotionSearchChange}
                  onLoadMore={onPromotionLoadMore}
                  hasMore={promotionHasMore}
                  loading={promotionOptionsLoading || ensuringPromotionBooking}
                  loadingMore={promotionLoadingMore}
                  onOpen={ensureBookingForPromotions}
                  className={BOOKING_INPUT}
                />
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-[50px] min-w-[7.5rem] shrink-0 rounded-lg px-5 py-0 text-sm"
                  disabled={applyingPromotion || submitting || !selectedPromotionId}
                  onClick={handleApplyPromotion}
                >
                  <Icon name="check_circle" />
                  {applyingPromotion ? 'Đang kiểm tra...' : 'Áp dụng'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-[50px] min-w-[7.5rem] shrink-0 rounded-lg px-5 py-0 text-sm"
                  disabled={
                    applyingPromotion ||
                    submitting ||
                    (!selectedPromotionId && !appliedPromotionCode)
                  }
                  onClick={handleClearPromotion}
                >
                  <Icon name="close" />
                  {applyingPromotion ? 'Đang xử lý...' : 'Bỏ mã'}
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        {canUseLoyaltyPoints ? (
          <section className={`p-5 md:p-8 ${BOOKING_PANEL}`}>
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                  Điểm thưởng
                </Text>
                <p className={`mt-2 text-sm ${BOOKING_MUTED}`}>
                  1 điểm = 1đ giảm giá · {formatLoyaltyEarnRule(customerRankProfile)}
                </p>
              </div>
              <Icon name="loyalty" className="text-4xl text-primary" />
            </div>
            <div className={`mb-4 px-4 py-3 text-sm ${BOOKING_CARD} ${BOOKING_TEXT}`}>
              Số dư:{' '}
              <span className={`font-bold ${BOOKING_TITLE_BLACK}`}>
                {loadingLoyaltyPoints
                  ? 'Đang tải...'
                  : `${availableLoyaltyPoints.toLocaleString('vi-VN')} điểm`}
              </span>
              {!loadingLoyaltyPoints && customerRankProfile ? (
                <div className={`mt-3 pt-3 ${BOOKING_BORDER_T}`}>
                  <CustomerRankBadge rank={customerRankProfile} size="sm" showCode />
                </div>
              ) : null}
              {!loadingLoyaltyPoints && maxRedeemablePoints > 0 ? (
                <span className="text-slate-500">
                  {' '}
                  · Dùng tối đa {maxRedeemablePoints.toLocaleString('vi-VN')} điểm cho đơn này
                </span>
              ) : null}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Input
                  label="Số điểm muốn dùng"
                  name="loyaltyPointsInput"
                  type="text"
                  inputMode="numeric"
                  value={loyaltyPointsInput}
                  onChange={handleLoyaltyPointsChange}
                  placeholder="0"
                  icon="loyalty"
                  disabled={
                    submitting ||
                    applyingPromotion ||
                    loadingLoyaltyPoints ||
                    maxRedeemablePoints <= 0
                  }
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                className="h-[50px] shrink-0 rounded-lg px-5 py-0 text-sm"
                disabled={
                  submitting ||
                  applyingPromotion ||
                  loadingLoyaltyPoints ||
                  maxRedeemablePoints <= 0
                }
                onClick={handleUseMaxLoyaltyPoints}
              >
                Dùng tối đa
              </Button>
            </div>
            {loyaltyPointsApplied > 0 ? (
              <p className="mt-3 text-sm text-emerald-400">
                Giảm {formatCurrency(loyaltyDiscount)} · Dự kiến tích {earnedPointsPreview.toLocaleString('vi-VN')}{' '}
                điểm sau khi thanh toán thành công
              </p>
            ) : null}
          </section>
        ) : null}

        <section className={`p-5 md:p-8 ${BOOKING_PANEL}`}>
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
                Phương thức thanh toán
              </Text>
              <p className={`mt-2 text-sm ${BOOKING_MUTED}`}>
                {staffSellMode
                  ? 'Khách quét MoMo QR hoặc staff xác nhận tiền mặt/chuyển khoản tại quầy trên trang kết quả.'
                  : `Thanh toán qua ${MOMO_PAYMENT_METHOD.label}.`}
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-red-500/10 px-4 py-2 text-sm font-bold text-red-300">
              <Icon name="timer" className="text-lg" />
              Giữ ghế sau khi đặt vé
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-primary/30 bg-primary/10 p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/20 text-primary">
              <Icon name={MOMO_PAYMENT_METHOD.icon} className="text-3xl" />
            </span>
            <div>
              <h3 className={`text-lg ${BOOKING_TITLE_BLACK}`}>{MOMO_PAYMENT_METHOD.label}</h3>
              <p className={`mt-2 text-sm leading-6 ${BOOKING_MUTED}`}>{MOMO_PAYMENT_METHOD.description}</p>
            </div>
          </div>
        </section>

        <section className={`p-5 md:p-8 ${BOOKING_PANEL_SOFT}`}>
          <div className="space-y-5">
            <Text variant="h2" className={`text-2xl ${BOOKING_TITLE_BLACK}`}>
              {MOMO_PAYMENT_METHOD.label}
            </Text>
            <p className={BOOKING_MUTED}>
              Sau khi xác nhận, hệ thống tạo phiên thanh toán và chuyển bạn tới trang kết quả để hoàn tất
              giao dịch.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={`p-4 ${BOOKING_CARD}`}>
                <p className="text-xs font-bold uppercase tracking-wider text-primary">Phương thức</p>
                <p className={`mt-2 font-bold ${BOOKING_TITLE_BLACK}`}>{MOMO_PAYMENT_METHOD.label}</p>
              </div>
              <div className={`p-4 ${BOOKING_CARD}`}>
                <p className="text-xs font-bold uppercase tracking-wider text-primary">Số tiền</p>
                <p className={`mt-2 font-bold ${BOOKING_TITLE_BLACK}`}>{formatCurrency(total)}</p>
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link to={backToSeatsUrl}>
            <Button variant="secondary" className="w-full rounded-full px-8 sm:w-auto">
              <Icon name="arrow_back" />
              Quay lại
            </Button>
          </Link>
          <Button
            className="w-full rounded-full px-8 sm:w-auto"
            disabled={submitting || !draft}
            onClick={handleConfirmPayment}
          >
            {submitting
              ? staffSellMode
                ? 'Đang tạo đơn...'
                : 'Đang đặt vé...'
              : staffSellMode
                ? 'Tạo đơn & thanh toán'
                : 'Xác nhận thanh toán'}
            <Icon name="lock" />
          </Button>
        </div>
      </div>
    </BookingLayout>
  )
}

export default Payment
