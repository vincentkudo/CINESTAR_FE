import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Icon,
  MovieCard,
  CustomSelect,
  Input,
  SearchableSelect,
  useToast,
} from '../../components'
import {
  buildFilmsCustomerSearchBody,
  searchFilmsForCustomer,
  isExpiredFilmSearchCursor,
} from '../../api/film'
import { AGE_RATING_META, AGE_RATING_OPTIONS } from '../../constants/ageRatingMeta'
import {
  MOVIE_LIST_STATUS_OPTIONS,
} from '../../constants/movieStatusOptions'
import { isCustomerRole } from '../../constants/userRoleLabels'
import { usePublicCinemaOptions } from '../../hooks/usePublicCinemaOptions'
import { usePagedActorOptions } from '../../hooks/usePagedActorOptions'
import { usePagedDirectorOptions } from '../../hooks/usePagedDirectorOptions'
import { usePagedFilmTypeOptions } from '../../hooks/usePagedFilmTypeOptions'
import { buildBookingDateOptions } from '../booking/bookingData'
import CinemaPage from '../../components/layout/CinemaPage'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const PAGE_SIZE = 12
const TITLE_SEARCH_DELAY = 350

const SHOWTIME_DATE_OPTIONS = [
  { value: '', label: 'Tất cả ngày chiếu' },
  ...buildBookingDateOptions(7).map((opt) => ({
    value: opt.value,
    label: opt.isToday ? `Hôm nay · ${opt.dayLabel}` : `${opt.weekday} · ${opt.dayLabel}`,
  })),
]

const AGE_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả độ tuổi' },
  ...AGE_RATING_OPTIONS,
]

const STATUS_META = {
  COMING_SOON: 'Sắp chiếu',
  NOW_SHOWING: 'Đang chiếu',
}

function formatAgeRating(rating) {
  if (!rating) return ''
  const meta = AGE_RATING_META[rating]
  if (meta?.short) return meta.short
  return String(rating).replace(/^RATING_/i, '')
}

function mapFilmToCardProps(film) {
  const genres =
    Array.isArray(film.types) && film.types.length > 0
      ? film.types.map((item) => item?.name).filter(Boolean).join(', ')
      : [film.country, film.language].filter(Boolean).join(' - ')
  return {
    title: film.title,
    duration: film.duration != null ? `${film.duration} phút` : '—',
    genres: genres || '—',
    ageLabel: formatAgeRating(film.ageRating),
    statusLabel: STATUS_META[film.status],
    posterSrc: resolveMediaUrl(film.poster) || '/assets/movie-sample.jpg',
    posterAlt: film.title || 'Poster',
    averageRating: film.averageRating,
    reviewCount: film.reviewCount,
  }
}

