/** Vỏ trang — nền canvas xám nhạt, nội dung nổi trên panel trắng */
import { SURFACE_CANVAS } from './surfaceClasses'

export const PAGE_SHELL = `${SURFACE_CANVAS} min-h-screen`

/** Khối main chính (đệm ngang/dọc thống nhất) */
export const PAGE_MAIN =
  'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'

/** Full viewport: sidebar trái + main (một hàng), không footer phía dưới */
export const PAGE_SHELL_SIDEBAR = `${SURFACE_CANVAS} min-h-screen flex`

/** Một hàng sidebar + main */
export const PAGE_SIDEBAR_ROW = `flex items-start min-w-0 ${SURFACE_CANVAS}`

/** Layout quản trị: cột sidebar + main rồi footer */
export const PAGE_SHELL_STACK = `${SURFACE_CANVAS} flex min-h-screen flex-col`
