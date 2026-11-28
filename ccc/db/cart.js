// 2026 會員購物車：購物車存在伺服器（cart_items），綁定登入的會員
// 前端：未登入時購物車存在瀏覽器；登入後把瀏覽器裡的購物車合併進來，之後每次變動都寫回伺服器。
const { promisify } = require('util')
const db = require(__dirname + '/db_connect')

class CartError extends Error {}

// 回傳與前端購物車相同格式的資料：商品欄位＋count，依加入順序排列
async function getCart(mId, q = (sql, p) => db.queryAsync(sql, p)) {
  return q(
    'SELECT i.*, c.`count` FROM `cart_items` c JOIN `items` i ON i.`itemId` = c.`itemId` ' +
      'WHERE c.`mId` = ? ORDER BY c.`created_at`, c.`itemId`',
    [mId]
  )
}

// 檢查前端送來的 [{ itemId, count }]；同一商品只留一筆，數量以庫存為上限，已下架的商品略過
async function normalize(q, items) {
  if (!Array.isArray(items)) throw new CartError('購物車資料格式有誤')
  const wanted = new Map()
  for (const raw of items) {
    const itemId = Number(raw && raw.itemId)
    const count = Number(raw && raw.count)
    if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isInteger(count) || count < 1)
      throw new CartError('購物車商品數量有誤')
    wanted.set(itemId, Math.max(wanted.get(itemId) || 0, count))
  }
  if (!wanted.size) return []
  const stock = await q('SELECT `itemId`, `itemQty` FROM `items` WHERE `itemId` IN (?)', [[...wanted.keys()]])
  return stock
    .map(s => ({ itemId: s.itemId, count: Math.min(wanted.get(s.itemId), parseInt(s.itemQty, 10) || 0) }))
    .filter(l => l.count > 0)
}

async function withTransaction(fn) {
  const conn = await promisify(db.getConnection.bind(db))()
  const q = promisify(conn.query.bind(conn))
  try {
    await promisify(conn.beginTransaction.bind(conn))()
    const result = await fn(q)
    await promisify(conn.commit.bind(conn))()
    return result
  } catch (err) {
    await promisify(conn.rollback.bind(conn))().catch(() => {})
    throw err
  } finally {
    conn.release()
  }
}

// 以前端目前的購物車取代伺服器上的購物車（登入中每次變動時呼叫）
function replaceCart(mId, items) {
  return withTransaction(async q => {
    const lines = await normalize(q, items)
    const keep = lines.map(l => l.itemId)
    if (keep.length) {
      await q('DELETE FROM `cart_items` WHERE `mId` = ? AND `itemId` NOT IN (?)', [mId, keep])
      for (const l of lines) {
        await q(
          'INSERT INTO `cart_items` (`mId`, `itemId`, `count`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `count` = VALUES(`count`)',
          [mId, l.itemId, l.count]
        )
      }
    } else {
      await q('DELETE FROM `cart_items` WHERE `mId` = ?', [mId])
    }
    return getCart(mId, q)
  })
}

// 登入時把瀏覽器裡（未登入時加入）的購物車合併進會員購物車；
// 同一商品取兩邊較大的數量（重複合併也不會讓數量一直累加）
function mergeCart(mId, items) {
  return withTransaction(async q => {
    const lines = await normalize(q, items)
    for (const l of lines) {
      await q(
        'INSERT INTO `cart_items` (`mId`, `itemId`, `count`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `count` = GREATEST(`count`, VALUES(`count`))',
        [mId, l.itemId, l.count]
      )
    }
    return getCart(mId, q)
  })
}

// 結帳成功後移除已購買的商品（在結帳的交易內呼叫）
function removePurchased(q, mId, itemIds) {
  if (!itemIds.length) return Promise.resolve()
  return q('DELETE FROM `cart_items` WHERE `mId` = ? AND `itemId` IN (?)', [mId, itemIds])
}

module.exports = { getCart, replaceCart, mergeCart, removePurchased, CartError }
