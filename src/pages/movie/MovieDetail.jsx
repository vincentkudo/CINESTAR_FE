import { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../../components'
import CinemaPage from '../../components/layout/CinemaPage'
import FilmReviewSection from '../../components/review/FilmReviewSection'
import { getFilmById } from '../../api/film'
import { AGE_RATING_META } from '../../constants/ageRatingMeta'
import { MOVIE_STATUS_OPTIONS } from '../../constants/movieStatusOptions'
import { isCustomerRole, readCurrentUserRole } from '../../constants/userRoleLabels'
import {
  getYoutubeEmbedUrl,
  isDirectVideoUrl,
  isYoutubeTrailerUrl,
  resolveMediaUrl,
} from '../../utils/mediaUrl'
import { formatReviewCount, formatReviewRating } from '../../utils/reviewDisplay'
import { bookingSignInLink } from '../../utils/authSession'

const STATUS_LABELS = Object.fromEntries(MOVIE_STATUS_OPTIONS.map((option) => [option.value, option.label]))

function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('vi-VN')
}

function formatFilmTypesLabel(film) {
  if (Array.isArray(film?.types) && film.types.length > 0) {
    const parts = film.types.map((item) => String(item?.name || '').trim()).filter(Boolean)
    if (parts.length) return parts.join(', ')
  }
  if (film?.type) return String(film.type).trim()
  return '—'
}

