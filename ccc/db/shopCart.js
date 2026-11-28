const express = require('express')
const { checkout, getOrder, quote, CheckoutError } = require(__dirname + '/checkout')
const { getCart, replaceCart, mergeCart, CartError } = require(__dirname + '/cart')
const { STATUS, changeStatus, OrderStatusError } = require(__dirname + '/orderStatus')
const router = express.Router()

// 結帳（2026 修正）：由後端計算金額，並在同一個交易內建單、扣庫存、核銷優惠券
// 2026 修正：會員以登入時的 session 為準（原本使用前端傳來的 mId，可冒用別人的身分與優惠券）
const UNAUTHENTICATED = { success: false, code: 'UNAUTHENTICATED', message: '登入已過期，請重新登入' }

router.post('/checkout', async (req, res) => {
  const memberId = req.session && req.session.memberId
  if (!memberId) return res.status(401).json(UNAUTHENTICATED)
  try {
    const order = await checkout({ ...req.body, mId: memberId })
    res.json({ success: true, order })
  } catch (err) {
    if (err instanceof CheckoutError) {
      return res.status(400).json({ success: false, message: err.message })
    }
    console.error('checkout failed', err)
    res.status(500).json({ success: false, message: '結帳失敗，請稍後再試' })
  }
})

// 金額試算（2026 修正）：購物車與結帳頁顯示的小計、折扣、總金額都由這裡計算，與結帳同一套規則
router.post('/quote', async (req, res) => {
  try {
    const memberId = (req.session && req.session.memberId) || null
    res.json({ success: true, loggedIn: !!memberId, ...(await quote(memberId, req.body)) })
  } catch (err) {
    if (err instanceof CheckoutError) return res.status(400).json({ success: false, message: err.message })
    console.error('quote failed', err)
    res.status(500).json({ success: false, message: '試算失敗，請稍後再試' })
  }
})

// 會員購物車（2026）：需要登入；回傳 { success, items }，items 與前端購物車同格式（商品欄位＋count）
async function cartRoute(req, res, fn) {
  const memberId = req.session && req.session.memberId
  if (!memberId) return res.status(401).json(UNAUTHENTICATED)
  try {
    res.json({ success: true, items: await fn(memberId) })
  } catch (err) {
    if (err instanceof CartError) return res.status(400).json({ success: false, message: err.message })
    console.error('cart failed', err)
    res.status(500).json({ success: false, message: '購物車同步失敗，請稍後再試' })
  }
}
// 讀取會員購物車
router.get('/cart', (req, res) => cartRoute(req, res, mId => getCart(mId)))
// 以前端購物車取代伺服器購物車（登入中每次變動）
router.put('/cart', (req, res) => cartRoute(req, res, mId => replaceCart(mId, req.body.items)))
// 登入時合併瀏覽器裡的購物車（同一商品取較大數量）
router.post('/cart/merge', (req, res) => cartRoute(req, res, mId => mergeCart(mId, req.body.items)))

// 查詢訂單（2026 修正）：明細頁重新整理也能顯示；只回傳該會員的訂單
router.get('/order/:orderId', async (req, res) => {
  try {
    const memberId = req.session && req.session.memberId
    if (!memberId) return res.status(401).json(UNAUTHENTICATED)
    const order = await getOrder(req.params.orderId, memberId)
    if (!order) return res.status(404).json({ success: false, message: '找不到這張訂單' })
    res.json({ success: true, order })
  } catch (err) {
    console.error('get order failed', err)
    res.status(500).json({ success: false, message: '查詢訂單失敗' })
  }
})

// 2026 修正：移除舊結帳流程留下的 API（前端早已改用 POST /checkout）：
//   GET  /shopCart            讀取沒在用的 shopcart 表
//   GET  /orderbuyerInfo      不需登入就能用訂單編號查到買家姓名、電話、地址
//   POST /orderBuyerInfo      不需登入、不檢查庫存與金額就能寫入訂單買家資料
//   POST /orderproductInfo    不需登入就能寫入訂單商品
//   POST /orderBuyerInfoReturn 不需登入就能把任何訂單改成「申請退貨中」
// 2026 訂單狀態流程：會員取消訂單（出貨前）、申請退貨（送達後 7 天內，申請即完成）
async function memberStatusRoute(req, res, to, note) {
  const memberId = req.session && req.session.memberId
  if (!memberId) return res.status(401).json(UNAUTHENTICATED)
  try {
    await changeStatus(req.params.orderId, to, { actor: 'member', actorId: memberId, note })
    const order = await getOrder(req.params.orderId, memberId)
    res.json({ success: true, order })
  } catch (err) {
    if (err instanceof OrderStatusError) return res.status(err.httpStatus).json({ success: false, message: err.message })
    console.error('order status change failed', err)
    res.status(500).json({ success: false, message: '系統忙碌，請稍後再試' })
  }
}

router.post('/order/:orderId/cancel', (req, res) => memberStatusRoute(req, res, STATUS.CANCELLED, '會員取消'))
router.post('/order/:orderId/return', (req, res) =>
  memberStatusRoute(req, res, STATUS.RETURNED, String((req.body && req.body.reason) || '').trim())
)

module.exports = router
