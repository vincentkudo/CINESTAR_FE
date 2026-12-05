import { Link, useLocation } from 'react-router-dom'
import CinemaPage from '../../components/layout/CinemaPage'
import Icon from '../../components/Icon'
import { BOOKING_STEPS } from './bookingData'

export default function CinemaBookingLayout({
  title,
  subtitle,
  counterSale,
  backTo,
  backLabel,
  aside,
  asideFirstOnMobile = false,
  children,
}) {
  const { pathname } = useLocation()
  const activeIndex = BOOKING_STEPS.findIndex((step) => pathname.startsWith(step.path))

  return (
    <CinemaPage>
      <main id="cinema-content" className="cinema-content cinema-booking" tabIndex={-1}>
        {backTo && (
          <Link to={backTo} className="cinema-back-link">
            <Icon name="arrow_back" aria-hidden="true" /> {backLabel}
          </Link>
        )}
        <div className="cinema-booking-heading">
          <h1 className="cinema-page-title">{title}</h1>
          {counterSale && <p className="cinema-muted">Bán vé tại quầy</p>}
          {subtitle && <p className="cinema-muted">{subtitle}</p>}
        </div>
        <ol className="cinema-booking-progress" aria-label="Tiến độ đặt vé">
          {BOOKING_STEPS.map((step, index) => (
            <li key={step.path} aria-current={index === activeIndex ? 'step' : undefined}
              data-complete={index < activeIndex || undefined}>
              <span aria-hidden="true">{index < activeIndex ? '✓' : index + 1}</span>
              {step.label}
            </li>
          ))}
        </ol>
        {aside ? (
          <div className={`cinema-booking-grid${asideFirstOnMobile ? ' cinema-booking-grid--aside-first' : ''}`}>
            <div className="cinema-booking-main">{children}</div>
            {aside}
          </div>
        ) : <div className="cinema-booking-main cinema-booking-main--wide">{children}</div>}
      </main>
    </CinemaPage>
  )
}
