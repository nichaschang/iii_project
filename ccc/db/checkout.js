// 結帳交易（2026 修正）
// 原本由前端算好金額、分多個請求寫入；改為由後端依資料庫現價計算，
// 並在同一個交易內完成：建立訂單主檔與明細、扣庫存、核銷優惠券。
const { promisify } = require('util')
const db = require(__dirname + '/db_connect')
const { removePurchased } = require(__dirname + '/cart')
const orderStatus = require(__dirname + '/orderStatus')

const SHIP_COST = 100

const CATEGORY_BY_OBJECT = {
  1: '穿戴式裝置',
  2: '耳機/喇叭',
  3: '運動攝影機',
  4: '周邊',
}
const SHIPPING = {
  'Seven-store': '7-11',
  HiLife: '萊爾富',
  Adress: '宅配',
}
const PAYMENT = {
  COD: '貨到付款',
  CreditCard: '信用卡',
  ATM: 'ATM轉帳',
}
const INVOICE = {
  'personal-invoice': '個人電子發票',
  donate: '捐贈發票',
  company: '公司戶電子發票',
}

class CheckoutError extends Error {}

const toPrice = value => parseInt(String(value).replace(/[^0-9]/g, ''), 10) || 0
const formatPrice = value => '$' + Number(value).toLocaleString('en-US')

// 統一編號：8 碼數字＋檢查碼（財政部 2023 年起的規則，可被 5 整除）
function isValidTaxNo(no) {
  if (!/^\d{8}$/.test(no)) return false
  const weights = [1, 2, 1, 2, 1, 2, 4, 1]
  let sum = 0
  for (let i = 0; i < 8; i++) {
    const p = Number(no[i]) * weights[i]
    sum += Math.floor(p / 10) + (p % 10)
  }
  return sum % 5 === 0 || (no[6] === '7' && (sum + 1) % 5 === 0)
}

function validate(body) {
  const mId = Number(body.mId)
  if (!Number.isInteger(mId) || mId <= 0) throw new CheckoutError('請先登入')

  const items = Array.isArray(body.items) ? body.items : []
  if (items.length === 0) throw new CheckoutError('購物車是空的')
  const lines = items.map(i => ({ itemId: Number(i.itemId), count: Number(i.count) }))
  if (lines.some(l => !Number.isInteger(l.itemId) || !Number.isInteger(l.count) || l.count < 1))
    throw new CheckoutError('購物車商品數量有誤')

  const buyerName = String(body.buyerName || '').trim()
  if (!buyerName) throw new CheckoutError('請填寫訂購人姓名')
  const mobile = String(body.mobile || '').trim()
  if (!/^09\d{8}$/.test(mobile)) throw new CheckoutError('手機號碼格式為 09 開頭共 10 碼')

  if (!SHIPPING[body.shipping]) throw new CheckoutError('請選擇運送方式')
  const destination = String(body.destination || '').trim()
  if (!destination)
    throw new CheckoutError(body.shipping === 'Adress' ? '請填寫收貨地址' : '請選擇取貨門市')

  if (!PAYMENT[body.payment]) throw new CheckoutError('請選擇付款方式')
  if (!INVOICE[body.invoice]) throw new CheckoutError('請選擇發票類型')
  const taxNo = String(body.taxNo || '').trim()
  if (body.invoice === 'company' && !isValidTaxNo(taxNo))
    throw new CheckoutError('統一編號格式或檢查碼不正確')

  return {
    mId,
    lines,
    buyerName,
    mobile,
    shipping: body.shipping,
    destination,
    payment: body.payment,
    invoice: body.invoice,
    taxNo: body.invoice === 'company' ? taxNo : '',
    couponItemId: body.couponItemId ? Number(body.couponItemId) : null,
  }
}

