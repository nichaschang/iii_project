// 2026 修正：商品模組共用工具（價格數字化、篩選、瀏覽紀錄、各分類規格欄位）

// 2026 修正：itemPrice 在資料庫是字串（例如 "$25,495"），比較與排序前先轉成數字
export const parsePrice = v => {
  const n = Number(String(v === undefined || v === null ? '' : v).replace(/[^\d.]/g, ''))
  return Number.isNaN(n) ? 0 : n
}

// 2026 修正：價格輸入框的值轉成數字，空白回傳 null（代表不限）
const parseLimit = v => {
  if (v === undefined || v === null || String(v).trim() === '') return null
  const n = Number(String(v).replace(/[^\d.]/g, ''))
  return Number.isNaN(n) ? null : n
}

// 2026 修正：品牌與價格篩選以 AND 合併；min/max 任一空白即不限，min > max 時自動對調
export const filterItems = (data, brands, priceMin, priceMax) => {
  let min = parseLimit(priceMin && priceMin.itemPrice)
  let max = parseLimit(priceMax && priceMax.itemPrice2)
  if (min !== null && max !== null && min > max) [min, max] = [max, min]
  const brandList = (brands || []).filter(Boolean)
  return data.filter(v => {
    if (brandList.length && brandList.indexOf(v.name) === -1) return false
    const p = parsePrice(v.itemPrice)
    if (min !== null && p < min) return false
    if (max !== null && p > max) return false
    return true
  })
}

// 2026 修正：瀏覽紀錄寫在 localStorage 'hisitem'（RelatedHistory 與首頁廣告分群都讀這個 key）
const HISTORY_KEY = 'hisitem'
const HISTORY_MAX = 20

export const getHistory = () => {
  try {
    const v = JSON.parse(localStorage.getItem(HISTORY_KEY))
    return Array.isArray(v) ? v : []
  } catch (e) {
    return []
  }
}

// 2026 修正：同一商品不重複，最新看的排最前面，只存列表需要的欄位
export const recordHistory = item => {
  if (!item || !item.itemId) return getHistory()
  const slim = {
    itemId: item.itemId,
    name: item.name,
    itemName: item.itemName,
    itemImg: item.itemImg,
    itemPrice: item.itemPrice,
    itemCategoryId: item.itemCategoryId,
  }
  const next = [slim, ...getHistory().filter(v => String(v.itemId) !== String(item.itemId))].slice(0, HISTORY_MAX)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  } catch (e) {}
  return next
}

export const clearHistory = () => {
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch (e) {}
}

// 2026 修正：各分類的規格欄位對照（與比較頁使用相同欄位），商品頁依分類顯示
export const SPEC_FIELDS = {
  穿戴式裝置: [
    ['類型', 'data'], ['介面語言', 'data2'], ['機台尺寸(不含錶帶)', 'data3'], ['螢幕尺寸', 'data4'],
    ['螢幕解析度', 'data5'], ['螢幕類型', 'data6'], ['機器重量', 'data7'], ['腕帶材質', 'data8'],
    ['錶殼材質', 'data9'], ['電池種類', 'data11'], ['電池效能(最長可達)', 'data12'], ['防水等級', 'data13'],
    ['儲存空間', 'data14'], ['無線傳輸介面', 'data15'], ['電腦傳輸介面', 'data16'],
  ],
  '耳機/喇叭': [
    ['類型', 'data'], ['外殼', 'data2'], ['無線', 'data3'], ['降噪', 'data4'], ['麥克風', 'data5'],
    ['傳感器', 'data6'], ['電池類型', 'data26'], ['連續電池壽命', 'data27'], ['總電池壽命', 'data29'],
    ['充電時間', 'data30'], ['充電口', 'data34'],
  ],
  運動攝影機: [
    ['重量', 'data'], ['大小', 'data2'], ['畫質', 'data3'], ['廣角', 'data4'], ['特色', 'data5'],
  ],
}

// 2026 修正：比較頁路徑對照分類（周邊沒有比較頁）
export const COMPARE_PATH = {
  穿戴式裝置: '/Comparepageswatch',
  '耳機/喇叭': '/Comparepagesheadset',
  運動攝影機: '/Comparepagesactioncamera',
}
export const CATEGORY_PATH = {
  穿戴式裝置: '/watch',
  '耳機/喇叭': '/headset',
  運動攝影機: '/actioncamera',
  周邊: '/surrounding',
}
