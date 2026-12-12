import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import { ToastProvider, ChatWidget } from './components'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import VerifyOtp from './pages/auth/VerifyOtp'
import AuthCallback from './pages/auth/AuthCallback'
import ForgotPassword from './pages/auth/ForgotPassword'
import MovieList from './pages/movie/MovieList'
import MovieDetail from './pages/movie/MovieDetail'
import MovieManagement from './pages/movie/MovieManagement'
import MovieImportDrafts from './pages/movie/MovieImportDrafts'
import MovieCreate from './pages/movie/MovieCreate'
import MovieEdit from './pages/movie/MovieEdit'
import CinemaManagement from './pages/cinema/CinemaManagement'
import CinemaCreate from './pages/cinema/CinemaCreate'
import CinemaEdit from './pages/cinema/CinemaEdit'
import CinemaView from './pages/cinema/CinemaView'
import HallManagement from './pages/hall/HallManagement'
import ShowtimeManagement from './pages/showtime/ShowtimeManagement'
import ShowtimeSelection from './pages/booking/ShowtimeSelection'
import SeatFoodSelection from './pages/booking/SeatFoodSelection'
import Payment from './pages/booking/Payment'
import BookingResult from './pages/booking/BookingResult'
import BookingHistory from './pages/booking/BookingHistory'
import BookingAccess from './pages/booking/BookingAccess'
import BookingDetail from './pages/booking/BookingDetail'
import BookingManagement from './pages/booking/BookingManagement'
import TicketCheckIn from './pages/booking/TicketCheckIn'
import ProductManagement from './pages/product/ProductManagement'
import ManagementLayout from './components/layout/ManagementLayout'
import RequireRole from './components/layout/RequireRole'
import UserProfile from './pages/user/UserProfile'
import UserManagement from './pages/user/UserManagement'
import PricingPolicyManagement from './pages/pricing/PricingPolicyManagement'
import PromotionManagement from './pages/promotion/PromotionManagement'
import RevenueStatistics from './pages/statistics/RevenueStatistics'
import FilmTypeManagement from './pages/film-type/FilmTypeManagement'
import CustomerRankManagement from './pages/customer-rank/CustomerRankManagement'
import ActorManagement from './pages/actor/ActorManagement'
import { managementHomePath } from './constants/userRoleLabels'

function ManagementHome() {
  return <Navigate to={managementHomePath()} replace />
}

function resolveRootRedirectPath() {
  return '/movies'
}

function App() {
  const rootPath = resolveRootRedirectPath()

  return (
    <ToastProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/movies" element={<MovieList />} />
        <Route path="/movies/:id" element={<MovieDetail />} />
        <Route path="/profile" element={<UserProfile />} />
        <Route
          path="/bookings"
          element={
            <RequireRole allowedRoles={['CUSTOMER', 'USER']} fallback="/movies">
              <BookingHistory />
            </RequireRole>
          }
        />
        <Route path="/bookings/:id" element={<BookingDetail />} />
        <Route path="/booking" element={<Navigate to="/booking/showtimes" replace />} />
        <Route element={<BookingAccess />}>
          <Route path="/booking/showtimes" element={<ShowtimeSelection />} />
          <Route path="/booking/seats" element={<SeatFoodSelection />} />
          <Route path="/booking/payment" element={<Payment />} />
        </Route>
        <Route path="/booking/result" element={<BookingResult />} />
        <Route path="/management" element={<ManagementLayout />}>
          <Route index element={<ManagementHome />} />
          <Route path="check-in" element={
            <RequireRole allowedRoles={['ADMIN', 'MANAGER', 'STAFF']} fallback="/movies">
              <TicketCheckIn />
            </RequireRole>
          } />
          <Route path="movies" element={<MovieManagement />} />
          <Route path="movies/imports" element={
            <RequireRole allowedRoles={['ADMIN']} fallback="/management/movies">
              <MovieImportDrafts />
            </RequireRole>
          } />
          <Route path="movies/create" element={<MovieCreate />} />
          <Route path="movies/:id/edit" element={<MovieEdit />} />
          <Route
            path="film-types"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/halls"
              >
                <FilmTypeManagement />
              </RequireRole>
            }
          />
          <Route
            path="actors"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/halls"
              >
                <ActorManagement />
              </RequireRole>
            }
          />
          <Route
            path="customer-ranks"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/halls"
              >
                <CustomerRankManagement />
              </RequireRole>
            }
          />
          <Route
            path="cinemas/create"
            element={
              <RequireRole allowedRoles={['ADMIN']} fallback="/management/cinemas">
                <CinemaCreate />
              </RequireRole>
            }
          />
          <Route
            path="cinemas/:id/edit"
            element={
              <RequireRole allowedRoles={['ADMIN']} fallback="/management/cinemas">
                <CinemaEdit />
              </RequireRole>
            }
          />
          <Route
            path="cinemas/:id"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER']}
                fallback="/management/halls"
              >
                <CinemaView />
              </RequireRole>
            }
          />
          <Route
            path="cinemas"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER']}
                fallback="/management/halls"
              >
                <CinemaManagement />
              </RequireRole>
            }
          />
          <Route
            path="halls"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <HallManagement />
              </RequireRole>
            }
          />
          <Route
            path="showtimes"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <ShowtimeManagement />
              </RequireRole>
            }
          />
          <Route
            path="pricing-policies"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <PricingPolicyManagement />
              </RequireRole>
            }
          />
          <Route
            path="promotions"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <PromotionManagement />
              </RequireRole>
            }
          />
          <Route
            path="bookings"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <BookingManagement />
              </RequireRole>
            }
          />
          <Route
            path="products"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <ProductManagement />
              </RequireRole>
            }
          />
          <Route
            path="users"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER', 'STAFF']}
                fallback="/management/movies"
              >
                <UserManagement />
              </RequireRole>
            }
          />
          <Route
            path="statistics"
            element={
              <RequireRole
                allowedRoles={['ADMIN', 'MANAGER']}
                fallback="/management/halls"
              >
                <RevenueStatistics />
              </RequireRole>
            }
          />
        </Route>
        <Route path="/" element={<Navigate to={rootPath} replace />} />
      </Routes>
      <ChatWidget />
    </BrowserRouter>
    </ToastProvider>
  )
}

export default App