// 依優惠券規則計算折扣；不符合條件時丟出原因
function computeDiscount(coupon, rows) {
  // 0＝全部分類；TRIPLEC 平台券不限品牌（條件見 eligibleRows）
  const eligible = eligibleRows(coupon, rows)
  if (eligible.length === 0) throw new CheckoutError('購物車沒有這張優惠券適用的商品')

  const qty = eligible.reduce((a, r) => a + r.count, 0)
  const amount = eligible.reduce((a, r) => a + r.unitPrice * r.count, 0)
  if (coupon.cpr_rule === 1 && qty < coupon.cpr_ruleNum)
    throw new CheckoutError(`這張優惠券需要適用商品滿 ${coupon.cpr_ruleNum} 件`)
  if (coupon.cpr_rule === 2 && amount < coupon.cpr_ruleNum)
    throw new CheckoutError(`這張優惠券需要適用商品滿 ${coupon.cpr_ruleNum} 元`)

  if (coupon.cpr_discount === 0) {
    // 打折：值是「應付百分比」，例如 80＝打 8 折
    const rate = Number(coupon.cpr_discountNum)
    if (!(rate >= 10 && rate <= 99)) throw new CheckoutError('這張優惠券的折扣設定有誤，暫時無法使用')
    return amount - Math.round((amount * rate) / 100)
  }
  // 折現：不超過適用商品的金額
  return Math.min(Number(coupon.cpr_discountNum), amount)
}

// 2026 修正：讀取商品現價與庫存（試算與結帳共用，確保兩邊算法一致）
async function loadRows(q, lines, { lock, strictStock }) {
  const ids = lines.map(l => l.itemId)
  const items = await q(
    'SELECT `itemId`,`name`,`itemName`,`itemImg`,`itemPrice`,`itemQty`,`itemCategoryId` FROM `items` WHERE `itemId` IN (?)' +
      (lock ? ' FOR UPDATE' : ''),
    [ids]
  )
  const stockIssues = []
  const rows = []
  for (const l of lines) {
    const item = items.find(i => i.itemId === l.itemId)
    if (!item) {
      if (strictStock) throw new CheckoutError(`商品 ${l.itemId} 已不存在`)
      stockIssues.push({ itemId: l.itemId, available: 0, message: `商品 ${l.itemId} 已不存在` })
      continue
    }
    const stock = parseInt(item.itemQty, 10) || 0
    if (l.count > stock) {
      if (strictStock) throw new CheckoutError(`${item.itemName} 庫存只剩 ${stock} 件`)
      stockIssues.push({ itemId: l.itemId, available: stock, message: `${item.itemName} 庫存只剩 ${stock} 件` })
    }
    rows.push({ ...item, count: l.count, stock, unitPrice: toPrice(item.itemPrice) })
  }
  return { rows, stockIssues }
}

// 2026 修正：會員目前可用的優惠券（未使用、在使用期間內）；cpiId 有值時只查那一張
const COUPON_SQL =
  'SELECT ci.`cpi_id`, c.`cp_id`, c.`cp_vendor`, r.`cpr_object`, r.`cpr_rule`, r.`cpr_ruleNum`, r.`cpr_discount`, r.`cpr_discountNum` ' +
  'FROM `coupon_item` ci JOIN `coupon` c ON c.`cp_id` = ci.`cpi_cp_id` JOIN `coupon_rule` r ON r.`cpr_id` = c.`cp_rule` ' +
  'WHERE ci.`cpi_mb_id` = ? AND ci.`cpi_use` = 0 AND c.`cp_start` <= CURDATE() AND c.`cp_due` >= CURDATE()'
function loadCoupons(q, mId, cpiId, lock) {
  return cpiId
    ? q(COUPON_SQL + ' AND ci.`cpi_id` = ?' + (lock ? ' FOR UPDATE' : ''), [mId, cpiId])
    : q(COUPON_SQL + ' ORDER BY ci.`cpi_id`', [mId])
}

// 適用這張優惠券的商品（computeDiscount 的同一條件）
function eligibleRows(coupon, rows) {
  const category = CATEGORY_BY_OBJECT[coupon.cpr_object]
  const anyBrand = !coupon.cp_vendor || coupon.cp_vendor === 'TRIPLEC'
  return rows.filter(r => (!category || r.itemCategoryId === category) && (anyBrand || r.name === coupon.cp_vendor))
}

