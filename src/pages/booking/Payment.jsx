import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createBookingAndResolve } from '../../api/booking'
import { createPaymentSession, getPaymentSession, previewPromotion } from '../../api/payment'
import { getCurrentUser, getUserById } from '../../api/user'
import StaffCustomerSection from '../../components/booking/StaffCustomerSection'
import { CustomerRankBadge, Icon, Input, SearchableSelect, useToast } from '../../components'
import { formatLoyaltyEarnRule } from '../../utils/customerRankDisplay'
import { useBookingPromotionOptions } from '../../hooks/useBookingPromotionOptions'
import CinemaBookingLayout from './CinemaBookingLayout'
import CinemaOrderSummary from './CinemaOrderSummary'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import {
  BOOKING_DRAFT_STORAGE_KEY,
  BOOKING_RESULT_STORAGE_KEY,
  ONLINE_PAYMENT_METHOD,
  MOVIE_FALLBACK,
  appendStaffSellQuery,
  formatCurrency,
  formatShowtimeTime,
  getFilmPoster,
  getFilmTitle,
  isOperatorRole,
  isStaffSellMode,
  readAuthUser,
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
  const poster = resolveMediaUrl(showtime ? getFilmPoster(showtime) : MOVIE_FALLBACK.poster)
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
        ownerUserId: readAuthUser()?.id,
        booking: bookingForResult,
        paymentSession,
        context: mergeDraftWithPromotion(draft, {
          promotionCode: appliedPromotionCode,
          appliedPromotion,
        }),
        paymentMethod: paymentSession?.paymentMethod || ONLINE_PAYMENT_METHOD.code,
        staffSellMode,
      })
      removeJsonStorage(BOOKING_DRAFT_STORAGE_KEY)
      removeJsonStorage(attemptStorageKey)
      toast.success(staffSellMode ? 'Đã tạo đơn cho khách' : 'Đã giữ ghế. Vui lòng thanh toán.')
      navigate(appendStaffSellQuery(`/booking/result?bookingId=${booking.id}`, searchParams))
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

  const orderRows = [
    { label: 'Ghế', value: selectedSeats.join(', ') || 'Chưa chọn' },
    { label: 'Tiền vé', value: formatCurrency(draft?.totals?.ticketTotal || 0) },
    { label: 'Đồ ăn', value: formatCurrency(draft?.totals?.foodTotal || 0) },
  ]
  if (promotionDiscount > 0) {
    orderRows.push({ label: 'Khuyến mãi', value: `−${formatCurrency(promotionDiscount)}`, tone: 'discount' })
  }
  if (loyaltyDiscount > 0) {
    orderRows.push({
      label: `${loyaltyPointsApplied.toLocaleString('vi-VN')} điểm thưởng`,
      value: `−${formatCurrency(loyaltyDiscount)}`,
      tone: 'discount',
    })
  }
  const summary = draft && (
    <CinemaOrderSummary
      title="Chi tiết đơn hàng"
      details={(
        <div className="cinema-showtime cinema-order-showtime">
          <img src={poster} alt="" width="64" height="84" />
          <div>
            <strong>{filmTitle}</strong>
            <p>{cinema?.name || 'Rạp chiếu'}</p>
            <p>{showtimeTime || '--:--'} · {hall?.name || 'Phòng chiếu'}</p>
          </div>
        </div>
      )}
      rows={orderRows}
      total={total}
      action={{
        label: submitting
          ? 'Đang tạo đơn…'
          : staffSellMode ? 'Tạo đơn cho khách' : 'Tiếp tục thanh toán',
        icon: 'lock',
        disabled: submitting || applyingPromotion || ensuringPromotionBooking,
        onClick: handleConfirmPayment,
      }}
    />
  )

  return (
    <CinemaBookingLayout title={staffSellMode ? 'Thanh toán cho khách' : 'Thanh toán'}
      counterSale={staffSellMode} backTo={draft ? backToSeatsUrl : undefined}
      backLabel="Chọn ghế" aside={summary}>
      {!draft ? (
        <div className="cinema-panel cinema-empty" role="status">
          <p>Chưa có thông tin đặt vé.</p>
          <Link to={staffSellMode ? '/booking/showtimes?staffSell=1' : '/booking/showtimes'} className="cinema-secondary-action">
            Chọn suất chiếu
          </Link>
        </div>
      ) : (
        <>
          {staffSellMode ? (
            <StaffCustomerSection
              customerInfo={customerInfo}
              onCustomerInfoChange={handleStaffCustomerInfoChange}
              onCustomerIdChange={handleStaffCustomerIdChange}
              disabled={submitting || applyingPromotion}
            />
          ) : (
            <section className="cinema-panel cinema-step-panel" aria-labelledby="checkout-customer-title">
              <h2 id="checkout-customer-title" className="cinema-section-title">Thông tin khách hàng</h2>
              <div className="cinema-checkout-fields">
                <Input id="checkout-name" name="fullName" label="Họ và tên" autoComplete="name"
                  value={customerInfo.fullName} onChange={(event) => updateCustomerInfo('fullName', event.target.value)}
                  placeholder="Nguyễn Văn A" />
                <Input id="checkout-email" name="email" label="Email" type="email" autoComplete="email"
                  value={customerInfo.email} onChange={(event) => updateCustomerInfo('email', event.target.value)}
                  placeholder="email@example.com" />
                <Input id="checkout-phone" name="phone" label="Số điện thoại" type="tel" autoComplete="tel"
                  value={customerInfo.phone} onChange={(event) => updateCustomerInfo('phone', event.target.value)}
                  placeholder="0900000000" />
              </div>
            </section>
          )}

          {!staffSellMode && (
            <section className="cinema-panel cinema-step-panel" aria-labelledby="checkout-promotion-title">
              <h2 id="checkout-promotion-title" className="cinema-section-title">Khuyến mãi</h2>
              <p className="cinema-muted">Khi mở danh sách mã, hệ thống sẽ tạo đơn giữ ghế.</p>
              <SearchableSelect
                label="Mã khuyến mãi"
                name="paymentPromotionId"
                value={selectedPromotionId}
                onChange={handlePromotionSelect}
                options={promotionOptions}
                placeholder="Chọn mã khuyến mãi"
                searchPlaceholder="Tìm mã hoặc tên…"
                icon="sell"
                disabled={applyingPromotion || submitting || ensuringPromotionBooking}
                serverSearch
                onSearchChange={onPromotionSearchChange}
                onLoadMore={onPromotionLoadMore}
                hasMore={promotionHasMore}
                loading={promotionOptionsLoading || ensuringPromotionBooking}
                loadingMore={promotionLoadingMore}
                onOpen={ensureBookingForPromotions}
              />
              <div className="cinema-step-actions cinema-step-actions--inline">
                <button type="button" className="cinema-secondary-action"
                  disabled={applyingPromotion || submitting || !selectedPromotionId} onClick={handleApplyPromotion}>
                  {applyingPromotion ? 'Đang kiểm tra…' : 'Áp dụng'}
                </button>
                <button type="button" className="cinema-secondary-action"
                  disabled={applyingPromotion || submitting || (!selectedPromotionId && !appliedPromotionCode)} onClick={handleClearPromotion}>
                  Bỏ mã
                </button>
              </div>
            </section>
          )}

          {canUseLoyaltyPoints && (
            <section className="cinema-panel cinema-step-panel" aria-labelledby="checkout-loyalty-title">
              <h2 id="checkout-loyalty-title" className="cinema-section-title">Điểm thưởng</h2>
              <p className="cinema-muted">1 điểm = 1đ giảm giá · {formatLoyaltyEarnRule(customerRankProfile)}</p>
              <div className="cinema-box-note">
                <p>Số dư: <strong>{loadingLoyaltyPoints ? 'Đang tải…' : `${availableLoyaltyPoints.toLocaleString('vi-VN')} điểm`}</strong></p>
                {!loadingLoyaltyPoints && customerRankProfile && <CustomerRankBadge rank={customerRankProfile} size="sm" showCode />}
                {!loadingLoyaltyPoints && maxRedeemablePoints > 0 && (
                  <p className="cinema-muted">Dùng tối đa {maxRedeemablePoints.toLocaleString('vi-VN')} điểm cho đơn này.</p>
                )}
              </div>
              <div className="cinema-inline-input">
                <Input
                  id="checkout-loyalty-points"
                  label="Số điểm muốn dùng"
                  name="loyaltyPointsInput"
                  inputMode="numeric"
                  value={loyaltyPointsInput}
                  onChange={handleLoyaltyPointsChange}
                  placeholder="0"
                  disabled={submitting || applyingPromotion || loadingLoyaltyPoints || maxRedeemablePoints <= 0}
                />
                <button type="button" className="cinema-secondary-action"
                  disabled={submitting || applyingPromotion || loadingLoyaltyPoints || maxRedeemablePoints <= 0}
                  onClick={handleUseMaxLoyaltyPoints}>
                  Dùng tối đa
                </button>
              </div>
              {loyaltyPointsApplied > 0 && (
                <p className="cinema-summary-discount">
                  Giảm {formatCurrency(loyaltyDiscount)} · Dự kiến tích {earnedPointsPreview.toLocaleString('vi-VN')} điểm.
                </p>
              )}
            </section>
          )}

          <section className="cinema-panel cinema-step-panel" aria-labelledby="checkout-method-title">
            <h2 id="checkout-method-title" className="cinema-section-title">Phương thức thanh toán</h2>
            <div className="cinema-box-note cinema-payment-method">
              <Icon name={ONLINE_PAYMENT_METHOD.icon} aria-hidden="true" />
              <div>
                <strong>{ONLINE_PAYMENT_METHOD.label}</strong>
                <p className="cinema-muted">{staffSellMode
                  ? 'Tạo đơn để khách mở cổng thanh toán trên màn kết quả.'
                  : 'Tiếp tục để tạo phiên thanh toán. Bạn sẽ thấy mã QR hoặc liên kết thanh toán ở màn tiếp theo.'}</p>
              </div>
            </div>
          </section>
        </>
      )}
    </CinemaBookingLayout>
  )
}

export default Payment
