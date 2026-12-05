/** Lớp nền dùng chung — tách canvas / sidebar / panel / inset */

export const SURFACE_CANVAS =
  'bg-slate-200/45 text-slate-900 dark:bg-background-dark dark:text-slate-100'

export const SURFACE_SIDEBAR =
  'border-r border-slate-300/80 bg-white shadow-[4px_0_24px_rgba(15,23,42,0.06)] dark:border-primary/20 dark:bg-[#120a1a] dark:shadow-none'

export const SURFACE_PANEL =
  'rounded-2xl border border-slate-300/80 bg-white shadow-sm ring-1 ring-slate-200/70 dark:border-primary/25 dark:bg-[#1a1228] dark:shadow-none dark:ring-0'

export const SURFACE_INSET =
  'bg-slate-100 dark:bg-[#120a1a]/55'

export const SURFACE_INPUT =
  'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-primary focus:ring-primary/50 dark:border-primary/20 dark:bg-slate-900/50 dark:text-white dark:placeholder:text-slate-600'

export const MGMT_FILTER_SECTION = `mb-8 p-6 ${SURFACE_PANEL}`

export const MGMT_TABLE_SHELL = `overflow-hidden ${SURFACE_PANEL}`

export const MGMT_TABLE_HEAD =
  'border-b border-slate-200 bg-slate-100 dark:border-primary/20 dark:bg-[#120a1a]/70'

export const MGMT_TABLE_FOOTER =
  'border-t border-slate-200 bg-slate-100 dark:border-primary/20 dark:bg-[#120a1a]/70'