async function newOrderId(q) {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  for (let i = 0; i < 10; i++) {
    const id = `TC${ymd}${Math.floor(1000 + Math.random() * 9000)}`
    const exists = await q('SELECT 1 FROM `orderbuyer` WHERE `orderId` = ? LIMIT 1', [id])
    if (exists.length === 0) return id
  }
  throw new Error('無法產生訂單編號')
}

async function checkout(body) {
  const input = validate(body)
  const conn = await promisify(db.getConnection.bind(db))()
  const q = promisify(conn.query.bind(conn))
  try {
    await promisify(conn.beginTransaction.bind(conn))()

    const member = await q('SELECT `ID` FROM `member` WHERE `ID` = ?', [input.mId])
    if (member.length === 0) throw new CheckoutError('會員不存在，請重新登入')

    // 鎖住商品列，避免同時下單超賣
    const { rows } = await loadRows(q, input.lines, { lock: true, strictStock: true })

    const subtotal = rows.reduce((a, r) => a + r.unitPrice * r.count, 0)

    let discount = 0
    let coupon = null
    if (input.couponItemId) {
      const found = await loadCoupons(q, input.mId, input.couponItemId, true)
      if (found.length === 0) throw new CheckoutError('優惠券不存在、已使用或不在使用期間')
      coupon = found[0]
      discount = computeDiscount(coupon, rows)
    }

    const orderId = await newOrderId(q)
    // total 沿用原本的定義：商品小計＋運費（未扣折扣），折扣另存在 discount
    const total = subtotal + SHIP_COST
    const result = await q(
      'INSERT INTO `orderbuyer` (`orderId`,`buyerName`,`buyerMobile`,`total`,`paymentType`,`shipping`,`buyerAdress`,`invoiceType`,`taxNo`,`shipcost`,`discount`) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [
        orderId,
        input.buyerName,
        input.mobile,
        total,
        PAYMENT[input.payment],
        SHIPPING[input.shipping],
        input.destination,
        INVOICE[input.invoice],
        input.taxNo ? Number(input.taxNo) : null,
        SHIP_COST,
        discount,
      ]
    )

    for (const r of rows) {
      await q(
        'INSERT INTO `orderdetail` (`orderId`,`itemId`,`name`,`itemName`,`itemImg`,`itemPrice`,`itemCategoryId`,`count`,`outStatus`,`mId`) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [orderId, r.itemId, r.name, r.itemName, r.itemImg, formatPrice(r.unitPrice), r.itemCategoryId, r.count, '訂單處理中', input.mId]
      )
      await q('UPDATE `items` SET `itemQty` = ? WHERE `itemId` = ?', [String(r.stock - r.count), r.itemId])
    }

    if (coupon) {
      await q(
        'UPDATE `coupon_item` SET `cpi_use` = 1, `cpi_useDate` = CURDATE(), `cpi_order_id` = ? WHERE `cpi_id` = ?',
        [result.insertId, coupon.cpi_id]
      )
      await q('UPDATE `coupon` SET `cp_useCount` = `cp_useCount` + 1 WHERE `cp_id` = ?', [coupon.cp_id])
    }

    // 2026 會員購物車：已購買的商品從會員購物車移除（與建單同一個交易）
    await removePurchased(q, input.mId, rows.map(r => r.itemId))
    // 2026 訂單狀態流程：記錄「訂單成立」
    await orderStatus.logStatus(q, orderId, orderStatus.STATUS.PENDING, 'member', input.mId, '訂單成立')

    await promisify(conn.commit.bind(conn))()
    return getOrder(orderId, input.mId)
  } catch (err) {
    await promisify(conn.rollback.bind(conn))().catch(() => {})
    throw err
  } finally {
    conn.release()
  }
}

function historyOf(orderId) {
  return orderStatus.history(orderId)
}
function statusInfo(status, hist) {
  const delivered = hist.filter(h => h.status === orderStatus.STATUS.DELIVERED).pop()
  const d = orderStatus.describe(status, delivered ? delivered.at : null)
  return {
    displayStatus: d.displayStatus,
    canCancel: d.canCancel,
    canReturn: d.canReturn,
    returnDeadline: d.returnDeadline,
    adminMoves: d.adminMoves,
    history: hist,
  }
}

