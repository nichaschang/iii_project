// 2026 訂單狀態流程：前端共用的狀態顯示與 API
import { API_BASE } from './client'

// 狀態標籤顏色（class 名稱對應 mao/css/OrderStatus.scss）
const STATUS_CLASS = {
  訂單處理中: 'is-pending',
  已出貨: 'is-shipped',
  已送達: 'is-delivered',
  已完成: 'is-done',
  已取消: 'is-cancelled',
  退貨完成: 'is-returned',
}
export const statusClass = s => STATUS_CLASS[s] || 'is-pending'
export const statusText = s => (!s || s === 'undefined' ? '未知' : s)

// 2026-11-28 21:37 這種格式（Safari 不認得中間是空白的日期字串，先換成 T）
export function formatTime(v) {
  const t = v instanceof Date ? v : new Date(String(v || '').replace(' ', 'T'))
  if (isNaN(t)) return ''
  const p = n => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`
}
export const formatDate = v => formatTime(v).slice(0, 10)

async function post(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  })
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

// 會員：取消訂單、申請退貨（回傳 { status, data: { success, order, message } }）
export const cancelOrder = orderId => post(`/shopCart/order/${encodeURIComponent(orderId)}/cancel`)
export const returnOrder = (orderId, reason) => post(`/shopCart/order/${encodeURIComponent(orderId)}/return`, { reason })

// 管理員
export async function adminGet(path) {
  const res = await fetch(`${API_BASE}/api/admin${path}`, { credentials: 'include' })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error((body && body.error && body.error.message) || '系統忙碌，請稍後再試')
    err.status = res.status
    throw err
  }
  return body
}
export async function adminSetStatus(orderId, to, note) {
  const { status, data } = await post(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, { to, note })
  if (status >= 400) {
    const err = new Error((data && data.error && data.error.message) || '系統忙碌，請稍後再試')
    err.status = status
    throw err
  }
  return data
}
