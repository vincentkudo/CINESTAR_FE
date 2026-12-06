import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  CustomSelect,
  Icon,
  Input,
  PagePagination,
  SearchableMultiSelect,
  Text,
  useToast,
} from '../../components'
import { useCursorFilmOptions } from '../../hooks/useCursorFilmOptions'
import { usePagedCinemaOptions } from '../../hooks/usePagedCinemaOptions'
import { usePagedDirectorOptions } from '../../hooks/usePagedDirectorOptions'
import {
  buildRevenueReportBody,
  downloadBlob,
  exportRevenueReportByType,
  searchBookingCinemaRevenue,
  searchPaymentCinemaRevenue,
  searchPaymentFilmRevenue,
  searchShowtimePerformanceReport,
} from '../../api/revenue'
import { formatCurrency } from '../booking/bookingData'
import { REVENUE_REPORT_TYPE_OPTIONS } from '../../constants/revenueReportOptions'
import { readCurrentUserRole } from '../../constants/userRoleLabels'
import {
  formatConversionRate,
  formatOccupancyPercent,
  formatShowtimeRange,
  getReportRowId,
  reportEntityLabel,
  reportSupportsExport,
  reportSupportsExportSelection,
} from '../../utils/revenueReportDisplay'

const PAGE_SIZE = 12

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function SummaryCard({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-primary/20 dark:bg-white/5">
      <p className="text-xs font-bold uppercase tracking-widest text-primary/70">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{value}</p>
      {sub ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</p> : null}
    </div>
  )
}

function resolveSearchFn(reportType) {
  if (reportType === 'payment') return searchPaymentCinemaRevenue
  if (reportType === 'booking') return searchBookingCinemaRevenue
  if (reportType === 'payment-film') return searchPaymentFilmRevenue
  return searchShowtimePerformanceReport
}

function resolveExportFn(reportType) {
  return (body, options) => exportRevenueReportByType(reportType, body, options)
}

