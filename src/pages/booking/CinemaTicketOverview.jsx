import { getBookingCinemaName, getBookingHallName } from './bookingData'
import { formatBookingCode, formatTicketShowtime, getBookingSeatLabels } from './bookingPresentation'

export default function CinemaTicketOverview({ booking, bookingId, confirmed = false }) {
  const id = booking?.id || bookingId
  const venue = [getBookingCinemaName(booking), getBookingHallName(booking)].filter((value) => value !== '—')
  const seats = getBookingSeatLabels(booking)

  return (
    <section className="cinema-panel cinema-step-panel">
      <h2 className="cinema-section-title">{booking?.filmTitle || 'Thông tin đơn đặt vé'}</h2>
      <dl className="cinema-ticket-facts">
        <div>
          <dt>{confirmed ? 'Mã đặt vé' : 'Mã đơn'}</dt>
          <dd><code>{formatBookingCode(id)}</code></dd>
        </div>
        {venue.length > 0 && <div><dt>Rạp và phòng</dt><dd>{venue.join(' · ')}</dd></div>}
        {booking?.showtimeStartDateTime && <div><dt>Suất chiếu</dt><dd>{formatTicketShowtime(booking)}</dd></div>}
        {seats.length > 0 && <div><dt>Ghế</dt><dd>{seats.join(', ')}</dd></div>}
      </dl>
    </section>
  )
}
