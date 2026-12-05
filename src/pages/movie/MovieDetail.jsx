import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppHeader, AppFooter, Icon, Text, Button, useToast } from '../../components'
import FilmReviewSection from '../../components/review/FilmReviewSection'
import StarRating from '../../components/review/StarRating'
import { getFilmById } from '../../api/film'
import { AGE_RATING_META } from '../../constants/ageRatingMeta'
import { MOVIE_STATUS_OPTIONS } from '../../constants/movieStatusOptions'
import { PAGE_MAIN, PAGE_SHELL } from '../../constants/pageLayout'
import { isCustomerRole, readCurrentUserRole } from '../../constants/userRoleLabels'
import {
  getYoutubeEmbedUrl,
  isDirectVideoUrl,
  isYoutubeTrailerUrl,
  resolveMediaUrl,
} from '../../utils/mediaUrl'
import { formatReviewCount, formatReviewRating } from '../../utils/reviewDisplay'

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
  const toast = useToast()
  const { id } = useParams()
  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)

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
        const data = await getFilmById(id, { signal: ac.signal })
        if (!cancelled) {
          setMovie(data || null)
        }
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return
        toast.error(err?.message || 'Không tải được thông tin phim')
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
  }, [id, toast])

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
  const role = readCurrentUserRole()
  const showBookButton = !role || isCustomerRole(role)
  const posterRef = useRef(null)
  const [heroHeight, setHeroHeight] = useState(null)

  const showRatingSummary =
    Number(movie?.reviewCount) > 0 || Number(movie?.averageRating) > 0

  useEffect(() => {
    const node = posterRef.current
    if (!node) {
      setHeroHeight(null)
      return undefined
    }

    const update = () => {
      const isLg = window.matchMedia('(min-width: 1024px)').matches
      if (!isLg) {
        setHeroHeight(null)
        return
      }
      setHeroHeight(node.offsetHeight > 0 ? node.offsetHeight : null)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    window.addEventListener('resize', update)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [movie, loading, poster])

  const reloadFilm = useCallback(async () => {
    if (!id) return
    try {
      const data = await getFilmById(id)
      setMovie(data || null)
    } catch {
      // Giữ dữ liệu cũ nếu refresh rating thất bại
    }
  }, [id])

  return (
    <div className={PAGE_SHELL}>
      <AppHeader />

      <main className={PAGE_MAIN}>
        {loading && (
          <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
            Đang tải thông tin phim...
          </div>
        )}

        {!loading && !movie && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-500">
            Không tìm thấy thông tin phim.
          </div>
        )}

        <div className="@container">
          <div className="mb-12 grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-12 lg:items-start">
            {/* Movie Poster — lg: căn đỉnh với tiêu đề, đáy với video */}
            <div className="mx-auto w-full max-w-md lg:col-span-4 lg:row-start-1 lg:max-w-none @[480px]:max-w-md">
              <div
                ref={posterRef}
                className="group relative aspect-[2/3] overflow-hidden rounded-xl shadow-2xl shadow-primary/20"
              >
                <img
                  alt={movie?.title || 'Movie Poster'}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  src={poster}
                />
                <div className="absolute left-4 top-4 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  {statusLabel}
                </div>
              </div>
            </div>

            {/* Tiêu đề + trailer — chiều cao khớp poster để căn đỉnh/đáy ổn định */}
            <div
              className="flex min-h-0 flex-col gap-4 lg:col-span-8 lg:col-start-5 lg:row-start-1"
              style={heroHeight ? { height: heroHeight } : undefined}
            >
              <div className="flex shrink-0 flex-col gap-2">
                <Text
                  variant="h1"
                  className="text-4xl font-black tracking-tight text-slate-900 dark:text-white md:text-6xl"
                >
                  {movie?.title || '—'}
                </Text>
                <Text variant="body" className="text-lg font-medium text-slate-600 dark:text-slate-400">
                  {movie?.director
                    ? `Đạo diễn: ${movie.director}`
                    : 'Thông tin đạo diễn đang cập nhật.'}
                </Text>
              </div>

              <div className="flex min-h-0 flex-1 flex-col justify-end">
                <div className="relative aspect-video overflow-hidden rounded-xl bg-black shadow-xl">
                  {trailerVideoUrl ? (
                    <video
                      key={trailerVideoUrl}
                      src={trailerVideoUrl}
                      controls
                      className="h-full w-full object-contain"
                      preload="metadata"
                    />
                  ) : trailerEmbedUrl ? (
                    <iframe
                      src={trailerEmbedUrl}
                      title={`Trailer ${movie?.title || ''}`}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center bg-cover bg-center"
                      style={{ backgroundImage: `url('${poster}')` }}
                    >
                      <span className="rounded-full bg-black/60 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white">
                        Chưa có trailer
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {showRatingSummary ? (
              <div className="flex flex-wrap items-center gap-2 lg:col-span-8 lg:col-start-5 lg:row-start-2">
                <StarRating value={Number(movie?.averageRating) || 0} size="sm" />
                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatReviewRating(movie?.averageRating)}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  ({formatReviewCount(movie?.reviewCount)} đánh giá)
                </span>
              </div>
            ) : null}

            {showBookButton ? (
              <div
                className={`flex flex-wrap gap-4 lg:col-span-8 lg:col-start-5 ${
                  showRatingSummary ? 'lg:row-start-3' : 'lg:row-start-2'
                }`}
              >
                <Link to={`/booking/showtimes?filmId=${id}`} className="flex-1 sm:flex-none">
                  <Button className="flex w-full min-w-[200px] items-center justify-center gap-2 rounded-xl px-8 py-4">
                    <Icon name="confirmation_number" />
                    Đặt vé ngay
                  </Button>
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        {/* Movie Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 mt-16">
          <div className="lg:col-span-2">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <span className="w-2 h-8 bg-primary rounded-full" />
              Thông tin chi tiết
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-8 gap-x-4 glass-panel p-8 rounded-2xl">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Đạo diễn
                </span>
                <span className="text-lg font-medium">{movie?.director || '—'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Thể loại
                </span>
                <span className="text-lg font-medium">{typesLabel}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Thời lượng
                </span>
                <span className="text-lg font-medium">
                  {movie?.duration != null ? `${movie.duration} phút` : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Khởi chiếu
                </span>
                <span className="text-lg font-medium">{formatDate(movie?.releaseDate)}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Quốc gia
                </span>
                <span className="text-lg font-medium">{movie?.country || '—'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Ngôn ngữ
                </span>
                <span className="text-lg font-medium">{movie?.language || '—'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Độ tuổi
                </span>
                <div className="flex items-center gap-2">
                  <span className="bg-red-600 text-white text-xs font-black px-2 py-0.5 rounded">
                    {ageMeta.short}
                  </span>
                  <span className="text-sm">{ageMeta.text}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-primary/70">
                  Trạng thái
                </span>
                <span className="text-primary font-bold">{statusLabel}</span>
              </div>
            </div>

            <div className="mt-12">
              <h3 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <span className="w-2 h-8 bg-primary rounded-full" />
                Nội dung phim
              </h3>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-lg">
                {movie?.description || 'Nội dung phim đang được cập nhật.'}
              </p>
            </div>
          </div>

          {/* Cast Section */}
          <div className="lg:col-span-1">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <span className="w-2 h-8 bg-primary rounded-full" />
              Diễn viên
            </h3>
            <div className="flex flex-col gap-4">
              {actorList.length > 0 ? (
                actorList.map((actor) => {
                  const avatar = resolveMediaUrl(actor.avatarUrl)
                  const meta = [actor.birthYear, actor.hometown].filter(Boolean).join(' · ')
                  return (
                    <div key={actor.id || actor.name} className="flex items-center gap-4 glass-panel p-4 rounded-xl">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={actor.name}
                          className="size-14 rounded-full object-cover border-2 border-primary/30"
                        />
                      ) : (
                        <div className="size-14 rounded-full bg-primary/10 flex items-center justify-center text-primary border-2 border-primary/30">
                          <Icon name="person" className="text-3xl" />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{actor.name}</p>
                        {meta ? (
                          <p className="text-sm text-slate-500 dark:text-slate-400">{meta}</p>
                        ) : null}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="glass-panel p-4 rounded-xl text-sm text-slate-500 dark:text-slate-400">
                  Chưa có thông tin diễn viên.
                </div>
              )}
            </div>
          </div>
        </div>

        {movie ? (
          <FilmReviewSection
            filmId={movie.id || id}
            filmTitle={movie.title}
            averageRating={movie.averageRating}
            reviewCount={movie.reviewCount}
            onStatsChanged={reloadFilm}
          />
        ) : null}
      </main>

      <AppFooter />
    </div>
  )
}

export default MovieDetail

