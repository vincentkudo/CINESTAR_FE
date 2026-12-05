import { useCallback, useEffect, useState } from 'react'
import {
  ActorModal,
  Button,
  ConfirmModal,
  Icon,
  Input,
  PagePagination,
  Text,
  useToast,
} from '../../components'
import { buildActorsSearchBody, deleteActor, searchActors } from '../../api/filmActor'
import {
  canWriteAdminCatalog,
  isAdminCatalogReadOnly,
} from '../../constants/managementAccess'
import { readCurrentUserRole } from '../../constants/userRoleLabels'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const PAGE_SIZE = 12

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function ActorAvatar({ actor }) {
  const src = resolveMediaUrl(actor?.avatarUrl)
  if (src) {
    return (
      <img
        src={src}
        alt={actor?.name || 'Avatar'}
        className="size-10 rounded-full object-cover border border-primary/20"
      />
    )
  }
  return (
    <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
      <Icon name="person" className="text-xl" />
    </div>
  )
}

function ActorManagement() {
  const toast = useToast()
  const readOnly = isAdminCatalogReadOnly()
  const canWrite = canWriteAdminCatalog(readCurrentUserRole())
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewingId, setViewingId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deletingId, setDeletingId] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
  }, [debouncedKeyword])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const ac = new AbortController()
    const body = buildActorsSearchBody({
      page,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
    })
    ;(async () => {
      try {
        const data = await searchActors(body, { signal: ac.signal })
        if (cancelled) return
        setRows(data?.data || [])
        setTotalPages(data?.totalPages ?? 0)
        setTotalElements(data?.totalElements ?? 0)
        setHasNext(Boolean(data?.hasNext))
        setHasPrevious(Boolean(data?.hasPrevious))
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách diễn viên')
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
  }, [page, debouncedKeyword, refreshTick, toast])

  const handleDelete = useCallback(async () => {
    const row = pendingDelete
    if (!row?.id) return
    try {
      setDeletingId(row.id)
      const data = await deleteActor(row.id)
      toast.success(data?.message || 'Đã xóa diễn viên')
      setPendingDelete(null)
      setRefreshTick((n) => n + 1)
    } catch (e) {
      toast.error(e?.message || 'Xóa diễn viên thất bại')
    } finally {
      setDeletingId('')
    }
  }, [pendingDelete, toast])

  const closeModals = () => {
    setCreateOpen(false)
    setEditingId(null)
    setViewingId(null)
  }

  const handleSubmitted = (action) => {
    closeModals()
    if (action === 'create') setPage(1)
    setRefreshTick((n) => n + 1)
  }

  return (
    <>
      <main className="flex-1 min-w-0 p-6 md:p-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
              Quản lý diễn viên
            </Text>
            <Text variant="small" className="text-slate-500 dark:text-slate-400 mt-1">
              {readOnly
                ? 'Xem danh mục diễn viên (chỉ xem)'
                : 'Tạo và quản lý danh mục diễn viên'}
            </Text>
          </div>
          {canWrite ? (
            <Button
              type="button"
              variant="primary"
              className="px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-primary/30"
              onClick={() => setCreateOpen(true)}
            >
              <Icon name="add" />
              Thêm diễn viên
            </Button>
          ) : null}
        </header>

        <section className="surface-panel p-6 mb-8">
          <Input
            name="actorSearch"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên diễn viên..."
            icon="search"
          />
        </section>

        <div className="surface-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="surface-inset border-b border-slate-200 dark:border-primary/20">
                  <th className="px-6 py-4 font-semibold text-sm">Diễn viên</th>
                  <th className="px-6 py-4 font-semibold text-sm">Năm sinh</th>
                  <th className="px-6 py-4 font-semibold text-sm">Quê quán</th>
                  <th className="px-6 py-4 font-semibold text-sm">Cập nhật</th>
                  {!readOnly ? (
                    <th className="px-6 py-4 font-semibold text-sm text-center">Hành động</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
                {loading ? (
                  <tr>
                    <td colSpan={readOnly ? 4 : 5} className="px-6 py-8 text-center text-slate-500">
                      Đang tải...
                    </td>
                  </tr>
                ) : null}
                {!loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={readOnly ? 4 : 5} className="px-6 py-8 text-center text-slate-500">
                      Không có diễn viên phù hợp.
                    </td>
                  </tr>
                ) : null}
                {!loading
                  ? rows.map((row) => (
                      <tr
                        key={row.id}
                        className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-primary/5 transition-colors"
                        onClick={() => setViewingId(row.id)}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <ActorAvatar actor={row} />
                            <span className="font-semibold">{row.name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-500">{row.birthYear || '—'}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{row.hometown || '—'}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{formatDateTime(row.timeUpdated)}</td>
                        {!readOnly ? (
                          <td className="px-6 py-4 text-center">
                            <div className="flex justify-center gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="p-2 text-amber-500 hover:bg-amber-500/10 rounded-lg"
                                title="Chỉnh sửa"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setEditingId(row.id)
                                }}
                              >
                                <Icon name="edit" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                                title="Xóa"
                                disabled={deletingId === row.id}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPendingDelete(row)
                                }}
                              >
                                <Icon name="delete" />
                              </Button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>

          <div className="surface-inset border-t border-slate-200 dark:border-primary/20 px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {!loading && rows.length > 0 && (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                {totalElements > 0
                  ? `Hiển thị ${rows.length} / ${totalElements} diễn viên`
                  : `Đang hiển thị ${rows.length} diễn viên`}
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

      {canWrite ? (
        <>
          <ActorModal
            isOpen={createOpen}
            mode="create"
            onCancel={closeModals}
            onSubmitted={() => handleSubmitted('create')}
          />
          <ActorModal
            isOpen={Boolean(editingId)}
            mode="edit"
            actorId={editingId}
            onCancel={closeModals}
            onSubmitted={handleSubmitted}
          />
          <ConfirmModal
            isOpen={Boolean(pendingDelete)}
            title="Xóa diễn viên"
            message={`Xóa diễn viên "${pendingDelete?.name}"? Hành động này không thể hoàn tác.`}
            confirmLabel="Xóa"
            cancelLabel="Hủy"
            variant="danger"
            loading={Boolean(deletingId)}
            onConfirm={handleDelete}
            onCancel={() => setPendingDelete(null)}
          />
        </>
      ) : null}
      <ActorModal
        isOpen={Boolean(viewingId)}
        mode="view"
        actorId={viewingId}
        onCancel={closeModals}
      />
    </>
  )
}

export default ActorManagement
