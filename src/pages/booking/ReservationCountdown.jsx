import { useEffect, useState } from 'react'
import { Icon } from '../../components'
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
      className="cinema-reservation-timer"
      role="timer"
      aria-label={expired ? 'Đã hết thời gian giữ ghế' : `Còn ${label} để thanh toán`}
    >
      <p>
        <Icon name="timer" aria-hidden="true" />
        Thời gian còn lại
      </p>
      <strong data-expired={expired || undefined}>
        {label}
      </strong>
      <span>
        {expired
          ? 'Đã hết thời gian giữ ghế. Vui lòng đặt vé lại.'
          : 'Hoàn tất thanh toán trước khi hết thời gian giữ ghế.'}
      </span>
    </div>
  )
}

export default ReservationCountdown