function MovieDetail() {
  const { id } = useParams()
  const role = readCurrentUserRole()
  const guest = !role
  const bookingPath = `/booking/showtimes?filmId=${encodeURIComponent(id)}`
  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }
    let cancelled = false
    const ac = new AbortController()
    ;(async () => {
      try {
        setLoading(true)
        setMovie(null)
        setLoadError('')
        const data = await getFilmById(id, { signal: ac.signal, guest })
        if (!cancelled) {
          setMovie(data || null)
        }
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return
        setLoadError(err?.message || 'Không tải được thông tin phim. Vui lòng thử lại sau.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [id, guest])

  const actorList = useMemo(() => {
    if (Array.isArray(movie?.actors) && movie.actors.length > 0) {
      return movie.actors.filter((item) => item?.name)
    }
    return []
  }, [movie?.actors])
  const typesLabel = useMemo(() => formatFilmTypesLabel(movie), [movie])
  const ageMeta = AGE_RATING_META[movie?.ageRating] || { short: '—', text: 'Không xác định' }
  const statusLabel = STATUS_LABELS[movie?.status] || movie?.status || '—'
  const poster = resolveMediaUrl(movie?.poster) || '/assets/movie-sample.jpg'
  const trailerUrl = movie?.trailer || ''
  const trailerEmbedUrl = isYoutubeTrailerUrl(trailerUrl) ? getYoutubeEmbedUrl(trailerUrl) : ''
  const trailerVideoUrl = isDirectVideoUrl(trailerUrl) ? resolveMediaUrl(trailerUrl) : ''
  const showBookButton = !role || isCustomerRole(role)
  const showRatingSummary = Number(movie?.reviewCount) > 0 || Number(movie?.averageRating) > 0

  useEffect(() => {
    document.title = movie?.title ? `${movie.title} - CinemaStar` : 'Chi tiết phim - CinemaStar'
  }, [movie?.title])

  const reloadFilm = useCallback(async () => {
    if (!id) return
    try {
      const data = await getFilmById(id, { guest })
      setMovie(data || null)
    } catch {
      // Giữ dữ liệu cũ nếu refresh rating thất bại
    }
  }, [id, guest])

  const facts = [
    ['Đạo diễn', movie?.director],
    ['Thể loại', typesLabel],
    ['Thời lượng', movie?.duration != null ? `${movie.duration} phút` : null],
    ['Khởi chiếu', formatDate(movie?.releaseDate)],
    ['Quốc gia', movie?.country],
    ['Ngôn ngữ', movie?.language],
    ['Phân loại', ageMeta.text],
  ]

  return (
    <CinemaPage>
      <main id="cinema-content" className="cinema-content cinema-detail" tabIndex={-1}>
        <Link className="cinema-back-link" to="/movies">
          <Icon name="arrow_back" aria-hidden="true" /> Danh sách phim
        </Link>
        {loading && <p className="cinema-panel cinema-empty" role="status">Đang tải thông tin phim…</p>}
        {!loading && !movie && <p className="cinema-panel cinema-empty" role="alert">{loadError || 'Không tìm thấy thông tin phim.'}</p>}

        {!loading && movie && (
          <>
            <section className="cinema-panel cinema-detail-header" aria-labelledby="cinema-detail-title">
              <img className="cinema-detail-poster" alt="" src={poster} width="320" height="480" fetchPriority="high" />
              <div className="cinema-detail-intro">
                {statusLabel !== '—' && <p className="cinema-detail-status">{statusLabel}</p>}
                <h1 id="cinema-detail-title" className="cinema-page-title">{movie.title}</h1>
                <ul className="cinema-detail-tags">
                  {ageMeta.short !== '—' && <li>{ageMeta.short}</li>}
                  {movie.duration != null && <li>{movie.duration} phút</li>}
                  {typesLabel !== '—' && <li>{typesLabel}</li>}
                </ul>
                {showRatingSummary && (
                  <p className="cinema-detail-rating">
                    <Icon name="star" aria-hidden="true" />
                    <strong>{formatReviewRating(movie.averageRating)}</strong>
                    <span>({formatReviewCount(movie.reviewCount)} đánh giá)</span>
                  </p>
                )}
                <p className="cinema-detail-description text-justify">{movie.description || 'Nội dung phim đang được cập nhật.'}</p>
                <div className="cinema-detail-actions">
                  {showBookButton && (
                    <Link className="cinema-action" to={guest ? bookingSignInLink(bookingPath) : bookingPath}>
                      Đặt vé <Icon name="arrow_forward" aria-hidden="true" />
                    </Link>
                  )}
                  {(trailerVideoUrl || trailerEmbedUrl) && (
                    <a href="#cinema-trailer" className="cinema-secondary-action">Xem trailer</a>
                  )}
                </div>
              </div>
            </section>

            {(trailerVideoUrl || trailerEmbedUrl) && (
              <section className="cinema-detail-block" id="cinema-trailer" aria-labelledby="cinema-trailer-title">
                <h2 id="cinema-trailer-title" className="cinema-section-title">Trailer</h2>
                <div className="cinema-trailer-player">
                  {trailerVideoUrl ? (
                    <video key={trailerVideoUrl} src={trailerVideoUrl} controls playsInline preload="metadata" aria-label={`Trailer ${movie.title}`} />
                  ) : (
                    <iframe
                      src={trailerEmbedUrl}
                      title={`Trailer ${movie.title}`}
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  )}
                </div>
              </section>
            )}

            <div className="cinema-detail-columns cinema-detail-block">
              <section className="cinema-panel cinema-detail-data" aria-labelledby="cinema-film-facts">
                <h2 id="cinema-film-facts" className="cinema-section-title">Thông tin phim</h2>
                <dl>
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="cinema-panel cinema-detail-data" aria-labelledby="cinema-film-cast">
                <h2 id="cinema-film-cast" className="cinema-section-title">Diễn viên</h2>
                {actorList.length ? (
                  <ul className="cinema-film-cast">
                    {actorList.map((actor) => {
                      const avatar = resolveMediaUrl(actor.avatarUrl)
                      const meta = [actor.birthYear, actor.hometown].filter(Boolean).join(' · ')
                      return (
                        <li key={actor.id || actor.name}>
                          {avatar ? (
                            <img src={avatar} alt="" width="44" height="44" loading="lazy" />
                          ) : (
                            <span className="cinema-cast-avatar"><Icon name="person" aria-hidden="true" /></span>
                          )}
                          <div><strong>{actor.name}</strong>{meta && <p>{meta}</p>}</div>
                        </li>
                      )
                    })}
                  </ul>
                ) : <p className="cinema-muted">Chưa có thông tin diễn viên.</p>}
              </section>
            </div>

            <div className="cinema-film-reviews">
              <FilmReviewSection
                filmId={movie.id || id}
                filmTitle={movie.title}
                averageRating={movie.averageRating}
                reviewCount={movie.reviewCount}
                onStatsChanged={reloadFilm}
              />
            </div>
          </>
        )}
      </main>
    </CinemaPage>
  )
}

export default MovieDetail
