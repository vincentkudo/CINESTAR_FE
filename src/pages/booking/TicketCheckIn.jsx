import { useRef, useState } from 'react'
import { checkInTicket } from '../../api/booking'
import { formatDateTime } from './bookingData'

const RESULT_LABELS = {
  ACCEPTED: 'Cho vào rạp',
  ALREADY_USED: 'Vé đã dùng',
  INVALID_TICKET: 'Vé không hợp lệ hoặc đã hủy',
  WRONG_CINEMA: 'Vé không thuộc rạp bạn phụ trách',
  TOO_EARLY: 'Chưa đến giờ soát vé',
  TOO_LATE: 'Đã hết giờ soát vé',
}

export default function TicketCheckIn() {
  const input = useRef(null)
  const inFlight = useRef(false)
  const pending = useRef(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (inFlight.current) return

    const qrCode = input.current.value.trim()
    if (!/^[A-Za-z0-9_-]{32}$/.test(qrCode)) {
      setResult(null)
      setError('Mã QR vé không đúng định dạng. Hãy quét lại.')
      input.current.select()
      return
    }

    const scan = pending.current?.qrCode === qrCode
      ? pending.current
      : { qrCode, requestId: crypto.randomUUID() }
    pending.current = scan
    inFlight.current = true
    setBusy(true)
    setError('')
    setResult(null)

    try {
      setResult(await checkInTicket(scan))
      pending.current = null
      input.current.value = ''
    } catch (cause) {
      setError(cause?.message || 'Chưa xác nhận được vé. Nhấn Enter để thử lại.')
    } finally {
      inFlight.current = false
      setBusy(false)
      input.current.focus()
    }
  }

  return (
    <main className="space-y-6">
      <h1 className="cinema-page-title">Soát vé</h1>
      <section className="cinema-panel cinema-step-panel max-w-2xl">
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-48 flex-1 flex-col gap-2">
            <label htmlFor="ticket-scan">Mã QR vé</label>
            <input
              id="ticket-scan"
              ref={input}
              autoFocus
              autoComplete="off"
              readOnly={busy}
              className="rounded-lg border border-slate-400 bg-transparent px-4 py-3"
              placeholder="Quét QR hoặc nhập mã"
            />
          </div>
          <button className="cinema-action" disabled={busy}>
            {busy ? 'Đang kiểm tra…' : 'Soát vé'}
          </button>
        </form>
        {error && <p className="mt-4 text-red-600 dark:text-red-300" role="alert">{error}</p>}
        {result && (
          <div
            className={`mt-4 rounded-lg border p-4 ${result.status === 'ACCEPTED'
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-amber-500 bg-amber-500/10'}`}
            role="status"
          >
            <p className="text-2xl font-bold">{RESULT_LABELS[result.status] || 'Không thể xác nhận vé'}</p>
            {result.filmTitle && <p>{result.filmTitle}</p>}
            {result.seatCode && <p>{[result.hallName, `Ghế ${result.seatCode}`].filter(Boolean).join(' · ')}</p>}
            {result.checkedInAt && <p>{formatDateTime(result.checkedInAt)}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
