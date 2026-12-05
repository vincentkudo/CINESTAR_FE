import { useEffect } from 'react'
import { getBookingById } from '../../api/booking'
import { getPaymentSession } from '../../api/payment'
import { mergeVerifiedPaymentSession } from './bookingPresentation'

const REFRESH_INTERVAL = 5000

export default function useBookingUpdates(bookingId, {
  poll,
  loadBookingImmediately = false,
  setBooking,
  setPaymentSession,
  setPaymentChecked,
}) {
  useEffect(() => {
    if (!bookingId) return undefined
    const controller = new AbortController()
    const { signal } = controller
    let paymentPending = false
    let bookingPending = false

    async function refreshPayment() {
      if (paymentPending) return
      paymentPending = true
      let checked = false
      try {
        const session = await getPaymentSession(bookingId, { signal })
        checked = true
        if (!signal.aborted && session) {
          setPaymentSession((current) => mergeVerifiedPaymentSession(session, current))
        }
      } catch (error) {
        checked = error?.status === 404
        // Payment and booking can become available independently.
      } finally {
        if (!signal.aborted) setPaymentChecked?.(checked)
        paymentPending = false
      }
    }

    async function refreshBooking() {
      if (bookingPending) return
      bookingPending = true
      try {
        const booking = await getBookingById(bookingId, { signal })
        if (!signal.aborted && booking) setBooking(booking)
      } catch {
        // Preserve the last booking data while a newer response is unavailable.
      } finally {
        bookingPending = false
      }
    }

    refreshPayment()
    if (loadBookingImmediately) refreshBooking()
    const timer = poll ? window.setInterval(() => {
      refreshPayment()
      refreshBooking()
    }, REFRESH_INTERVAL) : null

    return () => {
      controller.abort()
      if (timer !== null) window.clearInterval(timer)
    }
  }, [bookingId, poll, loadBookingImmediately, setBooking, setPaymentSession, setPaymentChecked])
}
