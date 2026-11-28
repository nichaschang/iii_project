const express = require('express')
const { checkout, getOrder, quote, CheckoutError } = require(__dirname + '/checkout')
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
module.exports = router
