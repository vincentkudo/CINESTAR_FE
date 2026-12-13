import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { listFilmImportDrafts, reviewFilmImportDraft, runFilmImport } from '../../api/film'
import { Button, ConfirmModal, CustomSelect, Icon, Input, MovieUpsertForm, PagePagination, useToast } from '../../components'
import { AGE_RATING_META } from '../../constants/ageRatingMeta'

const fields = [
  ['Đạo diễn', 'director'], ['Diễn viên', 'actors'], ['Thể loại', 'genres'],
  ['Thời lượng', 'duration'], ['Khởi chiếu', 'releaseDate'], ['Độ tuổi', 'ageRating'],
  ['Quốc gia', 'country'], ['Ngôn ngữ', 'language'],
]
const headingCell = 'whitespace-nowrap px-4 py-3 text-sm font-semibold'
const dataCell = 'px-4 py-2.5 text-sm text-slate-500 dark:text-slate-400'

function MovieDraftPreview({ film, sourceLabel, onClose, onReview, onDismiss, reviewing, error }) {
  const dialog = useRef(null)
  const [showTrailer, setShowTrailer] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby="import-preview-title" onCancel={event => {
      event.preventDefault()
      onClose()
    }} className="surface-panel m-auto max-h-[85dvh] w-11/12 max-w-4xl overflow-y-auto overscroll-contain text-inherit backdrop:bg-black/65">
      <header className="surface-inset flex items-center justify-between gap-4 border-b border-slate-200 p-5 dark:border-primary/20">
        <h2 id="import-preview-title" className="text-xl font-bold">{film.title}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Đóng chi tiết phim">
          <Icon name="close" aria-hidden="true" />
        </Button>
      </header>
      {error && <p role="alert" className="px-5 pt-4 text-red-700 dark:text-red-300">{error}</p>}
      <div className="grid gap-5 p-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
      {film.posterUrl && (
        <img className="aspect-[2/3] w-36 rounded-lg object-cover" src={film.posterUrl} width="144" height="216"
          alt={`Poster ${film.title}`} loading="lazy" referrerPolicy="no-referrer" />
      )}
      <div className={film.posterUrl ? '' : 'sm:col-span-2'}>
        {film.possibleDuplicate && (
          <p className="my-1 text-sm font-medium text-amber-800 dark:text-amber-300">
            Cần kiểm tra trùng · Có phim cùng tên
          </p>
        )}
        <a className="text-sm underline" href={film.sourceUrl} target="_blank" rel="noreferrer">
          Xem nguồn {sourceLabel}
        </a>
        <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {fields.filter(([, key]) => film[key]).map(([label, key]) => (
            <div key={key}>
              <dt className="text-sm opacity-75">{label}</dt>
              <dd>{film[key]}</dd>
            </div>
          ))}
        </dl>
        {film.description && <p className="mt-4 text-justify">{film.description}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="cinema-secondary-action" disabled={reviewing}
            onClick={() => onReview(film)}>Duyệt và tạo phim</button>
          <button type="button" className="cinema-secondary-action" disabled={reviewing}
            onClick={() => onDismiss(film)}>Bỏ qua</button>
        </div>
        {film.trailerUrl && (
          <div className="mt-4">
            <button type="button" className="cinema-secondary-action" aria-expanded={showTrailer}
              onClick={() => setShowTrailer(visible => !visible)}>
              {showTrailer ? 'Ẩn trailer' : 'Xem trailer'}
            </button>
            {showTrailer && (
              <iframe className="mt-3 aspect-video w-full max-w-2xl rounded-lg" src={film.trailerUrl}
                title={`Trailer ${film.title}`} allowFullScreen />
            )}
          </div>
        )}
      </div>
      </div>
    </dialog>
  )
}

