import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  ConfirmModal,
  CustomSelect,
  Icon,
  Input,
  PagePagination,
  Text,
  useToast,
} from '../../components'
import {
  buildCinemasSearchBody,
  deleteCinema,
  getCinemaManagerLabel,
  searchCinemas,
  searchMyManagedCinemas,
  updateCinemaStatus,
} from '../../api/cinema'
import {
  CINEMA_STATUS_BADGE_CLASS,
  CINEMA_STATUS_LABEL_VI,
  CINEMA_STATUS_OPTIONS,
} from '../../constants/cinemaStatusOptions'
import { isCinemaManagementReadOnlyFromStorage } from '../../constants/managementAccess'

const PAGE_SIZE = 12

const MANAGEMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  ...CINEMA_STATUS_OPTIONS,
]

function formatLocation(cinema) {
  return cinema?.address || '—'
}

function formatHours(cinema) {
  const open = String(cinema?.openTime || '').slice(0, 5)
  const close = String(cinema?.closeTime || '').slice(0, 5)
  if (!open && !close) return '—'
  return `${open || '—'} – ${close || '—'}`
}

function CinemaManagement() {
  const toast = useToast()
  const navigate = useNavigate()
  const readOnly = isCinemaManagementReadOnlyFromStorage()
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [rows, setRows] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pendingDeleteCinema, setPendingDeleteCinema] = useState(null)
  const [deletingId, setDeletingId] = useState('')
  const [statusUpdatingIds, setStatusUpdatingIds] = useState({})
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
  }, [debouncedKeyword, statusFilter])

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    const ac = new AbortController()

    const body = buildCinemasSearchBody({
      page,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
      status: statusFilter,
    })
    const searchFn = readOnly ? searchMyManagedCinemas : searchCinemas

    ;(async () => {
      try {
        const data = await searchFn(body, { signal: ac.signal })
        if (cancelled) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách rạp')
        setRows([])
        setTotalPages(0)
        setTotalElements(0)
        setHasNext(false)
        setHasPrevious(false)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [page, debouncedKeyword, statusFilter, refreshTick, readOnly, toast])

  const handleDeleteCinema = useCallback(async () => {
    const cinema = pendingDeleteCinema
    if (!cinema?.id) return

    try {
      setDeletingId(cinema.id)
      const data = await deleteCinema(cinema.id)
      toast.success(data?.message || 'Xóa rạp thành công')
      setPendingDeleteCinema(null)
      setRefreshTick((n) => n + 1)
    } catch (e) {
      toast.error(e?.message || 'Xóa rạp thất bại')
    } finally {
      setDeletingId('')
    }
  }, [pendingDeleteCinema, toast])

  const handleStatusChange = useCallback(
    async (cinema, nextStatus) => {
      if (!cinema?.id || !nextStatus || nextStatus === cinema.status) return

      const prevStatus = cinema.status
      setRows((items) =>
        items.map((item) =>
          item.id === cinema.id ? { ...item, status: nextStatus } : item,
        ),
      )
      setStatusUpdatingIds((ids) => ({ ...ids, [cinema.id]: true }))

      try {
        await updateCinemaStatus(cinema.id, nextStatus)
        toast.success('Cập nhật trạng thái rạp thành công')
      } catch (e) {
        setRows((items) =>
          items.map((item) =>
            item.id === cinema.id ? { ...item, status: prevStatus } : item,
          ),
        )
        toast.error(e?.message || 'Cập nhật trạng thái rạp thất bại')
      } finally {
        setStatusUpdatingIds((ids) => {
          const next = { ...ids }
          delete next[cinema.id]
          return next
        })
      }
    },
    [toast],
  )

  return (
    <>
    <main className="flex-1 min-w-0 p-6 md:p-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
            Quản lý rạp
          </Text>
          <Text variant="small" className="text-slate-500 dark:text-slate-400 mt-1">
            {readOnly
              ? 'Xem thông tin các rạp được phân quyền quản lý'
              : 'Quản lý danh sách rạp và trạng thái hoạt động'}
          </Text>
        </div>
        {!readOnly ? (
          <Link to="/management/cinemas/create">
            <Button
              type="button"
              variant="primary"
              className="px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-primary/30"
            >
              <Icon name="add" />
              Tạo rạp mới
            </Button>
          </Link>
        ) : null}
      </header>

      <section className="surface-panel p-6 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <Input
              name="cinemaSearch"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm kiếm mã, tên hoặc địa chỉ rạp..."
              icon="search"
            />
          </div>
          <div>
            <CustomSelect
              name="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={MANAGEMENT_STATUS_OPTIONS}
              placeholder="Tất cả trạng thái"
            />
          </div>
        </div>
      </section>

      <div className="surface-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="surface-inset border-b border-slate-200 dark:border-primary/20">
                <th className="px-6 py-4 font-semibold text-sm">Mã rạp</th>
                <th className="px-6 py-4 font-semibold text-sm">Tên rạp</th>
                <th className="px-6 py-4 font-semibold text-sm">Quản lý</th>
                <th className="px-6 py-4 font-semibold text-sm">Địa chỉ</th>
                <th className="px-6 py-4 font-semibold text-sm">Liên hệ</th>
                <th className="px-6 py-4 font-semibold text-sm">Giờ mở cửa</th>
                <th className="px-6 py-4 font-semibold text-sm min-w-[150px]">Trạng thái</th>
                {!readOnly ? (
                  <th className="px-6 py-4 font-semibold text-sm text-center">Hành động</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
              {!loading &&
                rows.map((cinema) => {
                  const badgeClass =
                    CINEMA_STATUS_BADGE_CLASS[cinema.status] ||
                    'bg-slate-500/10 text-slate-500 border-slate-500/20'
                  return (
                    <tr
                      key={cinema.id || cinema.code}
                      className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-primary/5 transition-colors"
                      onClick={() => navigate(`/management/cinemas/${cinema.id}`)}
                    >
                      <td className="px-6 py-4 font-semibold">{cinema.code || '—'}</td>
                      <td className="px-6 py-4">{cinema.name || '—'}</td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                        {getCinemaManagerLabel(cinema)}
                      </td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                        {formatLocation(cinema)}
                      </td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                        {cinema.phone || '—'}
                      </td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="schedule" className="text-base" />
                          {formatHours(cinema)}
                        </span>
                      </td>
                      <td
                        className="px-6 py-4 min-w-[150px]"
                        onClick={readOnly ? undefined : (e) => e.stopPropagation()}
                      >
                        {readOnly ? (
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${badgeClass}`}
                          >
                            {CINEMA_STATUS_LABEL_VI[cinema.status] || cinema.status || '—'}
                          </span>
                        ) : (
                          <select
                            value={cinema.status || ''}
                            disabled={Boolean(statusUpdatingIds[cinema.id])}
                            onChange={(e) => handleStatusChange(cinema, e.target.value)}
                            className={`rounded-full border px-3 py-1 text-xs font-bold outline-none transition disabled:cursor-wait disabled:opacity-60 ${badgeClass}`}
                          >
                            {CINEMA_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      {!readOnly ? (
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex justify-center gap-2">
                            <Link to={`/management/cinemas/${cinema.id}/edit`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="p-2 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-all"
                              >
                                <Icon name="edit" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                              onClick={() => setPendingDeleteCinema(cinema)}
                              disabled={deletingId === cinema.id}
                            >
                              <Icon name="delete" />
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>

        <div className="surface-inset border-t border-slate-200 dark:border-primary/20 px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {loading && (
            <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
              Đang tải danh sách rạp...
            </Text>
          )}
          {!loading && rows.length === 0 && (
            <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
              Không có rạp phù hợp.
            </Text>
          )}
          {!loading && rows.length > 0 && (
            <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
              {totalElements > 0
                ? `Hiển thị ${rows.length} / ${totalElements} rạp`
                : `Đang hiển thị ${rows.length} rạp`}
            </Text>
          )}
          <PagePagination
            page={page}
            totalPages={totalPages}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            loading={loading}
            onPageChange={setPage}
            className="self-end sm:self-auto"
          />
        </div>
      </div>
    </main>

      {!readOnly ? (
        <ConfirmModal
          isOpen={Boolean(pendingDeleteCinema)}
          title="Xác nhận xóa rạp"
          message={`Bạn có chắc chắn muốn xóa rạp "${pendingDeleteCinema?.name || pendingDeleteCinema?.code || ''}"?`}
          onConfirm={handleDeleteCinema}
          onCancel={() => setPendingDeleteCinema(null)}
          disableConfirm={deletingId === pendingDeleteCinema?.id}
          closeOnOverlayClick={deletingId !== pendingDeleteCinema?.id}
        />
      ) : null}
    </>
  )
}

export default CinemaManagement