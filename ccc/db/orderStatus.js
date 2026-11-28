// 2026 訂單狀態流程
//
//   訂單處理中 ──(店家：標記已出貨)──▶ 已出貨 ──(店家：標記已送達)──▶ 已送達 ──(超過 7 天)──▶ 顯示為「已完成」
//        │                                                          │
//        └─(會員或店家：取消訂單)──▶ 已取消                          └─(會員 7 天內：申請退貨)──▶ 退貨完成
//
// - 狀態存在 orderdetail.outStatus（同一張訂單每列相同），每次變更另記一筆 order_status_log。
// - 取消：退回庫存，並把這張訂單用掉的優惠券恢復成未使用。
// - 退貨：申請即完成（不需店家審核），退回庫存；優惠券不退回。
// - 「已完成」不另外存：已送達且超過退貨期限時，畫面上顯示為已完成。
const { promisify } = require('util')
const db = require(__dirname + '/db_connect')

const STATUS = {
  PENDING: '訂單處理中',
  SHIPPED: '已出貨',
  DELIVERED: '已送達',
  CANCELLED: '已取消',
  RETURNED: '退貨完成',
  COMPLETED: '已完成', // 只用於顯示
}
const RETURN_DAYS = 7

// 店家可以做的變更
const ADMIN_MOVES = {
  [STATUS.PENDING]: [STATUS.SHIPPED, STATUS.CANCELLED],
  [STATUS.SHIPPED]: [STATUS.DELIVERED],
}

class OrderStatusError extends Error {
  constructor(message, httpStatus = 400) {
    super(message)
    this.httpStatus = httpStatus
  }
}

const toDate = v => (v instanceof Date ? v : new Date(String(v).replace(' ', 'T')))

// 依目前狀態與送達時間，算出畫面要顯示的狀態與會員可以做的動作
function describe(status, deliveredAt, now = new Date()) {
  const deadline =
    status === STATUS.DELIVERED && deliveredAt
      ? new Date(toDate(deliveredAt).getTime() + RETURN_DAYS * 24 * 60 * 60 * 1000)
      : null
  const inReturnWindow = !!deadline && now <= deadline
  return {
    status,
    displayStatus: status === STATUS.DELIVERED && deadline && !inReturnWindow ? STATUS.COMPLETED : status,
    canCancel: status === STATUS.PENDING,
    canReturn: inReturnWindow,
    returnDeadline: deadline,
    adminMoves: ADMIN_MOVES[status] || [],
  }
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

// 讀取訂單目前的狀態（lock 時鎖住明細列，避免兩個人同時改狀態）
async function loadState(q, orderId, lock) {
  const lines = await q(
    'SELECT `itemId`, `count`, `outStatus`, `mId` FROM `orderdetail` WHERE `orderId` = ?' + (lock ? ' FOR UPDATE' : ''),
    [orderId]
  )
  if (!lines.length) return null
  const head = await q('SELECT `Id` FROM `orderbuyer` WHERE `orderId` = ? LIMIT 1', [orderId])
  const delivered = await q(
    'SELECT MAX(`created_at`) AS `at` FROM `order_status_log` WHERE `orderId` = ? AND `status` = ?',
    [orderId, STATUS.DELIVERED]
  )
  return {
    orderId,
    mId: Number(lines[0].mId),
    status: lines[0].outStatus,
    buyerRowId: head.length ? head[0].Id : null,
    deliveredAt: delivered[0].at,
    lines: lines.map(l => ({ itemId: Number(l.itemId), count: Number(l.count) })),
  }
}

async function restock(q, lines) {
  for (const l of lines) {
    await q('UPDATE `items` SET `itemQty` = CAST(`itemQty` AS UNSIGNED) + ? WHERE `itemId` = ?', [l.count, l.itemId])
  }
}

// 取消時把這張訂單用掉的優惠券恢復成未使用（與領券時的預設值相同）
async function releaseCoupons(q, buyerRowId) {
  if (!buyerRowId) return
  const used = await q('SELECT `cpi_id`, `cpi_cp_id` FROM `coupon_item` WHERE `cpi_order_id` = ? AND `cpi_use` = 1', [buyerRowId])
  for (const c of used) {
    await q("UPDATE `coupon_item` SET `cpi_use` = 0, `cpi_useDate` = '0000-00-00', `cpi_order_id` = 0 WHERE `cpi_id` = ?", [c.cpi_id])
    await q('UPDATE `coupon` SET `cp_useCount` = GREATEST(`cp_useCount` - 1, 0) WHERE `cp_id` = ?', [c.cpi_cp_id])
  }
}

function logStatus(q, orderId, status, actor, actorId, note) {
  return q('INSERT INTO `order_status_log` (`orderId`, `status`, `actor`, `actorId`, `note`) VALUES (?, ?, ?, ?, ?)', [
    orderId,
    status,
    actor,
    actorId || null,
    note ? String(note).slice(0, 200) : null,
  ])
}

// 變更訂單狀態
//   actor: 'member'（只能改自己的訂單：取消、退貨）或 'admin'（ADMIN_MOVES）
async function changeStatus(orderId, to, { actor, actorId, note }) {
  return withTransaction(async q => {
    const state = await loadState(q, orderId, true)
    // 會員查不到別人的訂單：一律回「找不到」，不透露訂單是否存在
    if (!state || (actor === 'member' && state.mId !== Number(actorId)))
      throw new OrderStatusError('找不到這張訂單', 404)

    const info = describe(state.status, state.deliveredAt)
    if (actor === 'member') {
      if (to === STATUS.CANCELLED) {
        if (!info.canCancel) throw new OrderStatusError('訂單已出貨或已結束，無法取消', 409)
      } else if (to === STATUS.RETURNED) {
        if (!info.canReturn) throw new OrderStatusError(`只有送達後 ${RETURN_DAYS} 天內的訂單可以申請退貨`, 409)
        if (!note || !String(note).trim()) throw new OrderStatusError('請填寫退貨原因')
      } else {
        throw new OrderStatusError('會員不能進行這個操作', 403)
      }
    } else if (actor === 'admin') {
      if (!info.adminMoves.includes(to)) throw new OrderStatusError(`「${state.status}」的訂單不能改成「${to}」`, 409)
    } else {
      throw new OrderStatusError('不明的操作者', 403)
    }

    await q('UPDATE `orderdetail` SET `outStatus` = ? WHERE `orderId` = ?', [to, orderId])
    if (to === STATUS.CANCELLED) {
      await restock(q, state.lines)
      await releaseCoupons(q, state.buyerRowId)
    } else if (to === STATUS.RETURNED) {
      await restock(q, state.lines)
    }
    await logStatus(q, orderId, to, actor, actorId, note)
    return { orderId, from: state.status, to }
  })
}

// 狀態歷程（舊到新）
function history(orderId, q = (sql, p) => db.queryAsync(sql, p)) {
  return q(
    'SELECT `status`, `actor`, `note`, `created_at` AS `at` FROM `order_status_log` WHERE `orderId` = ? ORDER BY `created_at`, `id`',
    [orderId]
  )
}

module.exports = { STATUS, RETURN_DAYS, ADMIN_MOVES, OrderStatusError, describe, changeStatus, history, logStatus }
