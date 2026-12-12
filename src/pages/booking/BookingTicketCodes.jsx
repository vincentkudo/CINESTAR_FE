import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { getMyBookingTickets } from '../../api/booking'

const ENTRY_STATUS = {
  CHECKED_IN: 'Đã vào rạp',
  PARTIALLY_CHECKED_IN: 'Đã soát một số ghế',
  NOT_CHECKED_IN: 'Chưa vào rạp',
}

export default function BookingTicketCodes({ bookingId }) {
  const [tickets, setTickets] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const data = await getMyBookingTickets(bookingId, { signal: controller.signal })
        const images = await Promise.all(data.map(async ticket => ({
          ...ticket,
          image: ticket.qrCode ? await QRCode.toDataURL(ticket.qrCode, { width: 224 }) : null,
        })))
        if (!controller.signal.aborted) setTickets(images)
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause?.message || 'Không tải được mã QR vé.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [bookingId, attempt])

  if (!loading && !error && tickets.length === 0) return null

  return (
    <section className="cinema-panel cinema-step-panel">
      <h2 className="cinema-section-title">Mã QR đặt vé</h2>
      {loading && <p role="status">Đang tải mã QR…</p>}
      {error && (
        <>
          <p role="alert">{error}</p>
          <button className="cinema-secondary-action" type="button" onClick={() => {
            setLoading(true)
            setError('')
            setAttempt(value => value + 1)
          }}>Thử lại</button>
        </>
      )}
      <div className="flex flex-wrap gap-4">
        {tickets.map(ticket => (
          <figure key={ticket.seatCode} className="rounded-lg border border-slate-400 p-3 text-center">
            {ticket.image && (
              <img src={ticket.image} alt={`Mã QR đặt vé cho ghế ${ticket.seatCode}`} width="224" height="224" />
            )}
            <figcaption className="mt-2">
              <strong>Ghế {ticket.seatCode}</strong>
              <p>{ENTRY_STATUS[ticket.status]}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
