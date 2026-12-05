import { callApi, buildDelete, buildGet, buildPost, buildPut } from './config/client'
import { customerRankPath } from './config/paths'

const CUSTOMER_RANKS_URL = customerRankPath('')
const customerRankDetailUrl = (id) => customerRankPath(id)

export function buildCustomerRankWritePayload(form) {
  return {
    code: String(form.code || '').trim(),
    name: String(form.name || '').trim(),
    description: String(form.description || '').trim() || undefined,
    minLifetimeAmount: Number(form.minLifetimeAmount),
    earningAmountUnit: Number(form.earningAmountUnit),
    earningPointsPerUnit: Number(form.earningPointsPerUnit),
    level: Number(form.level),
    status: form.status || 'ACTIVE',
  }
}

export function validateCustomerRankForm(form) {
  if (!String(form.code || '').trim()) return 'Vui lòng nhập mã hạng'
  if (!String(form.name || '').trim()) return 'Vui lòng nhập tên hạng'
  const minLifetime = Number(form.minLifetimeAmount)
  if (!Number.isFinite(minLifetime) || minLifetime < 0) return 'Ngưỡng chi tiêu không hợp lệ'
  const earnUnit = Number(form.earningAmountUnit)
  if (!(earnUnit > 0)) return 'Đơn vị tích điểm phải lớn hơn 0'
  const earnPoints = Number(form.earningPointsPerUnit)
  if (!Number.isFinite(earnPoints) || earnPoints <= 0) return 'Số điểm / đơn vị phải lớn hơn 0'
  const level = Number(form.level)
  if (!Number.isFinite(level) || level <= 0) return 'Cấp hạng phải lớn hơn 0'
  return ''
}

/** GET /customer-ranks */
export async function listCustomerRanks({ signal } = {}) {
  const { url, options } = buildGet(CUSTOMER_RANKS_URL)
  const resp = await callApi({
    url,
    options: { ...options, ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data || []
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được danh sách hạng khách hàng',
    raw: resp,
  }
}

/** GET /customer-ranks/{id} */
export async function getCustomerRankById(id, { signal } = {}) {
  const { url, options } = buildGet(customerRankDetailUrl(id))
  const resp = await callApi({
    url,
    options: { ...options, ...(signal ? { signal } : {}) },
  })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không tải được hạng khách hàng',
    raw: resp,
  }
}

/** POST /customer-ranks */
export async function createCustomerRank(payload) {
  const { url, options } = buildPost(CUSTOMER_RANKS_URL, payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể tạo hạng khách hàng',
    raw: resp,
  }
}

/** PUT /customer-ranks/{id} */
export async function updateCustomerRank(id, payload) {
  const { url, options } = buildPut(customerRankDetailUrl(id), payload)
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể cập nhật hạng khách hàng',
    raw: resp,
  }
}

/** DELETE /customer-ranks/{id} */
export async function deleteCustomerRank(id) {
  const { url, options } = buildDelete(customerRankDetailUrl(id))
  const resp = await callApi({ url, options })
  if (resp?.success) return resp.data
  throw {
    status: resp?.code || 400,
    message: resp?.message || 'Không thể xóa hạng khách hàng',
    raw: resp,
  }
}
