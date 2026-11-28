// 2026 訂單管理（店家端）
//
//   GET  /api/admin/me                       目前登入的會員是不是管理員
//   GET  /api/admin/orders?status=&q=&page=  訂單列表（可依狀態篩選、搜尋編號／姓名／電話）
//   GET  /api/admin/orders/:orderId          訂單明細（含狀態歷程）
//   POST /api/admin/orders/:orderId/status   變更狀態 { to: '已出貨' | '已送達' | '已取消', note }
//
// 管理員：登入的會員帳號列在環境變數 ADMIN_ACCOUNTS（逗號分隔）裡。
// 成功：{ data, meta }；失敗：{ error: { code, message } }
const express = require('express')
const db = require(__dirname + '/db_connect')
const { getOrder } = require(__dirname + '/checkout')
const { STATUS, describe, changeStatus, OrderStatusError } = require(__dirname + '/orderStatus')
const router = express.Router()

const PAGE_SIZE = 20
const LIST_STATUSES = [STATUS.PENDING, STATUS.SHIPPED, STATUS.DELIVERED, STATUS.CANCELLED, STATUS.RETURNED]

const sendError = (res, status, code, message) => res.status(status).json({ error: { code, message } })
const adminAccounts = () =>
  String(process.env.ADMIN_ACCOUNTS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

async function currentAccount(req) {
  const memberId = req.session && req.session.memberId
  if (!memberId) return null
  const rows = await db.queryAsync('SELECT `ID`, `Account` FROM `member` WHERE `ID` = ? LIMIT 1', [memberId])
  return rows.length ? rows[0] : null
}

async function requireAdmin(req, res, next) {
  try {
    const member = await currentAccount(req)
    if (!member) return sendError(res, 401, 'UNAUTHENTICATED', '請先登入')
    if (!adminAccounts().includes(member.Account)) return sendError(res, 403, 'FORBIDDEN', '這個帳號沒有訂單管理權限')
    req.admin = member
    next()
  } catch (err) {
    console.error('admin check failed', err)
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
}

router.get('/me', async (req, res) => {
  try {
    const member = await currentAccount(req)
    res.json({ data: { loggedIn: !!member, isAdmin: !!member && adminAccounts().includes(member.Account) } })
  } catch (err) {
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
})

router.get('/orders', requireAdmin, async (req, res) => {
  try {
    const status = String(req.query.status || '')
    if (status && !LIST_STATUSES.includes(status)) return sendError(res, 400, 'BAD_STATUS', '不明的訂單狀態')
    const keyword = String(req.query.q || '').trim()
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)

    // 一張訂單一列：明細彙總（狀態、件數、下單時間）＋買家資料＋送達時間
    const base = `
      FROM (SELECT orderId, MIN(outStatus) AS status, SUM(count) AS itemCount, MIN(created_at) AS createdAt
            FROM \`orderdetail\` GROUP BY orderId) d
      JOIN \`orderbuyer\` b ON b.orderId = d.orderId
      LEFT JOIN (SELECT orderId, MAX(created_at) AS deliveredAt FROM \`order_status_log\`
                 WHERE status = ? GROUP BY orderId) l ON l.orderId = d.orderId`
    const where = []
    const params = [STATUS.DELIVERED]
    if (keyword) {
      where.push('(d.orderId LIKE ? OR b.buyerName LIKE ? OR b.buyerMobile LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
    }
    const countWhere = where.length ? 'WHERE ' + where.join(' AND ') : ''
    // 各狀態的筆數（搜尋條件有套用，狀態條件不套用，讓分頁籤數字一致）
    const counts = await db.queryAsync(`SELECT d.status, COUNT(*) AS n ${base} ${countWhere} GROUP BY d.status`, params)

    if (status) {
      where.push('d.status = ?')
      params.push(status)
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const [{ total }] = await db.queryAsync(`SELECT COUNT(*) AS total ${base} ${whereSql}`, params)
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1)
    const current = Math.min(page, totalPages)
    const rows = await db.queryAsync(
      `SELECT d.orderId, d.status, d.itemCount, d.createdAt, l.deliveredAt,
              b.buyerName, b.buyerMobile, b.total, b.discount, b.shipping, b.paymentType
       ${base} ${whereSql}
       ORDER BY d.createdAt DESC, d.orderId DESC LIMIT ? OFFSET ?`,
      [...params, PAGE_SIZE, (current - 1) * PAGE_SIZE]
    )

    const byStatus = {}
    counts.forEach(c => (byStatus[c.status] = Number(c.n)))
    res.json({
      data: rows.map(r => {
        const info = describe(r.status, r.deliveredAt)
        return {
          orderId: r.orderId,
          createdAt: r.createdAt,
          buyerName: r.buyerName,
          mobile: r.buyerMobile,
          itemCount: Number(r.itemCount),
          payable: Number(r.total) - (Number(r.discount) || 0),
          shipping: r.shipping,
          payment: r.paymentType,
          status: r.status,
          displayStatus: info.displayStatus,
          adminMoves: info.adminMoves,
        }
      }),
      meta: {
        page: current,
        pageSize: PAGE_SIZE,
        total,
        totalPages,
        counts: { all: Object.values(byStatus).reduce((a, b) => a + b, 0), ...byStatus },
      },
    })
  } catch (err) {
    console.error('GET /api/admin/orders', err)
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
})

router.get('/orders/:orderId', requireAdmin, async (req, res) => {
  try {
    const order = await getOrder(req.params.orderId, null)
    if (!order) return sendError(res, 404, 'ORDER_NOT_FOUND', '找不到這張訂單')
    res.json({ data: order })
  } catch (err) {
    console.error('GET /api/admin/orders/:orderId', err)
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
})

router.post('/orders/:orderId/status', requireAdmin, async (req, res) => {
  try {
    const to = String((req.body && req.body.to) || '')
    const note = String((req.body && req.body.note) || '').trim() || null
    await changeStatus(req.params.orderId, to, { actor: 'admin', actorId: req.admin.ID, note })
    res.json({ data: await getOrder(req.params.orderId, null) })
  } catch (err) {
    if (err instanceof OrderStatusError) {
      const code = err.httpStatus === 404 ? 'ORDER_NOT_FOUND' : err.httpStatus === 409 ? 'BAD_TRANSITION' : 'BAD_REQUEST'
      return sendError(res, err.httpStatus, code, err.message)
    }
    console.error('POST /api/admin/orders/:orderId/status', err)
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
})

module.exports = router
