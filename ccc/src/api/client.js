// 2026 商品 API 重構：前端呼叫新版 /api 的共用入口
// 伺服器位址集中在這裡（可用環境變數 REACT_APP_API_URL 覆寫），其他模組之後逐步改用這裡。
export const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5500'

// 把物件轉成查詢字串；陣列會展開成重複參數（brand=A&brand=B），空值略過
export function toQuery(params = {}) {
  const qs = new URLSearchParams()
  Object.keys(params).forEach(key => {
    const value = params[key]
    const list = Array.isArray(value) ? value : [value]
    list.forEach(v => {
      if (v !== undefined && v !== null && String(v) !== '') qs.append(key, v)
    })
  })
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// 成功回傳 { data, meta }；失敗丟出 Error（message 為伺服器給的中文訊息，code 為錯誤代碼）
export async function apiGet(path, params, options = {}) {
  const res = await fetch(`${API_BASE}/api${path}${toQuery(params)}`, {
    credentials: 'include',
    signal: options.signal,
  })
  let body = null
  try {
    body = await res.json()
  } catch (e) {
    body = null
  }
  if (!res.ok || !body || body.error) {
    const err = new Error((body && body.error && body.error.message) || '無法取得資料，請稍後再試')
    err.code = (body && body.error && body.error.code) || 'HTTP_' + res.status
    err.status = res.status
    throw err
  }
  return body
}
