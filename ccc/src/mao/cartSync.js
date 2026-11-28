// 2026 會員購物車：讓瀏覽器裡的購物車（redux AddItem／localStorage cartItem）和伺服器上的會員購物車同步。
//
// 未登入：只存在瀏覽器（和以前一樣）。
// 登入後第一次載入：瀏覽器裡的購物車是「訪客購物車」→ 合併進會員購物車（同一商品取較大數量）。
// 之後：伺服器為準；每次購物車變動就寫回伺服器，切回這個分頁時重新讀取（其他裝置的變動會帶過來）。
// cartOwner 記錄瀏覽器裡的購物車目前屬於哪位會員，用來分辨「訪客購物車」與「會員購物車的副本」。
import { AddCart, CalShopCart } from './actions/ShopCartAction'
import { API_BASE } from '../api/client'

const API = `${API_BASE}/shopCart`
const OWNER_KEY = 'cartOwner'
const SAVE_DELAY = 400

const slim = items => (items || []).map(v => ({ itemId: v.itemId, count: v.count }))
const signature = items => JSON.stringify(slim(items))

async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

export function startCartSync(store) {
  let ready = false
  let lastSynced = null // 最後一次和伺服器一致的購物車內容
  let saveTimer = null
  const userId = () => localStorage.getItem('userId')
  const isMemberCart = () => {
    const uid = userId()
    return !!uid && localStorage.getItem(OWNER_KEY) === uid
  }
  // 伺服器回 401（登入已過期）：保留瀏覽器裡的購物車，重新登入後當成訪客購物車合併
  const handleUnauthorized = r => {
    if (r.status === 401) localStorage.removeItem(OWNER_KEY)
  }

  const apply = items => {
    lastSynced = signature(items)
    store.dispatch(AddCart(items))
    store.dispatch(CalShopCart(items))
  }

  async function load() {
    const uid = userId()
    if (!uid) {
      localStorage.removeItem(OWNER_KEY)
      return
    }
    const local = store.getState().AddItem || []
    const r =
      !isMemberCart() && local.length
        ? await call('POST', '/cart/merge', { items: slim(local) })
        : await call('GET', '/cart')
    if (r.data && r.data.success) {
      localStorage.setItem(OWNER_KEY, uid)
      apply(r.data.items)
    } else {
      handleUnauthorized(r)
    }
  }

  // 購物車變動 → 稍等一下再寫回伺服器（連按 + 時只送最後一次）
  store.subscribe(() => {
    if (!ready || !isMemberCart()) return
    const items = store.getState().AddItem || []
    const sig = signature(items)
    if (sig === lastSynced) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(async () => {
      saveTimer = null
      try {
        const r = await call('PUT', '/cart', { items: slim(items) })
        if (r.data && r.data.success) lastSynced = sig
        else handleUnauthorized(r)
      } catch (e) {
        // 連不到伺服器時先保留在瀏覽器，下次變動或重新整理時再同步
      }
    }, SAVE_DELAY)
  })

  // 切回這個分頁時重新讀取（例如在手機上改過購物車）
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !ready || !isMemberCart() || saveTimer) return
    call('GET', '/cart')
      .then(r => {
        if (r.data && r.data.success) {
          if (signature(r.data.items) !== signature(store.getState().AddItem)) apply(r.data.items)
          else lastSynced = signature(r.data.items)
        } else handleUnauthorized(r)
      })
      .catch(() => {})
  })

  load()
    .catch(() => {})
    .then(() => {
      ready = true
    })
}
