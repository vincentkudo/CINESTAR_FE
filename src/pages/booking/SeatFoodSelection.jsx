import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { HallLayoutForm, Icon, useToast } from '../../components'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import CinemaBookingLayout from './CinemaBookingLayout'
import CinemaOrderSummary from './CinemaOrderSummary'
import ProductThumbnail from '../../components/product/ProductThumbnail'
import { buildProductsSearchBody, searchProductsByCinema } from '../../api/product'
import { getSeatSuggestions, getShowtimeById, getShowtimeSeatMap } from '../../api/showtime'
import {
  BOOKING_DRAFT_STORAGE_KEY,
  MAX_BOOKING_SEATS,
  MOVIE_FALLBACK,
  buildLayoutFromSeatMap,
  findSeatInSeatMap,
  formatCurrency,
  formatShowtimeDate,
  formatShowtimeTime,
  getFilmPoster,
  getFilmTitle,
  getReservedSeatLabelsFromSeatMap,
  getShowtimeCinema,
  getShowtimeCinemaId,
  getShowtimeCinemaName,
  getShowtimeHall,
  normalizeProductToCombo,
  resolveSeatPriceFromSeatMap,
  seatLabelFromSeat,
  appendStaffSellQuery,
  isStaffSellMode,
  writeJsonStorage,
} from './bookingData'

const SUGGESTED_SEAT_COUNTS = [1, 2, 3, 4, 5]

function resolveSuggestionSeatLabels(seatMap, seatCodes) {
  const labels = []
  for (const code of seatCodes || []) {
    const seat = findSeatInSeatMap(seatMap, code)
    if (!seat) continue
    labels.push(seatLabelFromSeat(seat) || String(code).trim().toUpperCase())
  }
  return labels
}