function RevenueStatistics() {
  const toast = useToast()
  const role = readCurrentUserRole()
  const isAdmin = role === 'ADMIN'

  const [reportType, setReportType] = useState('payment')
  const [keyword, setKeyword] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [cinemaIds, setCinemaIds] = useState([])
  const [filmIds, setFilmIds] = useState([])
  const [directors, setDirectors] = useState([])
  const {
    options: cinemaOptions,
    loading: cinemaOptionsLoading,
    loadingMore: cinemaOptionsLoadingMore,
    hasMore: cinemaOptionsHasMore,
    onSearchChange: onCinemaSearchChange,
    onLoadMore: onCinemaLoadMore,
    mergeOption: mergeCinemaOption,
  } = usePagedCinemaOptions({ enabled: true })

  const {
    options: filmOptions,
    loading: filmOptionsLoading,
    loadingMore: filmOptionsLoadingMore,
    hasMore: filmOptionsHasMore,
    onSearchChange: onFilmSearchChange,
    onLoadMore: onFilmLoadMore,
    mergeOption: mergeFilmOption,
  } = useCursorFilmOptions({
    statusIn: ['NOW_SHOWING', 'COMING_SOON', 'ENDED'],
  })

  const isPaymentFilm = reportType === 'payment-film'
  const {
    options: directorOptions,
    loading: directorOptionsLoading,
    loadingMore: directorOptionsLoadingMore,
    hasMore: directorOptionsHasMore,
    onSearchChange: onDirectorSearchChange,
    onLoadMore: onDirectorLoadMore,
  } = usePagedDirectorOptions({ enabled: isPaymentFilm })
  const [report, setReport] = useState(null)
  const [rows, setRows] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  const isPaymentCinema = reportType === 'payment'
  const isBooking = reportType === 'booking'
  const isShowtime = reportType === 'showtime'
  const canExport = reportSupportsExport()
  const canSelectRows = reportSupportsExportSelection(reportType)
  const totalSummary = report?.total
  const pageSummary = report?.page
  const entityLabel = reportEntityLabel(reportType)

  const keywordPlaceholder = useMemo(() => {
    if (isPaymentFilm) return 'Tên phim, đạo diễn...'
    if (isShowtime) return 'Tên rạp, phim, phòng, mã suất...'
    return 'Tên rạp, mã rạp...'
  }, [isPaymentFilm, isShowtime])

  const colSpan = useMemo(() => {
    if (isPaymentCinema) return 10
    if (isBooking) return 8
    if (isPaymentFilm) return 8
    return 9
  }, [isPaymentCinema, isBooking, isPaymentFilm])

  useEffect(() => {
    for (const id of cinemaIds) {
      const option = cinemaOptions.find((opt) => String(opt.value) === String(id))
      if (!option) continue
      mergeCinemaOption(id, option.label, option.tagLabel || option.label)
    }
  }, [cinemaIds, mergeCinemaOption])

  useEffect(() => {
    for (const id of filmIds) {
      const option = filmOptions.find((opt) => String(opt.value) === String(id))
      if (!option) continue
      mergeFilmOption(id, option.label, option.tagLabel || option.label)
    }
  }, [filmIds, mergeFilmOption])

  useEffect(() => {
    document.title = 'Thống kê & báo cáo - CinemaStar'
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 400)
    return () => clearTimeout(t)
  }, [keyword])

  useEffect(() => {
    setPage(1)
    setSelectedIds([])
  }, [debouncedKeyword, reportType, dateFrom, dateTo, cinemaIds, filmIds, directors])

  useEffect(() => {
    if (reportType !== 'payment-film') {
      setDirectors([])
    }
  }, [reportType])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    setLoading(true)

    const body = buildRevenueReportBody({
      page,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
      dateFrom,
      dateTo,
      cinemaIds,
      filmIds,
      directors: isPaymentFilm ? directors : undefined,
    })

    ;(async () => {
      try {
        const data = await resolveSearchFn(reportType)(body, { signal: ac.signal })
        if (cancelled) return
        setReport(data)
        setRows(data?.items || [])
      } catch (e) {
        if (cancelled || e?.name === 'AbortError') return
        toast.error(e?.message || 'Không tải được báo cáo')
        setReport(null)
        setRows([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [
    page,
    debouncedKeyword,
    reportType,
    dateFrom,
    dateTo,
    cinemaIds,
    filmIds,
    directors,
    isPaymentFilm,
    refreshTick,
    toast,
  ])

  const toggleSelect = (row) => {
    const id = getReportRowId(reportType, row)
    if (!id) return
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleSelectAll = () => {
    const ids = rows.map((row) => getReportRowId(reportType, row)).filter(Boolean)
    if (ids.length && ids.every((id) => selectedIds.includes(id))) {
      setSelectedIds([])
    } else {
      setSelectedIds(ids)
    }
  }

  const handleExport = async (onlySelected) => {
    const body = buildRevenueReportBody({
      page: 1,
      size: PAGE_SIZE,
      keyword: debouncedKeyword,
      dateFrom,
      dateTo,
      cinemaIds,
      filmIds,
      directors: isPaymentFilm ? directors : undefined,
      selectedIds: onlySelected && selectedIds.length ? selectedIds : undefined,
    })
    try {
      setExporting(true)
      const { blob, filename } = await resolveExportFn(reportType)(body)
      downloadBlob({ blob, filename })
      toast.success('Đã tải file báo cáo')
    } catch (e) {
      toast.error(e?.message || 'Xuất báo cáo thất bại')
    } finally {
      setExporting(false)
    }
  }

  const renderSummaryCards = () => {
    if (!totalSummary) return null

    if (isPaymentCinema) {
      return (
        <>
          <SummaryCard label="Tổng giao dịch" value={totalSummary.totalTransactions ?? 0} />
          <SummaryCard
            label="Đã thanh toán"
            value={totalSummary.paidCount ?? 0}
            sub={formatCurrency(Number(totalSummary.paidAmount || 0))}
          />
          <SummaryCard
            label="Giảm điểm thưởng"
            value={formatCurrency(Number(totalSummary.loyaltyPointsDiscountAmount || 0))}
          />
          <SummaryCard
            label="Thực thu (net)"
            value={formatCurrency(Number(totalSummary.netAmount || 0))}
            sub={`Hoàn: ${formatCurrency(Number(totalSummary.refundedAmount || 0))}`}
          />
        </>
      )
    }

    if (isBooking) {
      return (
        <>
          <SummaryCard label="Tổng đơn" value={totalSummary.totalBookings ?? 0} />
          <SummaryCard label="Đã xác nhận" value={totalSummary.confirmedCount ?? 0} />
          <SummaryCard label="Hết hạn" value={totalSummary.expiredCount ?? 0} />
          <SummaryCard
            label="Tỷ lệ chuyển đổi"
            value={formatConversionRate(totalSummary.conversionRate)}
            sub={`Trang: ${formatConversionRate(pageSummary?.conversionRate)} · ${rows.length} rạp`}
          />
        </>
      )
    }

    if (isPaymentFilm) {
      return (
        <>
          <SummaryCard label="Tổng giao dịch" value={totalSummary.totalTransactions ?? 0} />
          <SummaryCard
            label="Đã thanh toán"
            value={totalSummary.paidCount ?? 0}
            sub={formatCurrency(Number(totalSummary.paidAmount || 0))}
          />
          <SummaryCard label="Đã hoàn" value={totalSummary.refundedCount ?? 0} />
          <SummaryCard
            label="Tiền thu"
            value={formatCurrency(Number(totalSummary.paidAmount || 0))}
            sub={`${rows.length} phim trên trang`}
          />
        </>
      )
    }

    return (
      <>
        <SummaryCard label="Tổng suất chiếu" value={totalSummary.totalShowtimes ?? 0} />
        <SummaryCard label="Tổng booking" value={totalSummary.totalBookings ?? 0} />
        <SummaryCard label="Ghế đã bán" value={totalSummary.totalSeatsBooked ?? 0} />
        <SummaryCard
          label="Tỷ lệ lấp ghế"
          value={formatOccupancyPercent(totalSummary.occupancyRate)}
          sub={`Sức chứa: ${(totalSummary.totalSeatCapacity ?? 0).toLocaleString('vi-VN')}`}
        />
      </>
    )
  }

  const renderTableHead = () => {
    if (isPaymentCinema) {
      return (
        <>
          <th className="px-4 py-3 text-sm font-semibold">Giao dịch</th>
          <th className="px-4 py-3 text-sm font-semibold">Đã thanh toán</th>
          <th className="px-4 py-3 text-sm font-semibold">Tiền hoàn</th>
          <th className="px-4 py-3 text-sm font-semibold">Tiền vé</th>
          <th className="px-4 py-3 text-sm font-semibold">Tiền SP</th>
          <th className="px-4 py-3 text-sm font-semibold">Giảm KM</th>
          <th className="px-4 py-3 text-sm font-semibold">Giảm điểm</th>
          <th className="px-4 py-3 text-sm font-semibold">Thực thu</th>
        </>
      )
    }
    if (isBooking) {
      return (
        <>
          <th className="px-4 py-3 text-sm font-semibold">Tổng đơn</th>
          <th className="px-4 py-3 text-sm font-semibold">Chờ</th>
          <th className="px-4 py-3 text-sm font-semibold">Giữ chỗ</th>
          <th className="px-4 py-3 text-sm font-semibold">Xác nhận</th>
          <th className="px-4 py-3 text-sm font-semibold">Hết hạn</th>
          <th className="px-4 py-3 text-sm font-semibold">Tỷ lệ CV</th>
        </>
      )
    }
    if (isPaymentFilm) {
      return (
        <>
          <th className="px-4 py-3 text-sm font-semibold">Đạo diễn</th>
          <th className="px-4 py-3 text-sm font-semibold">Số rạp</th>
          <th className="px-4 py-3 text-sm font-semibold">Giao dịch</th>
          <th className="px-4 py-3 text-sm font-semibold">Đã thanh toán</th>
          <th className="px-4 py-3 text-sm font-semibold">Đã hoàn</th>
          <th className="px-4 py-3 text-sm font-semibold">Tiền thu</th>
        </>
      )
    }
    return (
      <>
        <th className="px-4 py-3 text-sm font-semibold">Rạp</th>
        <th className="px-4 py-3 text-sm font-semibold">Phim</th>
        <th className="px-4 py-3 text-sm font-semibold">Phòng chiếu</th>
        <th className="px-4 py-3 text-sm font-semibold">Booking</th>
        <th className="px-4 py-3 text-sm font-semibold">Ghế bán</th>
        <th className="px-4 py-3 text-sm font-semibold">Sức chứa</th>
        <th className="px-4 py-3 text-sm font-semibold">Lấp ghế</th>
      </>
    )
  }

  const renderPrimaryCell = (row) => {
    if (isPaymentFilm) return row.filmName || '—'
    if (isShowtime) return formatShowtimeRange(row.startDateTime, row.endDateTime)
    return row.cinemaName || '—'
  }

  const renderRowCells = (row) => {
    if (isPaymentCinema) {
      return (
        <>
          <td className="px-4 py-3">{row.totalTransactions ?? 0}</td>
          <td className="px-4 py-3">{row.paidCount ?? 0}</td>
          <td className="px-4 py-3">{row.refundedCount ?? 0}</td>
          <td className="px-4 py-3 text-sm">{formatCurrency(Number(row.ticketSubtotalAmount || 0))}</td>
          <td className="px-4 py-3 text-sm">{formatCurrency(Number(row.productSubtotalAmount || 0))}</td>
          <td className="px-4 py-3 text-sm text-emerald-600">
            {formatCurrency(Number(row.promotionDiscountAmount || 0))}
          </td>
          <td className="px-4 py-3 text-sm text-violet-600">
            {formatCurrency(Number(row.loyaltyPointsDiscountAmount || 0))}
          </td>
          <td className="px-4 py-3 font-bold text-primary">
            {formatCurrency(Number(row.netAmount || 0))}
          </td>
        </>
      )
    }
    if (isBooking) {
      return (
        <>
          <td className="px-4 py-3">{row.totalBookings ?? 0}</td>
          <td className="px-4 py-3">{row.pendingCount ?? 0}</td>
          <td className="px-4 py-3">{row.reservedCount ?? 0}</td>
          <td className="px-4 py-3">{row.confirmedCount ?? 0}</td>
          <td className="px-4 py-3">{row.expiredCount ?? 0}</td>
          <td className="px-4 py-3 font-semibold text-primary">
            {formatConversionRate(row.conversionRate)}
          </td>
        </>
      )
    }
    if (isPaymentFilm) {
      return (
        <>
          <td className="px-4 py-3">{row.director || '—'}</td>
          <td className="px-4 py-3">{row.cinemaCount ?? 0}</td>
          <td className="px-4 py-3">{row.totalTransactions ?? 0}</td>
          <td className="px-4 py-3">{row.paidCount ?? 0}</td>
          <td className="px-4 py-3">{row.refundedCount ?? 0}</td>
          <td className="px-4 py-3 font-bold text-primary">
            {formatCurrency(Number(row.paidAmount || 0))}
          </td>
        </>
      )
    }
    return (
      <>
        <td className="px-4 py-3">{row.cinemaName || '—'}</td>
        <td className="px-4 py-3">{row.filmName || '—'}</td>
        <td className="px-4 py-3">{row.hallName || '—'}</td>
        <td className="px-4 py-3">{row.totalBookings ?? 0}</td>
        <td className="px-4 py-3">{row.totalSeatsBooked ?? 0}</td>
        <td className="px-4 py-3">{row.totalSeatCapacity ?? 0}</td>
        <td className="px-4 py-3 font-semibold text-primary tabular-nums">
          {formatOccupancyPercent(row.occupancyRate)}
        </td>
      </>
    )
  }

  const primaryColumnLabel = isPaymentFilm ? 'Phim' : isShowtime ? 'Thời gian chiếu' : 'Rạp'

  return (
    <main className="min-w-0 flex-1 p-6 md:p-8">
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <Text variant="h1" className="text-3xl font-bold dark:text-slate-100">
            Thống kê & báo cáo
          </Text>
          <Text variant="small" className="mt-1 text-slate-500 dark:text-slate-400">
            {isAdmin
              ? `Báo cáo ${entityLabel} — toàn hệ thống (ADMIN).`
              : `Báo cáo ${entityLabel} trong phạm vi được phân quyền.`}
          </Text>
        </div>
        {canExport ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={exporting || loading}
              onClick={() => handleExport(false)}
            >
              <Icon name="download" className="mr-1" />
              {exporting ? 'Đang xuất...' : 'Xuất Excel (theo lọc)'}
            </Button>
            {canSelectRows ? (
              <Button
                type="button"
                variant="secondary"
                disabled={exporting || loading || selectedIds.length === 0}
                onClick={() => handleExport(true)}
              >
                <Icon name="download" className="mr-1" />
                {exporting ? 'Đang xuất...' : `Xuất đã chọn (${selectedIds.length})`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </header>

      <section className="surface-panel p-6 mb-8">
        <div className="space-y-4">
          <Input
            name="revenueKeyword"
            label="Tìm kiếm"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={keywordPlaceholder}
            icon="search"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <CustomSelect
              label="Loại báo cáo"
              name="reportType"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              options={REVENUE_REPORT_TYPE_OPTIONS}
            />
            <div className="space-y-2">
              <label className="ml-1 text-sm font-medium text-slate-700 dark:text-slate-300">Từ ngày</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="surface-input w-full rounded-lg border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 dark:text-white"
              />
            </div>
            <div className="space-y-2">
              <label className="ml-1 text-sm font-medium text-slate-700 dark:text-slate-300">Đến ngày</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="surface-input w-full rounded-lg border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 dark:text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SearchableMultiSelect
              label="Rạp"
              selectedItemName="rạp"
              name="cinemaIds"
              values={cinemaIds}
              onChange={(e) => setCinemaIds(Array.isArray(e.target.value) ? e.target.value : [])}
              options={cinemaOptions}
              placeholder="Tất cả rạp trong phạm vi"
              searchPlaceholder="Tìm rạp..."
              icon="location_on"
              serverSearch
              onSearchChange={onCinemaSearchChange}
              onLoadMore={onCinemaLoadMore}
              hasMore={cinemaOptionsHasMore}
              loading={cinemaOptionsLoading}
              loadingMore={cinemaOptionsLoadingMore}
            />
            <SearchableMultiSelect
              label="Phim"
              selectedItemName="phim"
              name="filmIds"
              values={filmIds}
              onChange={(e) => setFilmIds(Array.isArray(e.target.value) ? e.target.value : [])}
              options={filmOptions}
              placeholder="Tất cả phim"
              searchPlaceholder="Tìm phim..."
              icon="movie"
              serverSearch
              onSearchChange={onFilmSearchChange}
              onLoadMore={onFilmLoadMore}
              hasMore={filmOptionsHasMore}
              loading={filmOptionsLoading}
              loadingMore={filmOptionsLoadingMore}
            />
          </div>
          {isPaymentFilm ? (
            <SearchableMultiSelect
              label="Đạo diễn"
              selectedItemName="đạo diễn"
              name="directors"
              values={directors}
              onChange={(e) => setDirectors(Array.isArray(e.target.value) ? e.target.value : [])}
              options={directorOptions}
              placeholder="Tất cả đạo diễn"
              searchPlaceholder="Tìm đạo diễn..."
              icon="person"
              serverSearch
              onSearchChange={onDirectorSearchChange}
              onLoadMore={onDirectorLoadMore}
              hasMore={directorOptionsHasMore}
              loading={directorOptionsLoading}
              loadingMore={directorOptionsLoadingMore}
            />
          ) : null}
          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setKeyword('')
                setDateFrom('')
                setDateTo('')
                setCinemaIds([])
                setFilmIds([])
                setDirectors([])
                setPage(1)
                setSelectedIds([])
                setRefreshTick((n) => n + 1)
              }}
            >
              <Icon name="filter_alt_off" />
              Xóa bộ lọc
            </Button>
          </div>
        </div>
        {report?.from || report?.to ? (
          <p className="mt-4 text-xs text-slate-500">
            Kỳ báo cáo: {formatDateTime(report.from)} — {formatDateTime(report.to)}
            {report.generatedAt ? ` · Tạo lúc ${formatDateTime(report.generatedAt)}` : ''}
          </p>
        ) : null}
      </section>

      {totalSummary ? (
        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{renderSummaryCards()}</section>
      ) : null}

      <div className="surface-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-primary/20 dark:bg-background-dark/30">
                {canSelectRows ? (
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={
                        rows.length > 0 &&
                        rows.every((row) => selectedIds.includes(getReportRowId(reportType, row)))
                      }
                      onChange={toggleSelectAll}
                      aria-label="Chọn tất cả"
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3 text-sm font-semibold">{primaryColumnLabel}</th>
                {renderTableHead()}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
              {loading ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải báo cáo...
                  </td>
                </tr>
              ) : null}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    Không có dữ liệu phù hợp.
                  </td>
                </tr>
              ) : null}
              {!loading
                ? rows.map((row) => {
                    const id = getReportRowId(reportType, row)
                    const checked = selectedIds.includes(id)
                    return (
                      <tr
                        key={id || JSON.stringify(row)}
                        className={checked ? 'bg-primary/5' : 'hover:bg-slate-50 dark:hover:bg-primary/5'}
                      >
                        {canSelectRows ? (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelect(row)}
                              aria-label={`Chọn ${renderPrimaryCell(row)}`}
                            />
                          </td>
                        ) : null}
                        <td className="px-4 py-3 font-semibold">{renderPrimaryCell(row)}</td>
                        {renderRowCells(row)}
                      </tr>
                    )
                  })
                : null}
            </tbody>
          </table>
        </div>

        <div className="surface-inset flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-primary/20">
          {!loading && report ? (
            <Text variant="small" className="text-sm text-slate-500">
              {report.totalElements > 0
                ? `Hiển thị ${rows.length} / ${report.totalElements} ${entityLabel}`
                : `Đang hiển thị ${rows.length} ${entityLabel}`}
            </Text>
          ) : null}
          {report ? (
            <PagePagination
              page={report.currentPage || page}
              totalPages={report.totalPages}
              hasNext={report.hasNext}
              hasPrevious={report.hasPrevious}
              loading={loading}
              onPageChange={setPage}
              className="self-end sm:self-auto"
            />
          ) : null}
        </div>
      </div>
    </main>
  )
}

export default RevenueStatistics
