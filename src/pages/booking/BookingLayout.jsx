import { Link, useLocation } from 'react-router-dom'
import { AppFooter, AppHeader, Icon, Text } from '../../components'
import { PAGE_MAIN, PAGE_SHELL } from '../../constants/pageLayout'
import {
  BOOKING_HERO,
  BOOKING_HERO_OVERLAY,
  BOOKING_MUTED,
  BOOKING_STEP_DONE,
  BOOKING_STEP_IDLE,
  BOOKING_TEXT,
  BOOKING_TITLE_BLACK,
} from '../../constants/themeSurfaces'
import { BOOKING_STEPS } from './bookingData'

function BookingLayout({ eyebrow, title, subtitle, children, aside }) {
  const location = useLocation()
  const currentStepIndex = BOOKING_STEPS.findIndex((step) => location.pathname.startsWith(step.path))

  return (
    <div className={PAGE_SHELL}>
      <AppHeader />

      <main className={`${PAGE_MAIN} space-y-8`}>
        <section className={`${BOOKING_HERO} p-6 md:p-10`}>
          <div className={BOOKING_HERO_OVERLAY} />
          <div className="relative grid gap-8 lg:grid-cols-[1fr_420px] lg:items-end">
            <div className="space-y-5">
              <nav className={`flex flex-wrap items-center gap-2 text-sm ${BOOKING_MUTED}`}>
                <Link className="hover:text-primary" to="/">
                  Trang chủ
                </Link>
                <Icon name="chevron_right" className="text-base" />
                <span className="text-primary">Đơn đặt vé</span>
              </nav>

              <div className="space-y-3">
                <span className="inline-flex rounded-full border border-primary/30 bg-primary/10 px-4 py-1 text-xs font-bold uppercase tracking-[0.28em] text-primary">
                  {eyebrow}
                </span>
                <Text variant="h1" className={`max-w-3xl text-4xl tracking-tight md:text-6xl ${BOOKING_TITLE_BLACK}`}>
                  {title}
                </Text>
                <Text variant="body" className={`max-w-2xl text-base leading-7 md:text-lg ${BOOKING_TEXT}`}>
                  {subtitle}
                </Text>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
              {BOOKING_STEPS.map((step, index) => {
                const isActive = index === currentStepIndex
                const isDone = currentStepIndex > index

                return (
                  <div
                    key={step.path}
                    className={`rounded-2xl border p-4 transition ${
                      isActive
                        ? 'border-primary bg-primary text-white shadow-lg shadow-primary/30 ring-2 ring-primary/20'
                        : isDone
                          ? BOOKING_STEP_DONE
                          : `${BOOKING_STEP_IDLE} opacity-95`
                    }`}
                  >
                    <div className={`mb-3 flex items-center justify-between ${isActive ? '' : isDone ? 'text-primary dark:text-violet-200' : 'text-slate-400 dark:text-slate-500'}`}>
                      <Icon name={isDone ? 'check_circle' : step.icon} className="text-2xl" />
                      <span className={`text-xs font-bold ${isActive ? 'text-white/90' : isDone ? '' : 'text-slate-400 dark:text-slate-500'}`}>
                        0{index + 1}
                      </span>
                    </div>
                    <p className={`text-sm font-bold ${isActive ? '' : isDone ? '' : 'text-slate-600 dark:text-slate-400'}`}>
                      {step.label}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <div className={aside ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]' : ''}>
          <div className="min-w-0">{children}</div>
          {aside ? <aside className="lg:sticky lg:top-28 lg:self-start">{aside}</aside> : null}
        </div>
      </main>

      <AppFooter />
    </div>
  )
}

export default BookingLayout
