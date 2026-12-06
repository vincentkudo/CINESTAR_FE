import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../Button'
import Icon from '../Icon'
import Input from '../Input'
import { useToast } from '../useToast'
import { buildBookingsSearchBody, searchMyBookingHistory } from '../../api/booking'
import {
  buildReviewSearchBody,
  createFilmReview,
  findMyReviewForFilm,
  searchFilmReviews,
  updateReview,
} from '../../api/review'
import { isCustomerRole } from '../../constants/userRoleLabels'
import {
  formatReviewCount,
  formatReviewRating,
  isReviewAlreadyExistsError,
  isReviewForbiddenError,
  readStoredCurrentUser,
} from '../../utils/reviewDisplay'
import ReviewCard from './ReviewCard'
import ReviewForm from './ReviewForm'
import StarRating from './StarRating'

function FilmReviewSection({ filmId, filmTitle, averageRating = 0, reviewCount = 0, onStatsChanged }) {
  const toast = useToast()
  const currentUser = readStoredCurrentUser()
  const currentUserId = currentUser?.id
  const isCustomer = isCustomerRole()

  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [cursor, setCursor] = useState(null)
  const [hasNext, setHasNext] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [myReview, setMyReview] = useState(null)
  const [eligible, setEligible] = useState(false)
  const [eligibilityLoading, setEligibilityLoading] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  const ratingLabel = formatReviewRating(averageRating)
  const countLabel = formatReviewCount(reviewCount)
  const canWriteReview = Boolean(currentUserId && isCustomer && eligible && !myReview)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  const loadReviews = useCallback(
    async ({ append = false, nextCursor = null } = {}) => {
      if (!filmId) return
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      try {
        const data = await searchFilmReviews(
          filmId,
          buildReviewSearchBody({ cursor: nextCursor, size: 10, keyword: debouncedKeyword }),
          { guest: !currentUserId },
        )
        const items = data?.data || []
        setReviews((prev) => (append ? [...prev, ...items] : items))
        setCursor(data?.nextCursor || null)
        setHasNext(Boolean(data?.hasNext))
      } catch (err) {
        if (!append) {
          setReviews([])
          setCursor(null)
          setHasNext(false)
        }
        toast.error(err?.message || 'Không tải được đánh giá')
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [filmId, debouncedKeyword, currentUserId, toast],
  )

  const refreshAll = useCallback(() => {
    setRefreshTick((n) => n + 1)
    onStatsChanged?.()
  }, [onStatsChanged])

  useEffect(() => {
    loadReviews()
  }, [loadReviews, refreshTick])

  useEffect(() => {
    if (!filmId || !currentUserId || !isCustomer) {
      setMyReview(null)
      setEligible(false)
      return
    }

    let cancelled = false
    setEligibilityLoading(true)

    ;(async () => {
      try {
        const [ownReview, historyPage] = await Promise.all([
          findMyReviewForFilm(filmId, currentUserId),
          filmTitle
            ? searchMyBookingHistory(
                buildBookingsSearchBody({
                  page: 1,
                  size: 1,
                  extraFilters: [{ field: 'FILM_TITLE', operator: 'EQ', value: String(filmTitle).trim() }],
                }),
              )
            : Promise.resolve(null),
        ])
        if (cancelled) return
        setMyReview(ownReview)
        const hasPaidBooking = (historyPage?.data || []).length > 0
        setEligible(hasPaidBooking)
      } catch {
        if (!cancelled) {
          setMyReview(null)
          setEligible(false)
        }
      } finally {
        if (!cancelled) setEligibilityLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [filmId, filmTitle, currentUserId, isCustomer, refreshTick])

  const visibleReviews = useMemo(() => {
    if (!myReview?.id) return reviews
    return reviews.filter((item) => String(item.id) !== String(myReview.id))
  }, [reviews, myReview])

  const handleCreateReview = async (payload) => {
    setSubmitting(true)
    try {
      const created = await createFilmReview(filmId, payload)
      toast.success('Đã gửi đánh giá')
      setShowCreateForm(false)
      setMyReview(created)
      refreshAll()
    } catch (err) {
      if (isReviewAlreadyExistsError(err)) {
        toast.info('Bạn đã đánh giá phim này. Đang tải lại...')
        const existing = await findMyReviewForFilm(filmId, currentUserId)
        setMyReview(existing)
        setShowCreateForm(false)
        refreshAll()
        return
      }
      if (isReviewForbiddenError(err)) {
        toast.error('Chỉ khách đã mua vé và thanh toán mới được đánh giá phim này.')
        return
      }
      toast.error(err?.message || 'Không thể gửi đánh giá')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateReview = async (reviewId, payload) => {
    setSubmitting(true)
    try {
      const updated = await updateReview(reviewId, payload)
      toast.success('Đã cập nhật đánh giá')
      setMyReview(updated)
      refreshAll()
    } catch (err) {
      toast.error(err?.message || 'Không thể cập nhật đánh giá')
      throw err
    } finally {
      setSubmitting(false)
    }
  }

  const handleReviewDeleted = () => {
    setMyReview(null)
    refreshAll()
  }

  return (
    <section className="mt-16">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-8">
        <div>
          <h3 className="text-2xl font-bold flex items-center gap-2">
            <span className="w-2 h-8 bg-primary rounded-full" />
            Đánh giá phim
          </h3>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400">
            <StarRating value={Number(averageRating) || 0} size="md" />
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{ratingLabel}</span>
            <span>·</span>
            <span>{countLabel} lượt đánh giá</span>
          </div>
        </div>

        {canWriteReview && !showCreateForm ? (
          <Button variant="primary" className="rounded-xl px-5" onClick={() => setShowCreateForm(true)}>
            <Icon name="rate_review" />
            Viết đánh giá
          </Button>
        ) : null}
      </div>

      {!currentUserId ? (
        <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Đăng nhập
          </Link>{' '}
          để viết đánh giá và bình luận.
        </div>
      ) : null}

      {currentUserId && isCustomer && !eligibilityLoading && !eligible && !myReview ? (
        <div className="mb-6 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
          Bạn cần mua vé và thanh toán thành công trước khi đánh giá phim này.
        </div>
      ) : null}

      {myReview ? (
        <div className="mb-8">
          <p className="text-sm font-semibold text-primary mb-3">Đánh giá của bạn</p>
          <ReviewCard review={myReview} onUpdated={handleUpdateReview} onDeleted={handleReviewDeleted} />
        </div>
      ) : null}

      {showCreateForm ? (
        <div className="mb-8">
          <ReviewForm submitting={submitting} onCancel={() => setShowCreateForm(false)} onSubmit={handleCreateReview} />
        </div>
      ) : null}

      <div className="mb-6 max-w-md">
        <Input
          name="reviewKeyword"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm trong đánh giá..."
          icon="search"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-6">Đang tải đánh giá...</p>
      ) : null}

      {!loading && visibleReviews.length === 0 && !myReview ? (
        <p className="text-sm text-slate-500 py-6">Chưa có đánh giá nào cho phim này.</p>
      ) : null}

      <div className="space-y-6">
        {visibleReviews.map((review) => (
          <ReviewCard
            key={review.id}
            review={review}
            onUpdated={async (reviewId, payload) => {
              await handleUpdateReview(reviewId, payload)
            }}
            onDeleted={() => {
              refreshAll()
            }}
          />
        ))}
      </div>

      {hasNext ? (
        <div className="mt-8 flex justify-center">
          <Button variant="ghost" className="rounded-xl border border-primary/20 px-6" onClick={() => loadReviews({ append: true, nextCursor: cursor })} disabled={loadingMore}>
            {loadingMore ? 'Đang tải...' : 'Xem thêm đánh giá'}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

export default FilmReviewSection
