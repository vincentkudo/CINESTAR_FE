import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { isCustomerRole, managementHomePath, readCurrentUserRole } from '../../constants/userRoleLabels'
import { bookingSignInLink } from '../../utils/authSession'
import { isOperatorRole, isStaffSellMode } from './bookingData'

export default function BookingAccess() {
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const role = readCurrentUserRole()
  const counterSale = isStaffSellMode(searchParams)

  if (!role) {
    return <Navigate to={bookingSignInLink(pathname + search)} replace />
  }
  if (counterSale ? isOperatorRole(role) : isCustomerRole(role)) {
    return <Outlet />
  }
  return <Navigate to={isOperatorRole(role) ? managementHomePath(role) : '/movies'} replace />
}