function SeatFoodSelection() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const showtimeId = searchParams.get('showtimeId')
  const filmId = searchParams.get('filmId')
  const showtimesBackUrl = appendStaffSellQuery(
    filmId ? `/booking/showtimes?filmId=${filmId}` : '/booking/showtimes',
    searchParams,
  )
  const [showtime, setShowtime] = useState(null)
  const [seatMap, setSeatMap] = useState(null)
  const [selectedSeats, setSelectedSeats] = useState([])
  const [suggestedSeats, setSuggestedSeats] = useState([])
  const [combos, setCombos] = useState([])
  const [loading, setLoading] = useState(Boolean(showtimeId))
  const [error, setError] = useState('')
  const [suggestSeatCount, setSuggestSeatCount] = useState(1)
  const [preferCoupleSeat, setPreferCoupleSeat] = useState(false)

  const staffSellMode = isStaffSellMode(searchParams)

  useEffect(() => {
    document.title = 'Chọn Ghế và Đồ Ăn - CinemaStar'
  }, [])

  useEffect(() => {
    if (!showtimeId) {
      setError('Vui lòng chọn suất chiếu trước khi chọn ghế.')
      setLoading(false)
      return
    }

    let cancelled = false
    const ac = new AbortController()
    setLoading(true)
    setError('')
    setSelectedSeats([])
    setSuggestedSeats([])
    setSuggestSeatCount(1)
    setPreferCoupleSeat(false)

    ;(async () => {
      try {
        const [detail, seatMapDetail] = await Promise.all([
          getShowtimeById(showtimeId, { signal: ac.signal }),
          getShowtimeSeatMap(showtimeId, { signal: ac.signal }),
        ])

        const cinemaId = getShowtimeCinemaId(detail)
        const productPage = cinemaId
          ? await searchProductsByCinema(
              cinemaId,
              buildProductsSearchBody({ size: 12, status: 'ACTIVE' }),
              { signal: ac.signal },
            ).catch(() => ({ data: [] }))
          : { data: [] }

        if (cancelled) return
        setShowtime(detail)
        setSeatMap(seatMapDetail)
        setCombos((productPage?.data || []).map(normalizeProductToCombo))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        setError(e?.message || 'Không tải được thông tin đặt vé')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [showtimeId])

  const hall = getShowtimeHall(showtime)
  const cinema = getShowtimeCinema(showtime)
  const pricingPolicy = showtime?.pricingPolicy
  const layout = useMemo(() => buildLayoutFromSeatMap(seatMap), [seatMap])
  const reservedSeats = useMemo(() => getReservedSeatLabelsFromSeatMap(seatMap), [seatMap])
  const selectedSeatDetails = useMemo(
    () =>
      selectedSeats.map((label) => {
        const seat = findSeatInSeatMap(seatMap, label)
        const seatType = seat?.seatType || 'STANDARD'
        return {
          label,
          seat,
          seatType,
          price: resolveSeatPriceFromSeatMap(seatMap, label, pricingPolicy),
        }
      }),
    [pricingPolicy, seatMap, selectedSeats],
  )

  const foodTotal = useMemo(
    () => combos.reduce((sum, combo) => sum + combo.price * combo.quantity, 0),
    [combos],
  )
  const ticketTotal = selectedSeatDetails.reduce((sum, item) => sum + item.price, 0)
  const total = ticketTotal + foodTotal

  const updateComboQuantity = (name, delta) => {
    setCombos((prev) =>
      prev.map((combo) => {
        if (combo.name !== name) return combo
        return { ...combo, quantity: Math.max(0, combo.quantity + delta) }
      })
    )
  }

  const handleSelectedSeatsChange = (labels) => {
    if (labels.length > MAX_BOOKING_SEATS) {
      toast.error(`Mỗi lần đặt vé tối đa ${MAX_BOOKING_SEATS} ghế`)
      return
    }
    setSelectedSeats(labels)
  }

  useEffect(() => {
    if (!showtimeId || !seatMap || loading) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const data = await getSeatSuggestions(
          showtimeId,
          { seatCount: suggestSeatCount, preferCoupleSeat },
          { signal: controller.signal },
        )
        if (controller.signal.aborted) return
        const labels = resolveSuggestionSeatLabels(seatMap, data?.candidates?.[0]?.seatCodes)
        setSuggestedSeats(labels.length <= MAX_BOOKING_SEATS ? labels : [])
      } catch {
        if (!controller.signal.aborted) setSuggestedSeats([])
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [loading, preferCoupleSeat, seatMap, showtimeId, suggestSeatCount])

  const handleContinueToPayment = () => {
    if (!showtime || selectedSeats.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 ghế')
      return
    }
    const missingSeat = selectedSeatDetails.some((item) => !item.seat)
    if (missingSeat) {
      toast.error('Không xác định được thông tin ghế, vui lòng tải lại trang')
      return
    }

    const draft = {
      showtime,
      hall,
      cinema,
      selectedSeats,
      seatItems: selectedSeatDetails.map((item) => ({
        seatCode: item.seat.seatCode || item.label,
        seatType: item.seatType,
        seatPriceSnapshot: item.price,
      })),
      productItems: combos
        .filter((combo) => combo.id && combo.quantity > 0)
        .map((combo) => ({
          productId: combo.id,
          quantity: combo.quantity,
        })),
      combos: combos.filter((combo) => combo.quantity > 0),
      promotionCode: '',
      totals: {
        ticketTotal,
        foodTotal,
        subtotal: total,
        promotionDiscount: 0,
        total,
      },
    }
    writeJsonStorage(BOOKING_DRAFT_STORAGE_KEY, draft)
    navigate(
      appendStaffSellQuery(
        `/booking/payment?showtimeId=${showtime.id}${filmId ? `&filmId=${filmId}` : ''}`,
        searchParams,
      ),
    )
  }

  const filmTitle = showtime ? getFilmTitle(showtime) : MOVIE_FALLBACK.title
  const poster = resolveMediaUrl(showtime && getFilmPoster(showtime)) || MOVIE_FALLBACK.poster
  const showtimeLabel = [
    formatShowtimeDate(showtime?.startDateTime),
    formatShowtimeTime(showtime?.startDateTime),
  ].filter(Boolean).join(' · ')
  const venueLabel = [getShowtimeCinemaName(showtime), hall?.name].filter(Boolean).join(' · ')
  const canContinue = !loading && !error && selectedSeats.length > 0
  const seatLabel = selectedSeats.join(', ') || 'Chưa chọn'
  const ready = !loading && !error && Boolean(showtime)
  const summary = ready && (
    <CinemaOrderSummary
      title="Thông tin đặt vé"
      rows={[
        { label: 'Ghế', value: seatLabel },
        { label: 'Tiền vé', value: formatCurrency(ticketTotal) },
        { label: 'Đồ ăn', value: formatCurrency(foodTotal) },
      ]}
      total={total}
      action={{ label: 'Tiếp tục', caption: seatLabel, disabled: !canContinue, onClick: handleContinueToPayment }}
    />
  )

  return (
    <CinemaBookingLayout title="Chọn ghế" counterSale={staffSellMode} backTo={showtimesBackUrl}
      backLabel="Chọn suất chiếu" aside={summary}>

      {loading && <p className="cinema-panel cinema-empty" role="status">Đang tải thông tin suất chiếu…</p>}
      {!loading && error && (
        <div className="cinema-panel cinema-empty" role="alert">
          <p>{error}</p>
          <Link to={showtimesBackUrl} className="cinema-secondary-action">Chọn suất khác</Link>
        </div>
      )}

      {ready && (
        <>
          <section className="cinema-panel cinema-seat-panel" aria-label="Sơ đồ ghế">
            <header className="cinema-showtime">
              <img src={poster} alt="" width="64" height="84" />
              <div>
                <h2>{filmTitle}</h2>
                <p>{showtimeLabel}</p>
                {venueLabel && <p>{venueLabel}</p>}
              </div>
            </header>

            <div className="cinema-seat-preferences">
              <fieldset className="cinema-seat-count">
                <legend className="sr-only">Số ghế gợi ý</legend>
                <span aria-hidden="true">Số ghế gợi ý</span>
                <div className="cinema-seat-count-options">
                  {SUGGESTED_SEAT_COUNTS.map((count) => (
                    <label key={count}>
                      <input
                        className="sr-only"
                        type="radio"
                        name="suggestSeatCount"
                        value={count}
                        aria-label={`${count} ghế`}
                        checked={suggestSeatCount === count}
                        onChange={() => {
                          setSuggestedSeats([])
                          setSuggestSeatCount(count)
                        }}
                      />
                      <span aria-hidden="true">{count}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="cinema-check">
                <input
                  type="checkbox"
                  name="preferCoupleSeat"
                  checked={preferCoupleSeat}
                  onChange={(event) => {
                    setSuggestedSeats([])
                    setPreferCoupleSeat(event.target.checked)
                  }}
                />
                Ưu tiên ghế đôi
              </label>
            </div>

            {layout ? (
              <HallLayoutForm
                mode="booking"
                value={layout}
                selectedSeats={selectedSeats}
                suggestedSeats={suggestedSeats}
                reservedSeats={reservedSeats}
                hideGridMeta
                onSelectedSeatsChange={handleSelectedSeatsChange}
              />
            ) : <p className="cinema-empty">Chưa có sơ đồ ghế cho suất chiếu này.</p>}
          </section>

          <section className="cinema-panel cinema-combo-panel" aria-labelledby="cinema-combo-heading">
            <h2 id="cinema-combo-heading" className="cinema-section-title">Combo bắp nước</h2>
            {combos.length === 0 && <p className="cinema-muted">Rạp này chưa có combo đang bán.</p>}
            <div className="cinema-combo-grid">
              {combos.map((combo) => (
                <article key={combo.id || combo.name} className="cinema-combo-card">
                  <ProductThumbnail
                    imageUrl={combo.imageUrl}
                    name={combo.name}
                    alt=""
                    type={combo.type}
                    fallbackIcon={combo.icon}
                    className="cinema-combo-image"
                    iconClassName="text-3xl"
                  />
                  <div className="cinema-combo-copy">
                    <h3>{combo.name}</h3>
                    {combo.description && <p>{combo.description}</p>}
                    <strong>{formatCurrency(combo.price)}</strong>
                  </div>
                  <div className="cinema-quantity" aria-label={`Số lượng ${combo.name}`}>
                    <button type="button" aria-label={`Bớt ${combo.name}`} disabled={combo.quantity === 0} onClick={() => updateComboQuantity(combo.name, -1)}>
                      <Icon name="remove" aria-hidden="true" />
                    </button>
                    <span aria-live="polite">{combo.quantity}</span>
                    <button type="button" aria-label={`Thêm ${combo.name}`} onClick={() => updateComboQuantity(combo.name, 1)}>
                      <Icon name="add" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </CinemaBookingLayout>
  )
}

export default SeatFoodSelection
