import { Icon } from '../../components'
import {
  formatFilmAgeRatingShort,
  formatFilmDurationLabel,
  formatFilmFormatLabel,
  formatFilmGenresLabel,
  getFilmRecordPoster,
  getFilmRecordTitle,
} from './bookingData'

function BookingFilmSummary({ film, loading }) {
  if (loading) {
    return (
      <p className="cinema-panel cinema-film-summary cinema-empty" role="status">Đang tải thông tin phim…</p>
    )
  }

  if (!film) return null

  const title = getFilmRecordTitle(film)
  const poster = getFilmRecordPoster(film)
  const ageLabel = formatFilmAgeRatingShort(film)
  const durationLabel = formatFilmDurationLabel(film)
  const formatLabel = formatFilmFormatLabel(film)
  const genresLabel = formatFilmGenresLabel(film)

  return (
    <aside className="cinema-panel cinema-film-summary" aria-label="Phim đang chọn">
      <div className="cinema-summary-poster">
        <img alt="" src={poster} width="200" height="300" />
        {ageLabel && ageLabel !== '—' && <span className="cinema-card-age">{ageLabel}</span>}
      </div>
      <div className="cinema-summary-film-details">
        <h2>{title}</h2>
        <p><Icon name="schedule" aria-hidden="true" /> {durationLabel} · {formatLabel}</p>
        <p>{genresLabel}</p>
      </div>
    </aside>
  )
}

export default BookingFilmSummary
