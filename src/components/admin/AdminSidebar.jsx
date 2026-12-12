import { useId, useRef, useState } from 'react'
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom'
import { logout, clearStoredAuth } from '../../api/auth'
import {
  CINEMA_MANAGEMENT_ROLES,
  MANAGEMENT_OPERATION_ROLES,
} from '../../constants/managementAccess'
import { formatRoleLabel, readCurrentUserRole } from '../../constants/userRoleLabels'
import Icon from '../Icon'
import Avatar from '../user/Avatar'
import { useToast } from '../useToast'

const MENU_GROUPS = [
  {
    label: 'Danh mục phim',
    links: [
      { to: '/management/movies', name: 'Phim', icon: 'movie', roles: ['ADMIN'] },
      { to: '/management/movies/imports', name: 'Phim chờ duyệt', icon: 'fact_check', roles: ['ADMIN'] },
      { to: '/management/film-types', name: 'Thể loại', icon: 'movie_filter' },
      { to: '/management/actors', name: 'Diễn viên', icon: 'person' },
    ],
  },
  {
    label: 'Vận hành rạp',
    links: [
      { to: '/management/cinemas', name: 'Rạp chiếu', icon: 'festival', roles: CINEMA_MANAGEMENT_ROLES },
      { to: '/management/halls', name: 'Phòng chiếu', icon: 'meeting_room' },
      { to: '/management/showtimes', name: 'Suất chiếu', icon: 'event_available' },
      { to: '/management/pricing-policies', name: 'Chính sách giá', icon: 'payments' },
      { to: '/booking/showtimes?staffSell=1', name: 'Bán vé tại quầy', icon: 'point_of_sale' },
      { to: '/management/bookings', name: 'Đơn đặt vé', icon: 'receipt_long' },
      { to: '/management/check-in', name: 'Soát vé', icon: 'qr_code_scanner' },
      { to: '/management/products', name: 'Sản phẩm', icon: 'fastfood' },
    ],
  },
  {
    label: 'Khách hàng',
    links: [
      { to: '/management/users', name: 'Người dùng', icon: 'group' },
      { to: '/management/customer-ranks', name: 'Hạng khách hàng', icon: 'military_tech' },
      { to: '/management/promotions', name: 'Mã giảm giá', icon: 'sell' },
      { to: '/management/statistics', name: 'Thống kê & báo cáo', icon: 'bar_chart', roles: CINEMA_MANAGEMENT_ROLES },
    ],
  },
]

function readCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null')
  } catch {
    return null
  }
}

export default function AdminSidebar({ theme }) {
  const toast = useToast()
  const navigate = useNavigate()
  const onFilmImports = Boolean(useMatch('/management/movies/imports'))
  const menuId = useId()
  const menuButton = useRef(null)
  const [open, setOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const user = readCurrentUser()
  const role = readCurrentUserRole()
  const userName = String(user?.name || '').trim() || 'Tài khoản quản lý'
  const themeLabel = theme.value === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
      clearStoredAuth()
      toast.success('Đăng xuất thành công')
      navigate('/login')
    } catch (error) {
      toast.error(error?.message || 'Không thể đăng xuất')
    } finally {
      setLoggingOut(false)
    }
  }

  function handleEscape(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false)
      menuButton.current?.focus()
    }
  }

  return (
    <aside className="management-sidebar" data-open={open} onKeyDown={handleEscape}>
      <div className="management-sidebar-top">
        <button
          type="button"
          className="management-icon-button management-menu-toggle"
          ref={menuButton}
          aria-label={open ? 'Đóng điều hướng quản lý' : 'Mở điều hướng quản lý'}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((previous) => !previous)}
        >
          <Icon name={open ? 'close' : 'menu'} aria-hidden="true" />
        </button>
        <Link className="management-brand" to="/movies" aria-label="CinemaStar, xem phim">
          <Icon name="movie_filter" aria-hidden="true" />
          <strong>Cinema<span>Star</span></strong>
        </Link>
        <button
          type="button"
          className="management-icon-button"
          aria-label={themeLabel}
          title={themeLabel}
          onClick={theme.onToggle}
        >
          <Icon name={theme.value === 'dark' ? 'light_mode' : 'dark_mode'} aria-hidden="true" />
        </button>
      </div>

      <div id={menuId} className="management-sidebar-body">
        <nav className="management-nav" aria-label="Điều hướng quản lý">
          {MENU_GROUPS.map(({ label, links }) => {
            const visibleLinks = links.filter(({ roles = MANAGEMENT_OPERATION_ROLES }) => roles.includes(role))
            if (!visibleLinks.length) return null

            return (
              <div className="management-nav-group" key={label}>
                <p>{label}</p>
                <ul>
                  {visibleLinks.map(({ to, name, icon }) => (
                    <li key={to}>
                      <NavLink to={to} end={onFilmImports && to === '/management/movies'} onClick={() => setOpen(false)}>
                        <Icon name={icon} aria-hidden="true" />
                        <span>{name}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>

        <div className="management-account">
          <Avatar name={userName} className="h-8 w-8" linkClassName="management-profile-link" />
          <div className="management-account-name">
            <p>{userName}</p>
            <small>{formatRoleLabel(role)}</small>
          </div>
          <button
            type="button"
            className="management-icon-button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label={loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
            title="Đăng xuất"
          >
            <Icon name="logout" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  )
}
