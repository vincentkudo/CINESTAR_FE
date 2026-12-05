import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Button,
  ConfirmModal,
  CustomerRankBadge,
  CustomerRankModal,
  Icon,
  Input,
  Text,
  useToast,
} from '../../components'
import { deleteCustomerRank, listCustomerRanks } from '../../api/customerRank'
import {
  canWriteAdminCatalog,
  isAdminCatalogReadOnly,
} from '../../constants/managementAccess'
import {
  CUSTOMER_RANK_STATUS_BADGE_CLASS,
  CUSTOMER_RANK_STATUS_LABEL_VI,
} from '../../constants/customerRankOptions'
import { readCurrentUserRole } from '../../constants/userRoleLabels'
import { formatLifetimePaidAmount } from '../../utils/customerRankDisplay'

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('vi-VN')
}

function CustomerRankManagement() {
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

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const ac = new AbortController()
    ;(async () => {
      try {
        const data = await listCustomerRanks({ signal: ac.signal })
        if (cancelled) return
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được danh sách hạng khách hàng')
        setRows([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [refreshTick, toast])

  const filteredRows = useMemo(() => {
    const q = debouncedKeyword.toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      const haystack = [row.code, row.name, row.description, row.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [rows, debouncedKeyword])

  const handleDelete = useCallback(async () => {
    const row = pendingDelete
    if (!row?.id) return
    try {
      setDeletingId(row.id)
      const data = await deleteCustomerRank(row.id)
      toast.success(data?.message || 'Đã ngừng áp dụng hạng')
      setPendingDelete(null)
      setRefreshTick((n) => n + 1)
    } catch (e) {
      toast.error(e?.message || 'Xóa hạng thất bại')
    } finally {
      setDeletingId('')
    }
  }, [pendingDelete, toast])

  const closeModals = () => {
    setCreateOpen(false)
    setEditingId(null)
    setViewingId(null)
  }

  const handleSubmitted = () => {
    closeModals()
    setRefreshTick((n) => n + 1)
  }

  return (
    <>
      <main className="flex-1 min-w-0 p-6 md:p-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
              Quản lý hạng khách hàng
            </Text>
            <Text variant="small" className="text-slate-500 dark:text-slate-400 mt-1">
              {readOnly
                ? 'Xem hạng thành viên, ngưỡng chi tiêu và tỷ lệ tích điểm'
                : 'Cấu hình hạng thành viên, ngưỡng chi tiêu và tỷ lệ tích điểm'}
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
              Thêm hạng
            </Button>
          ) : null}
        </header>

        <section className="surface-panel p-6 mb-8">
          <Input
            name="rankSearch"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo mã, tên hạng..."
            icon="search"
          />
        </section>

        <div className="surface-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="surface-inset border-b border-slate-200 dark:border-primary/20">
                  <th className="px-6 py-4 font-semibold text-sm">Mã</th>
                  <th className="px-6 py-4 font-semibold text-sm">Tên hạng</th>
                  <th className="px-6 py-4 font-semibold text-sm">Cấp</th>
                  <th className="px-6 py-4 font-semibold text-sm">Ngưỡng chi tiêu</th>
                  <th className="px-6 py-4 font-semibold text-sm">Tích điểm</th>
                  <th className="px-6 py-4 font-semibold text-sm">Trạng thái</th>
                  {!readOnly ? (
                    <th className="px-6 py-4 font-semibold text-sm text-center">Hành động</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
                {loading ? (
                  <tr>
                    <td colSpan={readOnly ? 6 : 7} className="px-6 py-8 text-center text-slate-500">
                      Đang tải...
                    </td>
                  </tr>
                ) : null}
                {!loading && filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={readOnly ? 6 : 7} className="px-6 py-8 text-center text-slate-500">
                      Không có hạng phù hợp.
                    </td>
                  </tr>
                ) : null}
                {!loading
                  ? filteredRows.map((row) => {
                      const statusLabel = CUSTOMER_RANK_STATUS_LABEL_VI[row.status] || row.status || '—'
                      const statusClass =
                        CUSTOMER_RANK_STATUS_BADGE_CLASS[row.status] ||
                        'bg-slate-500/10 text-slate-500 border-slate-500/20'
                      const earnUnit = Number(row.earningAmountUnit || 0).toLocaleString('vi-VN')
                      const earnPoints = Number(row.earningPointsPerUnit || 0).toLocaleString('vi-VN')
                      return (
                        <tr
                          key={row.id}
                          className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-primary/5 transition-colors"
                          onClick={() => setViewingId(row.id)}
                        >
                          <td className="px-6 py-4 font-mono text-sm">{row.code || '—'}</td>
                          <td className="px-6 py-4">
                            <CustomerRankBadge rank={row} size="sm" />
                          </td>
                          <td className="px-6 py-4">{row.level ?? '—'}</td>
                          <td className="px-6 py-4 text-sm">
                            {formatLifetimePaidAmount(row.minLifetimeAmount)}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                            {earnUnit}đ = {earnPoints} điểm
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${statusClass}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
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
                                  title="Ngừng áp dụng"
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
                      )
                    })
                  : null}
              </tbody>
            </table>
          </div>

          <div className="surface-inset border-t border-slate-200 dark:border-primary/20 px-6 py-4">
            {!loading ? (
              <Text variant="small" className="text-sm text-slate-500 dark:text-slate-400">
                {filteredRows.length > 0
                  ? `Hiển thị ${filteredRows.length} / ${rows.length} hạng`
                  : `Đang hiển thị ${filteredRows.length} hạng`}
              </Text>
            ) : null}
          </div>
        </div>
      </main>

      {canWrite ? (
        <>
          <CustomerRankModal
            isOpen={createOpen}
            mode="create"
            onCancel={closeModals}
            onSubmitted={handleSubmitted}
          />
          <CustomerRankModal
            isOpen={Boolean(editingId)}
            mode="edit"
            rankId={editingId}
            onCancel={closeModals}
            onSubmitted={handleSubmitted}
          />
          <ConfirmModal
            isOpen={Boolean(pendingDelete)}
            title="Ngừng áp dụng hạng"
            message={`Ngừng áp dụng hạng "${pendingDelete?.name}"? Hạng sẽ chuyển sang trạng thái không hoạt động.`}
            confirmLabel="Xác nhận"
            cancelLabel="Hủy"
            variant="danger"
            loading={Boolean(deletingId)}
            onConfirm={handleDelete}
            onCancel={() => setPendingDelete(null)}
          />
        </>
      ) : null}
      <CustomerRankModal
        isOpen={Boolean(viewingId)}
        mode="view"
        rankId={viewingId}
        onCancel={closeModals}
      />
    </>
  )
}

export default CustomerRankManagement
