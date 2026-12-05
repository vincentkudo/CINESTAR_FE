import { useEffect, useState } from 'react'
import { Icon } from '../../components'
import { BOOKING_BORDER_T, BOOKING_MUTED, BOOKING_TITLE_BLACK } from '../../constants/themeSurfaces'
import { formatCountdownFromMs } from './bookingData'

function ReservationCountdown({ deadlineMs }) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, Number(deadlineMs || 0) - Date.now()),
  )

  useEffect(() => {
    if (!deadlineMs) return undefined
    const tick = () => setRemainingMs(Math.max(0, deadlineMs - Date.now()))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [deadlineMs])

  const expired = remainingMs <= 0
  const label = formatCountdownFromMs(remainingMs)

  return (
    <div
      className={`mt-5 border-t pt-5 text-center ${BOOKING_BORDER_T}`}
      role="timer"
      aria-live="polite"
      aria-label={expired ? 'Đã hết thời gian giữ ghế' : `Còn ${label} để thanh toán`}
    >
      <p className={`flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider ${BOOKING_MUTED}`}>
        <Icon name="timer" className="text-base" />
        Thời gian còn lại
      </p>
      <p
        className={`mt-2 font-mono text-4xl font-black tabular-nums tracking-wider ${
          expired ? 'text-red-500 dark:text-red-400' : BOOKING_TITLE_BLACK
        }`}
      >
        {label}
      </p>
      <p className={`mt-2 text-xs ${expired ? 'text-red-600 dark:text-red-400' : BOOKING_MUTED}`}>
        {expired
          ? 'Đã hết thời gian giữ ghế. Vui lòng đặt vé lại.'
          : 'Hoàn tất thanh toán trước khi hết thời gian giữ ghế.'}
      </p>
    </div>
  )
}

export default ReservationCountdown
