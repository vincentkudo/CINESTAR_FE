import CinemaPage from '../layout/CinemaPage'

export default function CinemaAuthLayout({ title, description, children, layout = 'split' }) {
  return (
    <CinemaPage showLoginButton={false} showFooter={false}>
      <main id="cinema-content" className={`cinema-content cinema-auth cinema-auth--${layout}`} tabIndex={-1}>
        <div className="cinema-auth-layout">
          {layout !== 'compact' && <div className="cinema-auth-art" aria-hidden="true" />}
          <section className="cinema-panel cinema-auth-panel" aria-labelledby="cinema-auth-title">
            <header>
              <h1 id="cinema-auth-title" className="cinema-page-title">{title}</h1>
              {description && <p className="cinema-muted">{description}</p>}
            </header>
            {children}
          </section>
        </div>
      </main>
    </CinemaPage>
  )
}
