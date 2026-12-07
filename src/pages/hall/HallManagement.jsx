import { useCallback, useEffect, useState } from 'react'
import {
  Button,
  ConfirmModal,
  CustomSelect,
  HallModal,
  Icon,
  Input,
  PagePagination,
  Text,
  useToast,
} from '../../components'
import {
  buildHallsSearchBody,
  deleteHall,
  getHallCinemaLabel,
  getManagementCinemas,
  mapCinemasToSelectOptions,
  searchHalls,
} from '../../api/hall'
import {
  HALL_STATUS_BADGE_CLASS,
  HALL_STATUS_LABEL_VI,
  HALL_STATUS_OPTIONS,
} from '../../constants/hallStatusOptions'
import { isManagementOperationsReadOnly } from '../../constants/managementAccess'

const PAGE_SIZE = 12

const MANAGEMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  ...HALL_STATUS_OPTIONS,
]

function seatCount(hall) {
  const n = hall?.seats?.length
  return Number.isFinite(n) ? n : 0
}

function HallManagement() {
  const toast = useToast()
  const readOnly = isManagementOperationsReadOnly()
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [cinemaFilter, setCinemaFilter] = useState('')
  const [cinemaOptions, setCinemaOptions] = useState([{ value: '', label: 'Tất cả rạp' }])
  const [managedCinemaOptions, setManagedCinemaOptions] = useState([])
  const [rows, setRows] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingHallId, setEditingHallId] = useState(null)
  const [viewingHallId, setViewingHallId] = useState(null)
  const [pendingDeleteHall, setPendingDeleteHall] = useState(null)
  const [deletingId, setDeletingId] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
  }, [debouncedKeyword, statusFilter, cinemaFilter])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    ;(async () => {
      try {
        const list = await getManagementCinemas({ signal: ac.signal })
        if (cancelled) return
        setCinemaOptions(mapCinemasToSelectOptions(list, { includeAll: true }))
        setManagedCinemaOptions(mapCinemasToSelectOptions(list, { includeAll: false }))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách rạp')
        setCinemaOptions([{ value: '', label: 'Tất cả rạp' }])
        setManagedCinemaOptions([])
      }
    })()
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [toast])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const ac = new AbortController()

    const body = buildHallsSearchBody({
      page,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
      status: statusFilter,
      cinemaId: cinemaFilter || undefined,
      sortBy: [{ field: 'TIME_CREATED', direction: 'DESC' }],
    })

    ;(async () => {
      try {
        const data = await searchHalls(body, { signal: ac.signal })
        if (cancelled) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách phòng chiếu')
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
  }, [page, debouncedKeyword, statusFilter, cinemaFilter, refreshTick, toast])

  const handleDeleteHall = useCallback(async () => {
    const hall = pendingDeleteHall
    if (!hall?.id) return

    try {
      setDeletingId(hall.id)
      const data = await deleteHall(hall.id)
      toast.success(data?.message || 'Xóa phòng chiếu thành công')
      setPendingDeleteHall(null)
      setRefreshTick((n) => n + 1)
    } catch (e) {
      toast.error(e?.message || 'Xóa phòng chiếu thất bại')
    } finally {
      setDeletingId('')
    }
  }, [pendingDeleteHall, toast])

  return (
    <>
      <main className="flex-1 min-w-0 p-6 md:p-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
              Quản lý phòng chiếu
            </Text>
            <Text variant="small" className="text-slate-500 dark:text-slate-400 mt-1">
              Danh sách phòng chiếu theo rạp và trạng thái hoạt động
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
              Tạo phòng mới
            </Button>
          ) : null}
        </header>

        <section className="surface-panel p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <Input
                name="hallSearch"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm tên phòng, ID..."
                icon="search"
              />
            </div>
            <div>
              <CustomSelect
                name="cinemaFilter"
                value={cinemaFilter}
                onChange={(e) => setCinemaFilter(e.target.value)}
                options={cinemaOptions}
                placeholder="Tất cả rạp"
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
                  <th className="px-6 py-4 font-semibold text-sm">Tên phòng</th>
                  <th className="px-6 py-4 font-semibold text-sm">Rạp</th>
                  <th className="px-6 py-4 font-semibold text-sm">Số ghế</th>
                  <th className="px-6 py-4 font-semibold text-sm min-w-[150px]">Trạng thái</th>
                  {!readOnly ? (
                    <th className="px-6 py-4 font-semibold text-sm text-center">Hành động</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
                {!loading &&
                  rows.map((hall) => {
                    const statusLabel =
                      HALL_STATUS_LABEL_VI[hall.status] || hall.status || '—'
                    const badgeClass =
                      HALL_STATUS_BADGE_CLASS[hall.status] ||
                      'bg-slate-500/10 text-slate-500 border-slate-500/20'
                    return (
                      <tr
                        key={hall.id}
                        className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-primary/5 transition-colors"
                        onClick={() => setViewingHallId(hall.id)}
                      >
                        <td className="px-6 py-4 font-semibold">{hall.name || '—'}</td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {getHallCinemaLabel(hall, managedCinemaOptions)}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                          {seatCount(hall)} ghế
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
                                onClick={() => setEditingHallId(hall.id)}
                              >
                                <Icon name="edit" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                                onClick={() => setPendingDeleteHall(hall)}
                                disabled={deletingId === hall.id}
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
                Đang tải danh sách phòng chiếu...
              </Text>
            )}
            {!loading && rows.length === 0 && (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                Không có phòng chiếu phù hợp.
              </Text>
            )}
            {!loading && rows.length > 0 && (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                {totalElements > 0
                  ? `Hiển thị ${rows.length} / ${totalElements} phòng`
                  : `Đang hiển thị ${rows.length} phòng`}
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

        <HallModal
          isOpen={createOpen}
          mode="create"
          cinemaOptions={managedCinemaOptions}
          onCancel={() => setCreateOpen(false)}
          onSubmitted={() => {
            setCreateOpen(false)
            setRefreshTick((n) => n + 1)
          }}
        />

        <HallModal
          isOpen={Boolean(editingHallId)}
          mode="edit"
          hallId={editingHallId}
          cinemaOptions={managedCinemaOptions}
          onCancel={() => setEditingHallId(null)}
          onSubmitted={() => {
            setEditingHallId(null)
            setRefreshTick((n) => n + 1)
          }}
        />

        <HallModal
          isOpen={Boolean(viewingHallId)}
          mode="view"
          hallId={viewingHallId}
          cinemaOptions={managedCinemaOptions}
          onCancel={() => setViewingHallId(null)}
        />
      </main>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteHall)}
        title="Xác nhận xóa phòng chiếu"
        message={`Bạn có chắc chắn muốn xóa phòng "${pendingDeleteHall?.name || ''}"?`}
        onConfirm={handleDeleteHall}
        onCancel={() => setPendingDeleteHall(null)}
        disableConfirm={deletingId === pendingDeleteHall?.id}
        closeOnOverlayClick={deletingId !== pendingDeleteHall?.id}
      />
    </>
  )
}

export default HallManagement
