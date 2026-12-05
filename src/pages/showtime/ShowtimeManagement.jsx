import { useCallback, useEffect, useState } from 'react'
import {
  Button,
  ConfirmModal,
  CustomSelect,
  Icon,
  Input,
  PagePagination,
  SearchableSelect,
  Text,
  useToast,
} from '../../components'
import { getManagementCinemas } from '../../api/cinema'
import { deleteShowtime, searchShowtimesForManagement } from '../../api/showtime'
import ShowtimeModal from '../../components/showtime/ShowtimeModal'
import { useCursorFilmOptions } from '../../hooks/useCursorFilmOptions'
import {
  getShowtimeCinemaId,
  getShowtimeFilm,
  getShowtimeHall,
} from '../booking/bookingData'
import {
  SHOWTIME_STATUS_BADGE_CLASS,
  SHOWTIME_STATUS_LABEL_VI,
  SHOWTIME_STATUS_OPTIONS,
} from '../../constants/showtimeStatusOptions'
import { isManagementOperationsReadOnly } from '../../constants/managementAccess'

const PAGE_SIZE = 12

const MANAGEMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  ...SHOWTIME_STATUS_OPTIONS,
]

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value).replace('T', ' ').slice(0, 16)
  return d.toLocaleString('vi-VN')
}

function getFilmName(showtime) {
  const film = getShowtimeFilm(showtime)
  return film?.title || film?.name || showtime?.filmId || '—'
}

function getCinemaName(showtime, cinemaNameById) {
  const cinemaId = getShowtimeCinemaId(showtime)
  if (cinemaId && cinemaNameById?.[cinemaId]) return cinemaNameById[cinemaId]
  return cinemaId || '—'
}

function getHallName(showtime) {
  const hall = getShowtimeHall(showtime)
  return hall?.name || showtime?.hallId || '—'
}

