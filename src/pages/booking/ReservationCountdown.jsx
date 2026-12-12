import { useEffect, useState } from 'react'
import { Icon } from '../../components'
import { formatCountdownFromMs } from './bookingData'

function ReservationCountdown({ deadlineMs, onlinePayment = false }) {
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
  const deadlineLabel = onlinePayment ? 'thanh toán' : 'giữ ghế'

  return (
    <div
      className="cinema-reservation-timer"
      role="timer"
      aria-label={expired ? `Đã hết thời gian ${deadlineLabel}` : `Còn ${label} để thanh toán`}
    >
      <p>
        <Icon name="timer" aria-hidden="true" />
        {onlinePayment ? 'Thời gian thanh toán còn lại' : 'Thời gian còn lại'}
      </p>
      <strong data-expired={expired || undefined}>
        {label}
      </strong>
      <span>
        {expired
          ? `Đã hết thời gian ${deadlineLabel}. Vui lòng đặt vé lại.`
          : (onlinePayment ? 'Hoàn tất thanh toán trước khi hết thời gian trên.' : 'Hoàn tất thanh toán trước khi hết thời gian giữ ghế.')}
      </span>
    </div>
  )
}

export default ReservationCountdown