function MovieList() {
  const toast = useToast()
  const isCustomer = isCustomerRole()
  const [titleSearch, setTitleSearch] = useState('')
  const searchTitle = titleSearch.trim()
  const [filters, setFilters] = useState({
    status: 'NOW_SHOWING',
  })
  const [cinemaFilter, setCinemaFilter] = useState('')
  const [showtimeDateFilter, setShowtimeDateFilter] = useState('')
  const [ageRatingFilter, setAgeRatingFilter] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [directorFilter, setDirectorFilter] = useState('')
  const [releaseYear, setReleaseYear] = useState('')
  const releaseYearFilter = /^[1-9]\d{3}$/.test(releaseYear) ? releaseYear : ''
  const {
    options: cinemaOptions,
    loading: cinemaOptionsLoading,
    loadingMore: cinemaOptionsLoadingMore,
    hasMore: cinemaOptionsHasMore,
    onSearchChange: onCinemaSearchChange,
    onLoadMore: onCinemaLoadMore,
  } = usePublicCinemaOptions({ enabled: isCustomer, status: 'ACTIVE', includeAll: true })
  const {
    options: genreOptions,
    hasMore: genreOptionsHasMore,
    onSearchChange: onGenreSearchChange,
    onLoadMore: onGenreLoadMore,
  } = usePagedFilmTypeOptions({ enabled: isCustomer, includeAll: true, allLabel: 'Tất cả thể loại' })
  const {
    options: actorOptions,
    hasMore: actorOptionsHasMore,
    onSearchChange: onActorSearchChange,
    onLoadMore: onActorLoadMore,
  } = usePagedActorOptions({ enabled: isCustomer, includeAll: true, allLabel: 'Tất cả diễn viên' })
  const {
    options: directorOptions,
    hasMore: directorOptionsHasMore,
    onSearchChange: onDirectorSearchChange,
    onLoadMore: onDirectorLoadMore,
  } = usePagedDirectorOptions({ enabled: isCustomer, includeAll: true, allLabel: 'Tất cả đạo diễn' })
  const [items, setItems] = useState([])
  const [featuredFilm, setFeaturedFilm] = useState(null)
  const [searchError, setSearchError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [nextCursor, setNextCursor] = useState(null)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const abortRef = useRef(null)
  const sentinelRef = useRef(null)
  const loadMoreRef = useRef(() => {})
  const genreOptionsRef = useRef(genreOptions)
  const actorOptionsRef = useRef(actorOptions)
  const directorOptionsRef = useRef(directorOptions)

  useEffect(() => {
    document.title = 'Phim - CinemaStar'
  }, [])

  useEffect(() => {
    genreOptionsRef.current = genreOptions
  }, [genreOptions])

  useEffect(() => {
    actorOptionsRef.current = actorOptions
  }, [actorOptions])

  useEffect(() => {
    directorOptionsRef.current = directorOptions
  }, [directorOptions])

  const buildSearchBody = useCallback(
    (extra = {}) => {
      if (isCustomer) {
        return buildFilmsCustomerSearchBody({
          size: PAGE_SIZE,
          title: searchTitle,
          cinemaId: cinemaFilter || undefined,
          showtimeDate: showtimeDateFilter || undefined,
          ageRating: ageRatingFilter || undefined,
          releaseYear: releaseYearFilter,
          genre: genreFilter
            ? genreOptionsRef.current.find((opt) => String(opt.value) === String(genreFilter))
              ?.label || undefined
            : undefined,
          actor: actorFilter
            ? actorOptionsRef.current.find((opt) => String(opt.value) === String(actorFilter))
              ?.label || undefined
            : undefined,
          director: directorFilter
            ? directorOptionsRef.current.find((opt) => String(opt.value) === String(directorFilter))
              ?.label || undefined
            : undefined,
          ...extra,
        })
      }
      const status = filters.status
      return buildFilmsCustomerSearchBody({
        size: PAGE_SIZE,
        title: searchTitle,
        status,
        guest: true,
        ageRating: ageRatingFilter,
        showtimeDate: showtimeDateFilter,
        genre: genreFilter,
        actor: actorFilter,
        director: directorFilter,
        releaseYear: releaseYearFilter,
        ...extra,
      })
    },
    [
      isCustomer,
      searchTitle,
      cinemaFilter,
      showtimeDateFilter,
      ageRatingFilter,
      genreFilter,
      actorFilter,
      directorFilter,
      releaseYearFilter,
      filters.status,
    ],
  )

  useEffect(() => {
    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true)
    setLoadingMore(false)
    setSearchError('')

    async function fetchResults() {
      try {
        const data = await searchFilmsForCustomer(buildSearchBody(), { signal: ac.signal, guest: !isCustomer })
        if (ac.signal.aborted) return
        const films = data?.data || []
        setItems(films)
        setHasLoaded(true)
        const isDefaultSearch = !searchTitle && !cinemaFilter && !showtimeDateFilter &&
          !ageRatingFilter && !genreFilter && !actorFilter && !directorFilter && !releaseYearFilter &&
          filters.status === 'NOW_SHOWING'
        if (isDefaultSearch) {
          setFeaturedFilm(films.find((film) => film.status === 'NOW_SHOWING') || films[0] || null)
        }
        setNextCursor(data?.nextCursor ?? null)
        setHasNext(Boolean(data?.hasNext))
      } catch (e) {
        if (ac.signal.aborted || e?.name === 'AbortError') return
        setSearchError(e?.message || 'Không tải được danh sách phim.')
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    }

    const typing = searchTitle || (!isCustomer && (genreFilter || actorFilter || directorFilter))
    const timer = typing ? setTimeout(fetchResults, TITLE_SEARCH_DELAY) : undefined
    if (!typing) void fetchResults()

    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [
    buildSearchBody,
    searchTitle,
    filters.status,
    cinemaFilter,
    showtimeDateFilter,
    ageRatingFilter,
    genreFilter,
    actorFilter,
    directorFilter,
    releaseYearFilter,
    isCustomer,
    retryCount,
  ])

  const canLoadMore = hasNext && !loading && !searchError

  const loadMore = useCallback(async () => {
    if (!nextCursor || !canLoadMore || loadingMore) return
    const signal = abortRef.current?.signal
    if (signal?.aborted) return
    setLoadingMore(true)
    try {
      const body = buildSearchBody({ cursor: nextCursor })
      const data = await searchFilmsForCustomer(body, { signal, guest: !isCustomer })
      if (signal?.aborted) return
      setItems((prev) => [...prev, ...(data?.data || [])])
      setNextCursor(data?.nextCursor ?? null)
      setHasNext(Boolean(data?.hasNext))
    } catch (e) {
      if (signal?.aborted) return
      if (isExpiredFilmSearchCursor(e)) {
        setRetryCount((count) => count + 1)
        return
      }
      toast.error(e?.message || 'Không tải thêm phim')
    } finally {
      if (!signal?.aborted) setLoadingMore(false)
    }
  }, [nextCursor, canLoadMore, loadingMore, buildSearchBody, isCustomer, toast])

  loadMoreRef.current = loadMore

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !canLoadMore || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadMoreRef.current()
    }, { rootMargin: '240px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [items.length, canLoadMore])

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    setFilters((prev) => ({ ...prev, [name]: value }))
  }

  const featuredPoster = resolveMediaUrl(featuredFilm?.poster)
  const featuredLink = featuredFilm?.status === 'NOW_SHOWING'
    ? `/booking/showtimes?filmId=${featuredFilm.id}`
    : `/movies/${featuredFilm?.id}`
  const listTitle = isCustomer
    ? 'Phim tại rạp'
    : STATUS_META[filters.status] || 'Tất cả phim'

  return (
    <CinemaPage>
      <main id="cinema-content" className="cinema-content cinema-catalog" tabIndex={-1}>
        {featuredFilm && featuredPoster ? (
          <section className="cinema-film-hero" aria-labelledby="featured-film-title">
            <img className="cinema-hero-art" alt="" src={featuredPoster} fetchPriority="high" />
            <div className="cinema-hero-copy">
              <p className="cinema-hero-label">Phim nổi bật</p>
              <h1 id="featured-film-title">{featuredFilm.title}</h1>
              {featuredFilm.description && <p className="cinema-hero-description">{featuredFilm.description}</p>}
              <Link className="cinema-action" to={featuredLink}>
                {featuredFilm.status === 'NOW_SHOWING' ? 'Xem suất chiếu' : 'Xem chi tiết'}
                <Icon name="arrow_forward" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ) : (
          <h1 className="cinema-page-title">Phim tại CinemaStar</h1>
        )}

        <section className="cinema-panel cinema-movie-filters" aria-label="Tìm phim">
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="movie-title-search" className="cinema-field-label">Tìm theo tên phim</label>
              <Input
                id="movie-title-search"
                name="titleSearch"
                type="search"
                value={titleSearch}
                onChange={(e) => setTitleSearch(e.target.value)}
                placeholder="Nhập tên phim..."
                icon="search"
              />
            </div>
            {isCustomer ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <SearchableSelect
                  label="Rạp chiếu"
                  name="cinemaFilter"
                  value={cinemaFilter}
                  onChange={(e) => setCinemaFilter(e.target.value)}
                  options={cinemaOptions}
                  placeholder={cinemaOptionsLoading ? 'Đang tải rạp...' : 'Tất cả rạp'}
                  searchPlaceholder="Tìm tên rạp..."
                  icon="location_on"
                  serverSearch
                  onSearchChange={onCinemaSearchChange}
                  onLoadMore={onCinemaLoadMore}
                  hasMore={cinemaOptionsHasMore}
                  loading={cinemaOptionsLoading}
                  loadingMore={cinemaOptionsLoadingMore}
                />
                <CustomSelect
                  label="Ngày chiếu"
                  name="showtimeDateFilter"
                  value={showtimeDateFilter}
                  onChange={(e) => setShowtimeDateFilter(e.target.value)}
                  options={SHOWTIME_DATE_OPTIONS}
                  placeholder="Chọn ngày chiếu"
                  icon="calendar_month"
                />
                <CustomSelect
                  label="Độ tuổi"
                  name="ageRatingFilter"
                  value={ageRatingFilter}
                  onChange={(e) => setAgeRatingFilter(e.target.value)}
                  options={AGE_FILTER_OPTIONS}
                  placeholder="Chọn độ tuổi"
                  icon="family_restroom"
                />
                <SearchableSelect
                  label="Thể loại"
                  name="genreFilter"
                  value={genreFilter}
                  onChange={(e) => setGenreFilter(e.target.value)}
                  options={genreOptions}
                  placeholder="Tất cả thể loại"
                  searchPlaceholder="Tìm thể loại..."
                  icon="movie_filter"
                  serverSearch
                  onSearchChange={onGenreSearchChange}
                  onLoadMore={onGenreLoadMore}
                  hasMore={genreOptionsHasMore}
                />
                <SearchableSelect
                  label="Diễn viên"
                  name="actorFilter"
                  value={actorFilter}
                  onChange={(e) => setActorFilter(e.target.value)}
                  options={actorOptions}
                  placeholder="Tất cả diễn viên"
                  searchPlaceholder="Tìm diễn viên..."
                  icon="person"
                  serverSearch
                  onSearchChange={onActorSearchChange}
                  onLoadMore={onActorLoadMore}
                  hasMore={actorOptionsHasMore}
                />
                <SearchableSelect
                  label="Đạo diễn"
                  name="directorFilter"
                  value={directorFilter}
                  onChange={(e) => setDirectorFilter(e.target.value)}
                  options={directorOptions}
                  placeholder="Tất cả đạo diễn"
                  searchPlaceholder="Tìm đạo diễn..."
                  icon="video_camera_front"
                  serverSearch
                  onSearchChange={onDirectorSearchChange}
                  onLoadMore={onDirectorLoadMore}
                  hasMore={directorOptionsHasMore}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <CustomSelect label="Trạng thái" name="status" value={filters.status} onChange={handleFilterChange}
                  options={MOVIE_LIST_STATUS_OPTIONS} placeholder="Chọn trạng thái" />
                <Input id="movie-actor" label="Diễn viên" value={actorFilter} onChange={(event) => setActorFilter(event.target.value)}
                  placeholder="Nhập tên diễn viên" />
                <Input id="movie-director" label="Đạo diễn" value={directorFilter} onChange={(event) => setDirectorFilter(event.target.value)}
                  placeholder="Nhập tên đạo diễn" />
                <Input id="movie-genre" label="Thể loại" value={genreFilter} onChange={(event) => setGenreFilter(event.target.value)}
                  placeholder="Nhập thể loại phim" />
                <CustomSelect label="Độ tuổi" value={ageRatingFilter} onChange={(event) => setAgeRatingFilter(event.target.value)}
                  options={AGE_FILTER_OPTIONS} placeholder="Chọn độ tuổi" />
                <CustomSelect label="Ngày chiếu" value={showtimeDateFilter} onChange={(event) => setShowtimeDateFilter(event.target.value)}
                  options={SHOWTIME_DATE_OPTIONS} placeholder="Chọn ngày chiếu" />
              </div>
            )}
            <div className="max-w-56">
              <Input id="movie-release-year" label="Năm phát hành" value={releaseYear} inputMode="numeric" maxLength={4}
                onChange={(event) => setReleaseYear(event.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Ví dụ 2025" />
            </div>
          </div>
        </section>

        <section aria-labelledby="movie-results-title">
          <div className="cinema-results-heading">
            <h2 id="movie-results-title" className="cinema-section-title">{listTitle}</h2>
            <span className="cinema-results-status" role="status">
              {loading && (hasLoaded ? 'Đang cập nhật…' : 'Đang tải phim…')}
            </span>
          </div>
          {searchError && (
            <div className="cinema-empty" role="alert">
              <p>{searchError}</p>
              <button className="cinema-secondary-action" type="button" onClick={() => setRetryCount((count) => count + 1)}>Thử lại</button>
            </div>
          )}
          {!loading && !searchError && items.length === 0 && (
            <p className="cinema-empty">Không có phim phù hợp.</p>
          )}
          <div className="cinema-movie-grid" aria-busy={loading}>
            {items.map((film) => (
              <MovieCard key={film.id} to={`/movies/${film.id}`} {...mapFilmToCardProps(film)} />
            ))}
          </div>
        </section>

        {hasNext && (
          <button ref={sentinelRef} type="button" className="cinema-secondary-action cinema-load-more" onClick={loadMore} disabled={loadingMore || !canLoadMore}>
            {loadingMore ? 'Đang tải thêm…' : 'Xem thêm phim'}
          </button>
        )}
      </main>
    </CinemaPage>
  )
}

export default MovieList