function ShowtimeManagement() {
  const toast = useToast()
  const readOnly = isManagementOperationsReadOnly()
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [cinemaFilter, setCinemaFilter] = useState('')
  const [filmId, setFilmId] = useState('')
  const [showDate, setShowDate] = useState('')
  const [cinemaOptions, setCinemaOptions] = useState([])
  const [cinemaNameById, setCinemaNameById] = useState({})
  const [rows, setRows] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingShowtimeId, setEditingShowtimeId] = useState(null)
  const [viewingShowtimeId, setViewingShowtimeId] = useState(null)
  const [pendingDeleteShowtime, setPendingDeleteShowtime] = useState(null)
  const [deletingId, setDeletingId] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const {
    options: filmOptions,
    loading: filmOptionsLoading,
    loadingMore: filmOptionsLoadingMore,
    hasMore: filmOptionsHasMore,
    onSearchChange: onFilmSearchChange,
    onLoadMore: onFilmLoadMore,
  } = useCursorFilmOptions({
    statusIn: ['NOW_SHOWING', 'COMING_SOON', 'ENDED'],
  })

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
  }, [debouncedKeyword, statusFilter, cinemaFilter, filmId, showDate])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()

    ;(async () => {
      try {
        const list = await getManagementCinemas({ signal: ac.signal })
        if (cancelled) return
        const nameMap = {}
        const options = (list || []).map((cinema) => {
          if (cinema?.id) {
            nameMap[cinema.id] = cinema.name || cinema.code || cinema.id
          }
          return {
            value: cinema.id,
            label: cinema.name || cinema.code || cinema.id,
          }
        })
        setCinemaNameById(nameMap)
        setCinemaOptions(options)
      } catch {
        if (!cancelled) setCinemaOptions([])
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const ac = new AbortController()

    ;(async () => {
      try {
        const data = await searchShowtimesForManagement(
          {
            cinemaId: cinemaFilter || undefined,
            filmId: filmId || undefined,
            showDate: showDate || undefined,
            page,
            size: PAGE_SIZE,
            keyword: debouncedKeyword,
            status: statusFilter,
          },
          { signal: ac.signal },
        )
        if (cancelled) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách suất chiếu')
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
  }, [page, debouncedKeyword, statusFilter, cinemaFilter, filmId, showDate, refreshTick, toast])

  const handleDeleteShowtime = useCallback(async () => {
    const showtime = pendingDeleteShowtime
    if (!showtime?.id) return

    try {
      setDeletingId(showtime.id)
      const data = await deleteShowtime(showtime.id)
      toast.success(data?.message || 'Xóa suất chiếu thành công')
      setPendingDeleteShowtime(null)
      setRefreshTick((n) => n + 1)
    } catch (e) {
      toast.error(e?.message || 'Xóa suất chiếu thất bại')
    } finally {
      setDeletingId('')
    }
  }, [pendingDeleteShowtime, toast])

  return (
    <>
      <main className="flex-1 min-w-0 p-6 md:p-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
              Quản lý suất chiếu
            </Text>
            <Text variant="small" className="text-slate-500 dark:text-slate-400 mt-1">
              Lên lịch phim theo rạp, phòng chiếu và khung giờ
            </Text>
          </div>
          {!readOnly ? (
            <Button
              type="button"
              variant="primary"
              className="px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-primary/30"
              onClick={() => setCreateOpen(true)}
            >
              <Icon name="add" />
              Tạo suất chiếu
            </Button>
          ) : null}
        </header>

        <section className="surface-panel p-6 mb-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
            <div>
              <Input
                name="showtimeSearch"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm phim, rạp, phòng..."
                icon="search"
              />
            </div>
            <CustomSelect
              name="cinemaFilter"
              value={cinemaFilter}
              onChange={(e) => setCinemaFilter(e.target.value)}
              options={[{ value: '', label: 'Tất cả rạp' }, ...cinemaOptions]}
              placeholder="Tất cả rạp"
            />
            <SearchableSelect
              name="filmId"
              value={filmId}
              onChange={(e) => setFilmId(e.target.value)}
              options={[{ value: '', label: 'Tất cả phim' }, ...filmOptions]}
              placeholder="Tất cả phim"
              searchPlaceholder="Tìm phim"
              icon="movie"
              serverSearch
              onSearchChange={onFilmSearchChange}
              onLoadMore={onFilmLoadMore}
              hasMore={filmOptionsHasMore}
              loading={filmOptionsLoading}
              loadingMore={filmOptionsLoadingMore}
            />
            <input
              name="showDate"
              type="date"
              value={showDate}
              onChange={(e) => setShowDate(e.target.value)}
              className="surface-input w-full rounded-lg border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 dark:text-white"
            />
            <CustomSelect
              name="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={MANAGEMENT_STATUS_OPTIONS}
              placeholder="Tất cả trạng thái"
            />
          </div>
        </section>

        <div className="surface-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="surface-inset border-b border-slate-200 dark:border-primary/20">
                  <th className="px-6 py-4 font-semibold text-sm">Phim</th>
                  <th className="px-6 py-4 font-semibold text-sm">Rạp</th>
                  <th className="px-6 py-4 font-semibold text-sm">Phòng</th>
                  <th className="px-6 py-4 font-semibold text-sm">Bắt đầu</th>
                  <th className="px-6 py-4 font-semibold text-sm">Kết thúc</th>
                  <th className="px-6 py-4 font-semibold text-sm min-w-[150px]">Trạng thái</th>
                  {!readOnly ? (
                    <th className="px-6 py-4 font-semibold text-sm text-center">Hành động</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
                {!loading &&
                  rows.map((showtime) => {
                    const statusLabel =
                      SHOWTIME_STATUS_LABEL_VI[showtime.status] || showtime.status || '—'
                    const badgeClass =
                      SHOWTIME_STATUS_BADGE_CLASS[showtime.status] ||
                      'bg-slate-500/10 text-slate-500 border-slate-500/20'
                    return (
                      <tr
                        key={showtime.id}
                        className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-primary/5 transition-colors"
                        onClick={() => setViewingShowtimeId(showtime.id)}
                      >
                        <td className="px-6 py-4">{getFilmName(showtime)}</td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {getCinemaName(showtime, cinemaNameById)}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {getHallName(showtime)}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {formatDateTime(showtime.startDateTime || showtime.startTime)}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {formatDateTime(showtime.endDateTime || showtime.endTime)}
                        </td>
                        <td className="px-6 py-4 min-w-[150px]">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${badgeClass}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        {!readOnly ? (
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="p-2 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-all"
                                onClick={() => setEditingShowtimeId(showtime.id)}
                              >
                                <Icon name="edit" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                                onClick={() => setPendingDeleteShowtime(showtime)}
                                disabled={deletingId === showtime.id}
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
                Đang tải danh sách suất chiếu...
              </Text>
            )}
            {!loading && rows.length === 0 && (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                Không có suất chiếu phù hợp.
              </Text>
            )}
            {!loading && rows.length > 0 && (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                {totalElements > 0
                  ? `Hiển thị ${rows.length} / ${totalElements} suất chiếu`
                  : `Đang hiển thị ${rows.length} suất chiếu`}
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

        <ShowtimeModal
          isOpen={createOpen}
          mode="create"
          cinemaNameById={cinemaNameById}
          onCancel={() => setCreateOpen(false)}
          onSubmitted={() => {
            setCreateOpen(false)
            setRefreshTick((n) => n + 1)
          }}
        />

        <ShowtimeModal
          isOpen={Boolean(editingShowtimeId)}
          mode="edit"
          showtimeId={editingShowtimeId}
          cinemaNameById={cinemaNameById}
          onCancel={() => setEditingShowtimeId(null)}
          onSubmitted={() => {
            setEditingShowtimeId(null)
            setRefreshTick((n) => n + 1)
          }}
        />

        <ShowtimeModal
          isOpen={Boolean(viewingShowtimeId)}
          mode="view"
          showtimeId={viewingShowtimeId}
          cinemaNameById={cinemaNameById}
          onCancel={() => setViewingShowtimeId(null)}
        />
      </main>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteShowtime)}
        title="Xác nhận xóa suất chiếu"
        message={`Bạn có chắc chắn muốn xóa suất chiếu "${getFilmName(pendingDeleteShowtime)}"?`}
        onConfirm={handleDeleteShowtime}
        onCancel={() => setPendingDeleteShowtime(null)}
        disableConfirm={deletingId === pendingDeleteShowtime?.id}
        closeOnOverlayClick={deletingId !== pendingDeleteShowtime?.id}
      />
    </>
  )
}

export default ShowtimeManagement
