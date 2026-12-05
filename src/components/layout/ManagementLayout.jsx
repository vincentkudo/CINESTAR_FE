import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { AdminSidebar, AppFooter } from '..'
import { PAGE_SHELL_STACK, PAGE_SIDEBAR_ROW } from '../../constants/pageLayout'

function ManagementLayout() {
  useEffect(() => {
    document.documentElement.classList.add('management-scrollbar-hidden')
    document.body.classList.add('management-scrollbar-hidden')

    return () => {
      document.documentElement.classList.remove('management-scrollbar-hidden')
      document.body.classList.remove('management-scrollbar-hidden')
    }
  }, [])

  return (
    <div className={PAGE_SHELL_STACK}>
      <div className={PAGE_SIDEBAR_ROW}>
        <AdminSidebar />
        <Outlet />
      </div>
      <AppFooter />
    </div>
  )
}

export default ManagementLayout
