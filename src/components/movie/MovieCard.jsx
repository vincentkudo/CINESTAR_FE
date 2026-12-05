import { Link } from 'react-router-dom'
import Icon from '../Icon'
import { formatReviewRating } from '../../utils/reviewDisplay'

export default function MovieCard({
  to,
  title,
  duration,
  genres,
  ageLabel,
  statusLabel,
  posterSrc,
  posterAlt,
  averageRating,
  reviewCount,
}) {
  const hasRating = Number(reviewCount) > 0 || Number(averageRating) > 0

  return (
    <article className="cinema-movie-card">
      <Link className="cinema-card-link" to={to}>
        <div className="cinema-card-poster">
          <img src={posterSrc} alt={posterAlt} loading="lazy" decoding="async" width="300" height="450" />
          {ageLabel && <span className="cinema-card-age">{ageLabel}</span>}
        </div>
        <h3>{title}</h3>
      </Link>
      <p className="cinema-card-meta">{[duration, genres].filter((item) => item && item !== '—').join(' · ')}</p>
      {(statusLabel || hasRating) && (
        <p className="cinema-card-details">
          {statusLabel && <span>{statusLabel}</span>}
          {hasRating && (
            <span className="cinema-card-rating" aria-label={`Điểm đánh giá ${formatReviewRating(averageRating)}`}>
              <Icon name="star" aria-hidden="true" />
              {formatReviewRating(averageRating)}
              {Number(reviewCount) > 0 && ` (${Number(reviewCount).toLocaleString('vi-VN')})`}
            </span>
          )}
        </p>
      )}
    </article>
  )
}
