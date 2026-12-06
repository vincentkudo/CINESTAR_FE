import { useLayoutEffect } from 'react'
import { Outlet } from 'react-router-dom'
import AdminSidebar from '../admin/AdminSidebar'
import useCinemaTheme from '../../hooks/useCinemaTheme'
import './cinemaPage.css'
import './management.css'

function ManagementLayout() {
  const theme = useCinemaTheme()

  useLayoutEffect(() => {
    const body = document.body
    const previousTheme = body.getAttribute('data-cinema-theme')
    body.classList.add('management-theme')
    body.setAttribute('data-cinema-theme', theme.value)

    return () => {
      body.classList.remove('management-theme')
      if (previousTheme === null) body.removeAttribute('data-cinema-theme')
      else body.setAttribute('data-cinema-theme', previousTheme)
    }
  }, [theme.value])

  return (
    <div className="management-shell">
      <a className="cinema-skip" href="#management-content">Đến nội dung quản lý</a>
      <AdminSidebar theme={theme} />
      <div id="management-content" className="management-content" tabIndex={-1}>
        <Outlet />
      </div>
    </div>
  )
}

export default ManagementLayout