// mId 為 null 時不檢查訂購人（管理員查詢用）
async function getOrder(orderId, mId) {
  const details = await db.queryAsync(
    'SELECT `itemId`,`name`,`itemName`,`itemImg`,`itemPrice`,`count`,`outStatus`,`mId` FROM `orderdetail` WHERE `orderId` = ?',
    [orderId]
  )
  if (details.length === 0 || (mId !== null && Number(details[0].mId) !== Number(mId))) return null
  const head = await db.queryAsync('SELECT * FROM `orderbuyer` WHERE `orderId` = ? LIMIT 1', [orderId])
  if (head.length === 0) return null
  const o = head[0]
  const discount = Number(o.discount) || 0
  return {
    orderId: o.orderId,
    createdAt: o.created_at,
    buyerName: o.buyerName,
    mobile: o.buyerMobile,
    shipping: o.shipping,
    destination: o.buyerAdress,
    payment: o.paymentType,
    invoice: o.invoiceType,
    taxNo: o.taxNo,
    subtotal: Number(o.total) - Number(o.shipcost),
    shipCost: Number(o.shipcost),
    discount,
    payable: Number(o.total) - discount,
    status: details[0].outStatus,
    // 2026 訂單狀態流程：顯示狀態（已送達超過退貨期限顯示「已完成」）、會員可用動作、歷程
    ...statusInfo(details[0].outStatus, await historyOf(orderId)),
    items: details.map(d => ({
      itemId: d.itemId,
      name: d.name,
      itemName: d.itemName,
      itemImg: d.itemImg,
      itemPrice: d.itemPrice,
      count: d.count,
      lineTotal: toPrice(d.itemPrice) * d.count,
    })),
  }
}

// 2026 修正：購物車／結帳頁的金額試算（不寫入任何資料）。
// 與結帳使用同一套商品價格與優惠券規則，前端不再自己計算折扣。
// mId 為空（未登入）時只算商品小計與運費，不列優惠券。
async function quote(mId, body) {
  const items = Array.isArray(body.items) ? body.items : []
  const lines = items.map(i => ({ itemId: Number(i.itemId), count: Number(i.count) }))
  if (lines.some(l => !Number.isInteger(l.itemId) || !Number.isInteger(l.count) || l.count < 1))
    throw new CheckoutError('購物車商品數量有誤')
  const q = (sql, params) => db.queryAsync(sql, params)
  const { rows, stockIssues } = lines.length
    ? await loadRows(q, lines, { lock: false, strictStock: false })
    : { rows: [], stockIssues: [] }
  const subtotal = rows.reduce((a, r) => a + r.unitPrice * r.count, 0)
  const shipCost = rows.length ? SHIP_COST : 0

  const tryCoupon = c => {
    try {
      const discount = rows.length ? computeDiscount(c, rows) : 0
      if (!rows.length) throw new CheckoutError('購物車是空的')
      return { cpiId: c.cpi_id, applicable: true, discount, reason: '', eligibleItemIds: eligibleRows(c, rows).map(r => r.itemId) }
    } catch (e) {
      if (!(e instanceof CheckoutError)) throw e
      return { cpiId: c.cpi_id, applicable: false, discount: 0, reason: e.message, eligibleItemIds: eligibleRows(c, rows).map(r => r.itemId) }
    }
  }
  const coupons = mId ? (await loadCoupons(q, mId)).map(tryCoupon) : []
  const wanted = body.couponItemId ? Number(body.couponItemId) : null
  let selected = null
  if (wanted) {
    selected = coupons.find(c => c.cpiId === wanted) || {
      cpiId: wanted, applicable: false, discount: 0, eligibleItemIds: [],
      reason: mId ? '優惠券不存在、已使用或不在使用期間' : '請先登入才能使用優惠券',
    }
  }
  const discount = selected && selected.applicable ? selected.discount : 0
  return { subtotal, shipCost, discount, total: subtotal + shipCost - discount, selectedCoupon: selected, coupons, stockIssues }
}

module.exports = { checkout, getOrder, quote, CheckoutError, SHIP_COST }