export default function MovieImportDrafts() {
  const toast = useToast()
  const [page, setPage] = useState(0)
  const [titleSearch, setTitleSearch] = useState('')
  const [keyword, setKeyword] = useState('')
  const [source, setSource] = useState('')
  const [result, setResult] = useState(null)
  const [loadedPage, setLoadedPage] = useState(null)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [draft, setDraft] = useState(null)
  const [preview, setPreview] = useState(null)
  const [pendingDismiss, setPendingDismiss] = useState(null)
  const listHeader = useRef(null)
  const [dismissing, setDismissing] = useState(false)
  const [preparingId, setPreparingId] = useState(null)
  const [requestingImport, setRequestingImport] = useState(false)
  const [manualRun, setManualRun] = useState(null)
  const cancelReview = useCallback(() => setDraft(null), [])
  const initialFilm = useMemo(() => {
    if (!draft) return undefined
    const date = draft.releaseDate?.match(/(\d{2})[/-](\d{2})[/-](\d{4})/)
    const rating = draft.ageRating?.match(/^(T\d+|P)\b/i)?.[1].toUpperCase()
    const ageRating = Object.keys(AGE_RATING_META).find(key => AGE_RATING_META[key].short === rating)
    return {
      ...draft,
      actors: draft.preparedCatalog?.actors ?? [],
      types: draft.preparedCatalog?.types ?? [],
      releaseDate: date ? `${date[3]}-${date[2]}-${date[1]}` : '',
      duration: Number.parseInt(draft.duration, 10) || '',
      ageRating: rating === 'P' ? 'RATING_1' : (ageRating || ''),
      poster: draft.posterUrl,
      trailer: draft.trailerUrl,
      status: 'COMING_SOON',
    }
  }, [draft])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (keyword === titleSearch.trim()) return
      setError('')
      setLoadedPage(null)
      setPage(0)
      setKeyword(titleSearch.trim())
    }, 250)
    return () => window.clearTimeout(timer)
  }, [keyword, titleSearch])

  useEffect(() => {
    const controller = new AbortController()
    listFilmImportDrafts({ page, keyword, source, signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        setListError('')
        if (typeof data.totalPages === 'number' && page >= Math.max(1, data.totalPages)) {
          setPage(Math.max(0, data.totalPages - 1))
          return
        }
        setResult(data)
        setLoadedPage(page)
        setManualRun(data.manualRun)
      })
      .catch(cause => {
        if (controller.signal.aborted) return
        setListError(/invalid uuid format/i.test(cause?.message || '')
          ? 'Máy chủ hiện chưa hỗ trợ danh sách phim chờ duyệt.'
          : 'Không tải được danh sách phim chờ duyệt.')
      })
    return () => controller.abort()
  }, [page, refresh, keyword, source])

  useEffect(() => {
    if (!manualRun?.running || error) return undefined
    const timer = window.setInterval(() => setRefresh(value => value + 1), 4000)
    return () => window.clearInterval(timer)
  }, [manualRun?.running, error])

  async function importNow() {
    setError('')
    setRequestingImport(true)
    try {
      setManualRun(await runFilmImport())
      setPage(0)
      setRefresh(value => value + 1)
    } catch (cause) {
      setError(cause?.message || 'Không chạy được job lấy phim.')
    } finally {
      setRequestingImport(false)
    }
  }

  function goToPage(next) {
    setError('')
    setPage(next)
    listHeader.current?.scrollIntoView({ block: 'start' })
  }

  function finishReview() {
    setDraft(null)
    setPreview(null)
    setError('')
    setRefresh(value => value + 1)
  }

  function requestDismiss(film) {
    setPreview(null)
    setPendingDismiss(film)
  }

  async function confirmDismiss() {
    if (!pendingDismiss || dismissing) return
    setDismissing(true)
    try {
      await reviewFilmImportDraft(pendingDismiss.id, 'dismiss')
      setPendingDismiss(null)
      finishReview()
      toast.success('Đã bỏ qua phim chờ duyệt.')
    } catch (cause) {
      toast.error(cause?.message || 'Không bỏ qua được bản nháp.')
    } finally {
      setDismissing(false)
    }
  }

  async function prepareReview(film) {
    if (preparingId || dismissing) return
    setPreparingId(film.id)
    setError('')
    try {
      const preparedCatalog = await reviewFilmImportDraft(film.id, 'prepare')
      setPreview(null)
      setDraft({ ...film, preparedCatalog })
    } catch (cause) {
      const code = String(cause?.code ?? cause?.raw?.code ?? cause?.status ?? '')
      if (code === '4440') {
        setPreview(null)
        setDraft({ ...film, prepareWarning: cause.message })
      } else {
        setError(cause?.message || 'Không chuẩn bị được danh mục phim.')
      }
    } finally {
      setPreparingId(null)
    }
  }

  if (draft) {
    return (
      <div>
        <aside className="mx-6 mt-6 space-y-1 p-4 surface-panel">
          {draft.possibleDuplicate && <p>Có phim cùng tên. Hãy kiểm tra trước khi tạo.</p>}
          <p><strong>Phân loại nguồn</strong> · {draft.ageRating}</p>
          {draft.prepareWarning && <p role="alert">{draft.prepareWarning}</p>}
        </aside>
        <MovieUpsertForm initialFilm={initialFilm} importedCatalog={draft.prepareWarning ? draft : undefined}
          onCancel={cancelReview} onSubmitted={finishReview}
          onCreate={payload => {
            if (!payload.ageRating) throw new Error('Hãy chọn phân loại độ tuổi trước khi duyệt.')
            if (draft.prepareWarning && !payload.actorIds.length) throw new Error(draft.prepareWarning)
            return reviewFilmImportDraft(draft.id, 'approve', payload)
          }} />
      </div>
    )
  }

  const loading = loadedPage !== page && !listError
  const totalPages = result?.totalPages ?? (page + 1 + Number(Boolean(result?.hasNext)))
  const items = loadedPage === page ? result?.items ?? [] : []
  const sourceOptions = result?.sources ?? []
  const sources = [{ value: '', label: 'Tất cả nguồn' }, ...sourceOptions]
  const sourceLabels = new Map(sourceOptions.map(option => [option.value, option.label]))
  const manualResults = manualRun && !manualRun.running
    ? sourceOptions.filter(option => manualRun[option.value.toLowerCase()])
    : []
  const pagination = (
    <PagePagination page={page + 1} totalPages={totalPages} hasPrevious={page > 0}
      hasNext={Boolean(result?.hasNext)} loading={loading} onPageChange={value => goToPage(value - 1)} />
  )

  return (
    <main className="min-w-0 flex-1 p-6 md:p-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Phim chờ duyệt</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Duyệt phim từ Cinestar và CGV trước khi thêm vào danh mục</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link className="cinema-secondary-action" to="/management/movies">Quản lý phim</Link>
          <Button type="button" className="flex items-center gap-2 rounded-xl px-6 py-3 font-bold"
            disabled={requestingImport || manualRun?.running} onClick={importNow}>
            <Icon name="download" aria-hidden="true" />
            {requestingImport || manualRun?.running ? 'Đang lấy phim…' : 'Lấy phim ngay'}
          </Button>
        </div>
      </header>
      <section aria-label="Bộ lọc phim chờ duyệt" className="surface-panel mb-6 grid gap-4 p-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <Input name="importTitle" type="search" autoComplete="off" aria-label="Tìm kiếm tên phim" value={titleSearch}
            onChange={event => setTitleSearch(event.target.value)} placeholder="Tìm kiếm tên phim…" icon="search" />
        </div>
        <CustomSelect name="importSource" aria-label="Nguồn phim" value={source} options={sources}
          onChange={event => {
            if (event.target.value === source) return
            setError('')
            setLoadedPage(null)
            setPage(0)
            setSource(event.target.value)
          }} placeholder="Tất cả nguồn" />
      </section>
      {manualResults.length > 0 && (
        <p role="status" className="mb-4 text-sm text-slate-600 dark:text-slate-300">
          {manualResults.map(option => {
            const report = manualRun[option.value.toLowerCase()]
            return `${option.label} thêm ${report.draftsAdded} bản nháp, ${report.failures} lỗi đọc.`
          }).join(' ')}
        </p>
      )}
      {error && !preview && <p role="alert" className="mb-4 text-red-700 dark:text-red-300">{error}</p>}
      <div ref={listHeader} className="surface-panel overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng phim chờ duyệt">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="surface-inset border-b border-slate-200 dark:border-primary/20">
                <th scope="col" className={headingCell}>Poster</th>
                <th scope="col" className={headingCell}>Tên phim</th>
                <th scope="col" className={headingCell}>Đạo diễn</th>
                <th scope="col" className={headingCell}>Thời lượng</th>
                <th scope="col" className={headingCell}>Phát hành</th>
                <th scope="col" className={headingCell}>Quốc gia</th>
                <th scope="col" className={headingCell}>Nguồn</th>
                <th scope="col" className={`${headingCell} text-center`}>Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-primary/10">
              {items.map(film => (
                <tr key={film.id} className="hover:bg-slate-50/50 dark:hover:bg-primary/5">
                  <td className={dataCell}>
                    <img src={film.posterUrl || '/assets/movie-sample.jpg'} alt="" loading="lazy" width="28" height="40"
                      referrerPolicy="no-referrer" className="h-10 w-7 max-w-none rounded object-cover" />
                  </td>
                  <th scope="row" className="min-w-48 px-4 py-2.5 text-sm">
                    <button type="button" className="text-left font-semibold hover:underline"
                      onClick={() => setPreview(film)}>{film.title}</button>
                    {film.possibleDuplicate && (
                      <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300">Cần kiểm tra trùng</p>
                    )}
                  </th>
                  <td className={dataCell}>{film.director || '—'}</td>
                  <td className={`${dataCell} whitespace-nowrap`}>{film.duration || '—'}</td>
                  <td className={`${dataCell} whitespace-nowrap tabular-nums`}>
                    {film.releaseDate?.match(/\d{2}[/-]\d{2}[/-]\d{4}/)?.[0] ?? (film.releaseDate || '—')}
                  </td>
                  <td className={dataCell}>{film.country || '—'}</td>
                  <td className={dataCell}>
                    <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold">
                      {sourceLabels.get(film.source) ?? film.source}
                    </span>
                  </td>
                  <td className={dataCell}>
                    <div className="flex justify-center gap-2">
                      <button type="button" className="management-icon-button" title="Duyệt phim"
                        aria-label={`Duyệt phim ${film.title}`} disabled={Boolean(preparingId)}
                        onClick={() => prepareReview(film)}>
                        <Icon name={preparingId === film.id ? 'hourglass_top' : 'fact_check'} aria-hidden="true" />
                      </button>
                      <button type="button" className="management-icon-button management-delete-button" title="Bỏ qua"
                        aria-label={`Bỏ qua phim ${film.title}`} disabled={Boolean(preparingId)}
                        onClick={() => requestDismiss(film)}>
                        <Icon name="delete" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!items.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center">
                    {listError ? (
                      <div className="flex flex-col items-center gap-3">
                        <p role="alert">{listError}</p>
                        <Button type="button" variant="ghost" size="sm" onClick={() => {
                          setListError('')
                          setRefresh(value => value + 1)
                        }}>Thử lại</Button>
                      </div>
                    ) : loading ? <span role="status">Đang tải phim…</span>
                      : (keyword || source ? 'Không tìm thấy phim phù hợp.' : 'Chưa có phim chờ duyệt.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="surface-inset flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 dark:border-primary/20">
          <p className="text-sm text-slate-600 dark:text-slate-300" aria-live="polite">
            {!loading && result && `Đang hiển thị ${items.length} / ${result.totalElements ?? items.length} phim`}
          </p>
          {totalPages > 1 && <nav aria-label="Phân trang cuối danh sách">{pagination}</nav>}
        </div>
      </div>
      {preview && (
        <MovieDraftPreview film={preview} sourceLabel={sourceLabels.get(preview.source) ?? preview.source}
          onClose={() => { if (!preparingId) setPreview(null) }}
          reviewing={dismissing || Boolean(preparingId)} error={error} onReview={prepareReview} onDismiss={requestDismiss} />
      )}
      <ConfirmModal isOpen={Boolean(pendingDismiss)} title="Xác nhận bỏ qua phim"
        message={pendingDismiss ? `Phim “${pendingDismiss.title}” sẽ được gỡ khỏi danh sách chờ duyệt.` : ''}
        confirmVariant="danger" disableConfirm={dismissing}
        closeOnOverlayClick={!dismissing} onConfirm={confirmDismiss}
        onCancel={() => { if (!dismissing) setPendingDismiss(null) }} />
    </main>
  )
}
