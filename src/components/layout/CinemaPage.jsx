import AppHeader from '../AppHeader'
import AppFooter from '../AppFooter'
import useCinemaTheme from '../../hooks/useCinemaTheme'
import './cinemaPage.css'

export default function CinemaPage({ children, showLoginButton = true, showFooter = true }) {
  const cinemaTheme = useCinemaTheme()

  return (
    <div className="cinema-page" data-cinema-theme={cinemaTheme.value}>
      <a className="cinema-skip" href="#cinema-content">Đến nội dung chính</a>
      <AppHeader showLoginButton={showLoginButton} cinemaTheme={cinemaTheme} />
      {children}
      {showFooter && <AppFooter />}
    </div>
  )
}
