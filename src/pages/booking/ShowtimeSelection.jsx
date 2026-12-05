import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getFilmById } from '../../api/film'
import {
  buildShowtimesByFilmSearchBody,
  searchAllShowtimesByFilmId,
} from '../../api/showtime'
import { Icon, SearchableSelect, useToast } from '../../components'
import { useCursorFilmOptions } from '../../hooks/useCursorFilmOptions'
import { mapCinemasToSelectOptions } from '../../api/hall'
import BookingFilmSummary from './BookingFilmSummary'
import CinemaBookingLayout from './CinemaBookingLayout'
import {
  BOOKING_MOVIE_STORAGE_KEY,
  buildBookingDateOptions,
  buildCinemaNameLookupFromFilm,
  extractCinemasFromShowtimes,
  formatCurrency,
  formatShowtimeTime,
  getFilmTitle,
  getFilmRecordTitle,
  getShowtimeHall,
  appendStaffSellQuery,
  isStaffSellMode,
  readJsonStorage,
  writeJsonStorage,
} from './bookingData'

const DATE_OPTIONS = buildBookingDateOptions(7)

function ShowtimeSelection() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const filmIdFromQuery = searchParams.get('filmId')
  const staffSellMode = isStaffSellMode(searchParams)
  const storedMovie = readJsonStorage(BOOKING_MOVIE_STORAGE_KEY)
  const selectedFilmId = filmIdFromQuery || (staffSellMode ? '' : storedMovie?.id || '')

  const {
    options: filmOptions,
    loading: filmOptionsLoading,
    loadingMore: filmOptionsLoadingMore,
    hasMore: filmOptionsHasMore,
    onSearchChange: onFilmSearchChange,
    onLoadMore: onFilmLoadMore,
    mergeOption: mergeFilmOption,
  } = useCursorFilmOptions({
    enabled: staffSellMode,
    customerSearch: staffSellMode,
  })

  const [selectedMovie, setSelectedMovie] = useState(() =>
    selectedFilmId && storedMovie?.id === selectedFilmId ? storedMovie : null,
  )
  const [selectedDate, setSelectedDate] = useState(() => DATE_OPTIONS[0]?.value || '')
  const [selectedCinemaId, setSelectedCinemaId] = useState('')
  const [cinemas, setCinemas] = useState([])
  const [showtimes, setShowtimes] = useState([])
  const [selectedShowtimeId, setSelectedShowtimeId] = useState('')

  const [filmLoading, setFilmLoading] = useState(Boolean(selectedFilmId))
  const [cinemasLoading, setCinemasLoading] = useState(false)
  const [showtimesLoading, setShowtimesLoading] = useState(false)
  const [cinemaNameById, setCinemaNameById] = useState({})
  const cinemaNameByIdRef = useRef(cinemaNameById)

  useEffect(() => {
    cinemaNameByIdRef.current = cinemaNameById
  }, [cinemaNameById])

  useEffect(() => {
    document.title = 'Chọn Suất Chiếu - CinemaStar'
  }, [])

  useEffect(() => {
    if (!selectedFilmId) {
      setSelectedMovie(null)
      setFilmLoading(false)
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    setFilmLoading(true)

    ;(async () => {
      try {
        const film = await getFilmById(selectedFilmId, { signal: ac.signal })
        if (cancelled) return
        setSelectedMovie(film || null)
        if (film) {
          writeJsonStorage(BOOKING_MOVIE_STORAGE_KEY, film)
          setCinemaNameById(buildCinemaNameLookupFromFilm(film))
        } else {
          setCinemaNameById({})
        }
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        setSelectedMovie(null)
        toast.error(e?.message || 'Không tải được thông tin phim')
      } finally {
        if (!cancelled) setFilmLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [selectedFilmId, toast])

  useEffect(() => {
    if (!staffSellMode || !selectedMovie?.id) return
    mergeFilmOption(
      selectedMovie.id,
      getFilmRecordTitle(selectedMovie) || getFilmTitle(selectedMovie),
    )
  }, [staffSellMode, selectedMovie, mergeFilmOption])

  useEffect(() => {
    if (!selectedFilmId || !selectedDate) {
      setCinemas([])
      setSelectedCinemaId('')
      setShowtimes([])
      setSelectedShowtimeId('')
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    setCinemasLoading(true)
    setSelectedCinemaId('')
    setShowtimes([])
    setSelectedShowtimeId('')

    ;(async () => {
      try {
        const showtimes = await searchAllShowtimesByFilmId(
          selectedFilmId,
          buildShowtimesByFilmSearchBody({ date: selectedDate, page: 1, size: 12 }),
          { signal: ac.signal },
        )
        if (cancelled) return
        setCinemas(extractCinemasFromShowtimes(showtimes, cinemaNameByIdRef.current))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        setCinemas([])
        toast.error(e?.message || 'Không tải được danh sách rạp')
      } finally {
        if (!cancelled) setCinemasLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [selectedFilmId, selectedDate, toast])

  // Cập nhật tên rạp từ film detail mà không gọi lại search suất
  useEffect(() => {
    if (!Object.keys(cinemaNameById).length) return
    setCinemas((prev) => {
      if (!prev.length) return prev
      let changed = false
      const next = prev.map((cinema) => {
        const name = cinemaNameById[cinema.id]
        if (!name || name === cinema.name) return cinema
        changed = true
        return { ...cinema, name }
      })
      return changed ? next : prev
    })
  }, [cinemaNameById])

  useEffect(() => {
    if (!selectedFilmId || !selectedDate || !selectedCinemaId) {
      setShowtimes([])
      setSelectedShowtimeId('')
      return undefined
    }

    let cancelled = false
    const ac = new AbortController()
    setShowtimesLoading(true)
    setSelectedShowtimeId('')

    ;(async () => {
      try {
        const list = await searchAllShowtimesByFilmId(
          selectedFilmId,
          buildShowtimesByFilmSearchBody({
            date: selectedDate,
            cinemaId: selectedCinemaId,
            page: 1,
            size: 12,
          }),
          { signal: ac.signal },
        )
        if (cancelled) return
        setShowtimes(list)
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        setShowtimes([])
        toast.error(e?.message || 'Không tải được suất chiếu')
      } finally {
        if (!cancelled) setShowtimesLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [selectedFilmId, selectedDate, selectedCinemaId, toast])

  const cinemaOptions = useMemo(() => mapCinemasToSelectOptions(cinemas), [cinemas])

  const selectedCinema = useMemo(
    () => cinemas.find((c) => c.id === selectedCinemaId) || null,
    [cinemas, selectedCinemaId],
  )

  const handleStaffFilmChange = (event) => {
    const nextFilmId = String(event.target.value || '').trim()
    if (!nextFilmId) {
      setSearchParams({ staffSell: '1' }, { replace: true })
      return
    }
    setSearchParams({ staffSell: '1', filmId: nextFilmId }, { replace: true })
  }

  const handleContinue = () => {
    if (!selectedFilmId) {
      toast.error(staffSellMode ? 'Vui lòng chọn phim' : 'Vui lòng chọn phim trước')
      if (!staffSellMode) navigate('/movies')
      return
    }
    if (!selectedDate || !selectedCinemaId) {
      toast.error('Vui lòng chọn ngày và rạp')
      return
    }
    if (!selectedShowtimeId) {
      toast.error('Vui lòng chọn suất chiếu')
      return
    }
    navigate(
      appendStaffSellQuery(
        `/booking/seats?showtimeId=${selectedShowtimeId}&filmId=${selectedFilmId}`,
        searchParams,
      ),
    )
  }

  const canContinue = !filmLoading && !cinemasLoading && !showtimesLoading &&
    Boolean(selectedDate && selectedCinemaId && selectedShowtimeId)
  const movieSummary = selectedFilmId && (selectedMovie || filmLoading)
    ? <BookingFilmSummary film={selectedMovie} loading={filmLoading && !selectedMovie} />
    : null
  const cinemaPlaceholder = cinemasLoading
    ? 'Đang tải rạp…'
    : cinemaOptions.length ? 'Chọn rạp' : 'Không có rạp'

  return (
    <CinemaBookingLayout
      title={staffSellMode ? 'Chọn suất cho khách' : 'Chọn suất chiếu'}
      counterSale={staffSellMode}
      backTo={!staffSellMode ? (selectedFilmId ? `/movies/${selectedFilmId}` : '/movies') : undefined}
      backLabel={selectedFilmId ? 'Chi tiết phim' : 'Danh sách phim'}
      aside={movieSummary}
      asideFirstOnMobile
    >
      {staffSellMode && (
        <section className="cinema-panel cinema-step-panel" aria-label="Chọn phim cho khách">
          <SearchableSelect
            label="Chọn phim"
            name="staffSellFilmId"
            value={selectedFilmId}
            onChange={handleStaffFilmChange}
            options={filmOptions}
            placeholder={filmOptionsLoading ? 'Đang tải phim…' : 'Tìm tên phim…'}
            searchPlaceholder="Nhập tên phim…"
            icon="movie"
            serverSearch
            onSearchChange={onFilmSearchChange}
            onLoadMore={onFilmLoadMore}
            hasMore={filmOptionsHasMore}
            loading={filmOptionsLoading}
            loadingMore={filmOptionsLoadingMore}
          />
        </section>
      )}

      {!staffSellMode && !selectedFilmId && (
        <div className="cinema-panel cinema-empty">
          <p>Chọn phim để xem các suất chiếu còn mở bán.</p>
          <Link to="/movies" className="cinema-secondary-action">Xem danh sách phim</Link>
        </div>
      )}

      {selectedFilmId && (
        <>
          <section className="cinema-panel cinema-step-panel" aria-labelledby="showtime-date-title">
            <h2 id="showtime-date-title" className="cinema-section-title">Ngày và rạp chiếu</h2>
            <div className="cinema-date-scroll" role="group" aria-label="Ngày chiếu">
              {DATE_OPTIONS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  className="cinema-booking-option cinema-date-option"
                  aria-pressed={selectedDate === day.value}
                  onClick={() => setSelectedDate(day.value)}
                >
                  <span>{day.isToday ? 'Hôm nay' : day.weekday}</span>
                  <strong>{day.dayLabel}</strong>
                </button>
              ))}
            </div>
            <SearchableSelect
              label="Chọn rạp"
              name="cinemaId"
              value={selectedCinemaId}
              onChange={(event) => setSelectedCinemaId(event.target.value)}
              options={cinemaOptions}
              placeholder={cinemaPlaceholder}
              searchPlaceholder="Tìm tên rạp…"
              icon="location_on"
              loading={cinemasLoading}
              disabled={cinemasLoading || cinemaOptions.length === 0}
            />
            {!cinemasLoading && !cinemaOptions.length && (
              <p className="cinema-muted" role="status">Chưa có suất chiếu vào ngày này.</p>
            )}
          </section>

          {selectedCinemaId && (
            <section className="cinema-panel cinema-step-panel" aria-labelledby="showtime-slots-title" aria-busy={showtimesLoading}>
              <h2 id="showtime-slots-title" className="cinema-section-title">Suất chiếu</h2>
              {selectedCinema?.name && <p className="cinema-muted">{selectedCinema.name}</p>}
              {showtimesLoading ? (
                <p className="cinema-empty" role="status">Đang tải suất chiếu…</p>
              ) : showtimes.length ? (
                <div className="cinema-showtime-options" role="group" aria-label="Giờ chiếu">
                  {showtimes.map((showtime) => {
                    const hall = getShowtimeHall(showtime)
                    const pricing = showtime.pricingPolicy || {}
                    const price = pricing.standardPrice || pricing.vipPrice || pricing.couplePrice
                    const selected = selectedShowtimeId === showtime.id
                    return (
                      <button
                        key={showtime.id}
                        type="button"
                        className="cinema-booking-option cinema-time-option"
                        aria-pressed={selected}
                        onClick={() => setSelectedShowtimeId(showtime.id)}
                      >
                        <strong>{formatShowtimeTime(showtime.startDateTime)}</strong>
                        <span>{hall?.name || 'Phòng chiếu'}</span>
                        <span>{price ? `Từ ${formatCurrency(price)}` : 'Giá đang cập nhật'}</span>
                      </button>
                    )
                  })}
                </div>
              ) : <p className="cinema-empty">Chưa có suất chiếu tại rạp này.</p>}
            </section>
          )}

          <div className="cinema-step-actions">
            {staffSellMode && (
              <button
                type="button"
                className="cinema-secondary-action"
                onClick={() => setSearchParams({ staffSell: '1' }, { replace: true })}
              >
                Đổi phim
              </button>
            )}
            <button type="button" className="cinema-action" disabled={!canContinue} onClick={handleContinue}>
              Tiếp tục <Icon name="arrow_forward" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </CinemaBookingLayout>
  )
}

export default ShowtimeSelection
