import { useEffect, useRef, useState } from 'react'
import { checkInTicket } from '../../api/booking'
import Icon from '../../components/Icon'
import { formatDateTime, formatShowtimeDate, formatShowtimeTime } from './bookingData'

const IDLE_CLEAR_MS = 120_000
const MAX_VISIBLE_SCANS = 2

const RESULT_LABELS = {
  ACCEPTED: 'Cho vào rạp',
  ALREADY_USED: 'Vé đã dùng',
  INVALID_TICKET: 'Vé không hợp lệ hoặc đã hủy',
  WRONG_CINEMA: 'Vé không thuộc rạp bạn phụ trách',
}

function formatShowtime(start, end) {
  if (!start) return ''
  const time = formatShowtimeTime(start)
  const endTime = formatShowtimeTime(end)
  return [endTime ? `${time}–${endTime}` : time, formatShowtimeDate(start)].filter(Boolean).join(' · ')
}

function ScanCard({ label, scan }) {
  const result = scan?.outcome
  const accepted = result?.status === 'ACCEPTED'
  const tone = !result ? 'border-[var(--cinema-border)]'
    : accepted ? 'border-emerald-500' : 'border-amber-500'
  const scanTime = result?.checkedInAt
    ? formatDateTime(result.checkedInAt, { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
    : ''
  const details = result?.seatCode ? [
    { label: 'Suất chiếu', value: formatShowtime(result.showtimeStartDateTime, result.showtimeEndDateTime), icon: 'event' },
    { label: 'Rạp chiếu', value: result.cinemaName, icon: 'location_on' },
    { label: 'Phòng chiếu', value: result.hallName, icon: 'meeting_room' },
    { label: 'Ghế', value: result.seatCode, icon: 'event_seat' },
    { label: result.status === 'ALREADY_USED' ? 'Đã soát lúc' : 'Giờ soát vé', value: scanTime, icon: 'schedule' },
  ] : []

  return (
    <section className={`flex min-h-72 min-w-0 flex-col overflow-hidden rounded-2xl border bg-[var(--cinema-panel)] ${tone}`}>
      <div className="border-b border-[var(--cinema-border)] px-5 py-3 text-sm font-semibold text-[var(--cinema-muted)]">
        {label}
      </div>
      {result ? (
        <>
          <div className={`flex items-center gap-3 px-5 py-4 ${accepted
            ? 'text-[var(--cinema-success)]' : 'text-[var(--cinema-link)]'}`} role="status" aria-atomic="true">
            <Icon name={accepted ? 'check_circle' : 'warning'} aria-hidden="true" className="shrink-0 text-3xl" />
            <h2 className="text-xl font-bold tracking-tight lg:text-3xl">
              {RESULT_LABELS[result.status] || 'Không thể xác nhận vé'}
            </h2>
          </div>
          {details.length > 0 && (
            <div className="space-y-4 px-5 pb-5">
              {result.filmTitle && (
                <div>
                  <p className="mb-1 text-sm font-semibold text-[var(--cinema-muted)]">Phim</p>
                  <p className="break-words text-xl font-bold tracking-tight lg:text-2xl">{result.filmTitle}</p>
                </div>
              )}
              <dl className="grid gap-2 sm:grid-cols-2">
                {details.filter(item => item.value).map(item => (
                  <div key={item.label} className="min-w-0 rounded-lg bg-[var(--cinema-raised)] px-3 py-3">
                    <dt className="mb-1 flex items-center gap-2 text-sm font-semibold text-[var(--cinema-muted)]">
                      <Icon name={item.icon} aria-hidden="true" />
                      {item.label}
                    </dt>
                    <dd className="break-words font-semibold">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-[var(--cinema-muted)]">
          <Icon name="qr_code_scanner" aria-hidden="true" className="text-4xl text-[var(--cinema-link)]" />
          <p>Chưa có lượt quét</p>
        </div>
      )}
    </section>
  )
}
export default function TicketCheckIn() {
  const screen = useRef(null)
  const input = useRef(null)
  const inFlight = useRef(false)
  const pending = useRef(null)
  const [busy, setBusy] = useState(false)
  const [scanResults, setScanResults] = useState([])
  const [error, setError] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === screen.current)
    const onEscape = (event) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('fullscreenchange', syncFullscreen)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen)
      document.removeEventListener('keydown', onEscape)
    }
  }, [])

  useEffect(() => {
    if (!scanResults.length) return undefined
    const timeout = window.setTimeout(() => setScanResults([]), IDLE_CLEAR_MS)
    return () => window.clearTimeout(timeout)
  }, [scanResults])
  async function toggleFullscreen() {
    if (expanded) {
      setExpanded(false)
    } else if (document.fullscreenElement === screen.current) {
      await document.exitFullscreen()
    } else if (screen.current?.requestFullscreen) {
      try {
        await screen.current.requestFullscreen()
      } catch {
        setExpanded(true)
      }
    } else {
      setExpanded(true)
    }
    input.current?.focus()
  }

  async function submit(event) {
    event.preventDefault()
    if (inFlight.current) return

    const qrCode = input.current.value.trim()
    if (!/^[A-Za-z0-9_-]{32}$/.test(qrCode)) {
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

    try {
      const outcome = await checkInTicket(scan)
      setScanResults(current => [
        { outcome },
        ...current,
      ].slice(0, MAX_VISIBLE_SCANS))
      pending.current = null
      if (input.current) input.current.value = ''
    } catch (cause) {
      setError(cause?.message || 'Chưa xác nhận được vé. Nhấn Enter để thử lại.')
    } finally {
      inFlight.current = false
      setBusy(false)
      input.current?.focus()
    }
  }

  const activeFullscreen = fullscreen || expanded
  const [latestScan, previousScan] = scanResults

  return (
    <main
      ref={screen}
      className={`w-full overflow-auto bg-[var(--cinema-bg)] p-5 text-[var(--cinema-text)] md:p-8 xl:p-10 ${expanded ? 'fixed inset-0 z-[100]' : ''}`}
    >
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="cinema-page-title">Soát vé</h1>
          <button
            type="button"
            className="cinema-secondary-action inline-flex items-center gap-2"
            onClick={toggleFullscreen}
          >
            <Icon name={activeFullscreen ? 'fullscreen_exit' : 'fullscreen'} aria-hidden="true" />
            {activeFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          </button>
        </header>

        <section className="cinema-panel cinema-step-panel">
          <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <label htmlFor="ticket-scan" className="text-sm font-semibold">Mã QR vé</label>
              <input
                id="ticket-scan"
                ref={input}
                autoFocus
                autoComplete="off"
                readOnly={busy}
                className="min-h-14 rounded-lg border border-[var(--cinema-outline)] bg-[var(--cinema-raised)] px-4 text-lg"
                placeholder="Quét QR hoặc nhập mã"
              />
            </div>
            <button className="cinema-action min-h-14 px-6" disabled={busy}>
              {busy ? 'Đang kiểm tra…' : 'Soát vé'}
            </button>
          </form>
          {error && <p className="mt-4 text-[var(--cinema-error)]" role="alert">{error}</p>}
        </section>

        <div className="grid items-stretch gap-4 lg:grid-cols-2">
          <ScanCard label="Lượt mới nhất" scan={latestScan} />
          <ScanCard label="Lượt trước" scan={previousScan} />
        </div>
      </div>
    </main>
  )
}
