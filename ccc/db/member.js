const express = require('express')
const db = require(__dirname + '/db_connect')
const orderStatus = require(__dirname + '/orderStatus')
const router = express.Router()
const multer = require('multer')
const crypto = require('crypto')

// 2026 修正：回傳給前端的會員資料一律拿掉密碼欄位（原本整筆含 Pwd 回傳，前端可直接看到密碼／雜湊）
const withoutPwd = rows => rows.map(({ Pwd, ...rest }) => rest)

//抓會員的account轉json在前端比對登入帳密
router.get('/test', (req, res, next) => {
  // 2026 修正：沒帶 memberaccount 時交給下面的 /:account（帳號剛好叫 test 的會員，編輯頁原本抓不到資料）
  if (req.query.memberaccount === undefined) return next()
  // res.json(req.params)
  let sql = 'SELECT * FROM `member` WHERE `Account` = ?'
  db.queryAsync(sql, [req.query.memberaccount]).then(r => {
    // 2026 修正：不再回傳 Pwd；密碼比對改由 POST /member/login 在伺服器端處理
    return res.json(withoutPwd(r))
  })
})

// 2026 修正：新增登入 API，在伺服器端比對密碼（種子資料的密碼是 SHA1 雜湊，也一併支援），
// 停用帳號（Blocked = YES）不可登入；回傳的會員資料不含 Pwd
router.post('/login', (req, res) => {
  const output = { success: false, error: '', code: '', member: null }
  const username = (req.body.username || '').trim()
  const password = req.body.password || ''
  if (!username || !password) {
    output.code = 'MISSING'
    output.error = '請輸入帳號與密碼'
    return res.json(output)
  }
  db.queryAsync('SELECT * FROM `member` WHERE `Account` = ? LIMIT 1', [username])
    .then(r => {
      if (r.length === 0) {
        output.code = 'NOT_FOUND'
        output.error = '查無此帳號，請確認帳號或先註冊'
        return res.json(output)
      }
      const stored = String(r[0].Pwd || '')
      const isSha1 = /^[0-9a-f]{40}$/i.test(stored)
      const matched =
        stored === password ||
        (isSha1 &&
          crypto.createHash('sha1').update(password).digest('hex') ===
            stored.toLowerCase())
      if (!matched) {
        output.code = 'WRONG_PASSWORD'
        output.error = '密碼錯誤，請再試一次'
        return res.json(output)
      }
      if (String(r[0].Blocked || '').toUpperCase() === 'YES') {
        output.code = 'BLOCKED'
        output.error = '帳號已停用'
        return res.json(output)
      }
      output.success = true
      output.member = withoutPwd(r)[0]
      // 2026 修正：登入成功時記在 session，之後結帳、查訂單由伺服器判斷是哪位會員
      req.session.memberId = r[0].ID
      return res.json(output)
    })
    .catch(error => {
      console.error('member login failed', error)
      output.code = 'SERVER_ERROR'
      output.error = '登入失敗，請稍後再試'
      return res.json(output)
    })
})

//會員註冊
router.post('/insert', (req, res) => {
  // res.json(req.params)
  const email_pattern = /^([\w-]+(?:\.[\w-]+)*)@((?:[\w-]+\.)*\w[\w-]{0,66})\.([a-z]{2,6}(?:\.[a-z]{2})?)$/i

  const output = {
    success: false,
    error: '',
    status: 0,
    body: req.body,
    result: {},
  }

  if (!req.body.username) {
    output.error = '請填寫正確的帳號'
    output.status = 410
    return res.json(output)
  }

  if (!req.body.email || !email_pattern.test(req.body.email)) {
    output.error = '請填寫合法的 email'
    output.status = 420
    return res.json(output)
  }

  // 2026 修正：帳號重複時回傳明確訊息；任何錯誤都回傳統一格式（原本把資料庫錯誤原樣丟回前端）
  const duplicated = () => {
    output.error = '此帳號已被使用，請換一個帳號'
    output.status = 409
    return res.json(output)
  }

  db.queryAsync('SELECT `ID` FROM `member` WHERE `Account` = ? LIMIT 1', [req.body.username])
    .then(found => {
      if (found.length > 0) return duplicated()
      const sql = `INSERT INTO \`member\`(\`Account\`, \`Pwd\`, \`Email\`) VALUES(?,?,?)`
      return db
        .queryAsync(sql, [req.body.username, req.body.password, req.body.email])
        .then(r => {
          output.result = r
          output.success = true
          // 2026 修正：註冊後直接是登入狀態，同樣記在 session
          req.session.memberId = r.insertId
          return res.json(output)
        })
    })
    .catch(error => {
      // 同時有兩個人註冊同一個帳號時，資料庫的唯一鍵會擋下
      if (error && error.code === 'ER_DUP_ENTRY') return duplicated()
      console.error('member insert failed', error)
      output.error = '註冊失敗，請稍後再試'
      output.status = 500
      return res.json(output)
    })
})

//抓會員訂單（要放在 /:account 前面，否則 /orders 會被當成帳號）
// 2026 修正：原本 GET /searchorder/:account 直接用網址裡的會員編號，改掉數字就能看到別人的訂單；
// 改成 GET /orders，會員由登入狀態（session）決定
router.get('/orders', (req, res) => {
  const memberId = req.session && req.session.memberId
  if (!memberId)
    return res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: '登入已過期，請重新登入' })
  // 2026 修正：原本 orderdetail × orderbuyer 逐筆商品回傳，同一張訂單會重複出現；
  // 改成一張訂單一列（下單時間、狀態、商品件數、應付金額），新到舊排序
  let sql = `SELECT d.orderId, MIN(d.created_at) AS created_at,
      GROUP_CONCAT(DISTINCT d.outStatus) AS outStatus,
      SUM(d.count) AS itemCount, COUNT(*) AS lineCount,
      b.total, b.discount, b.shipcost, l.deliveredAt
    FROM \`orderdetail\` d
    LEFT JOIN (SELECT orderId, MAX(total) AS total, MAX(discount) AS discount, MAX(shipcost) AS shipcost
      FROM \`orderbuyer\` GROUP BY orderId) b ON b.orderId = d.orderId
    LEFT JOIN (SELECT orderId, MAX(created_at) AS deliveredAt FROM \`order_status_log\`
      WHERE status = '已送達' GROUP BY orderId) l ON l.orderId = d.orderId
    WHERE d.mId = ?
    GROUP BY d.orderId, b.total, b.discount, b.shipcost, l.deliveredAt
    ORDER BY created_at DESC`
  db.queryAsync(sql, [memberId])
    .then(r => {
      return res.json(
        r.map(o => {
          // 2026 訂單狀態流程：顯示狀態與會員可用的動作（取消、退貨）
          const d = orderStatus.describe(o.outStatus, o.deliveredAt)
          return {
          ...o,
          displayStatus: d.displayStatus,
          canCancel: d.canCancel,
          canReturn: d.canReturn,
          returnDeadline: d.returnDeadline,
          itemCount: Number(o.itemCount),
          payable:
            o.total === null ? null : Number(o.total) - (Number(o.discount) || 0),
          }
        })
      )
    })
    .catch(error => {
      console.error('member searchorder failed', error)
      return res.status(500).json([])
    })
})

//抓指定會員的account資料轉json貼入資料編輯畫面
router.get('/:account', (req, res) => {
  // res.json(req.params)
  let sql = 'SELECT * FROM `member` WHERE `Account` = ?'
  db.queryAsync(sql, req.params.account).then(r => {
    // 2026 修正：不回傳 Pwd（編輯頁的密碼欄改成「留空＝不修改」）
    return res.json(withoutPwd(r))
  })
})

router.post('/update', (req, res) => {
  const output = {
    success: false,
    error: '',
    status: 0,
    body: req.body,
    result: {},
  }
  // 2026 修正：驗證 email 與生日格式；只更新有傳來的欄位，密碼留空就保留舊密碼
  // （原本一律覆寫，密碼欄空白會把密碼清成空字串）；找不到會員或失敗時回傳錯誤訊息
  const email_pattern = /^([\w-]+(?:\.[\w-]+)*)@((?:[\w-]+\.)*\w[\w-]{0,66})\.([a-z]{2,6}(?:\.[a-z]{2})?)$/i
  const body = req.body || {}
  if (!body.account) {
    output.error = '缺少會員帳號，請重新登入'
    output.status = 400
    return res.json(output)
  }
  if (body.email !== undefined && !email_pattern.test(body.email || '')) {
    output.error = '請填寫正確的 email 格式'
    output.status = 420
    return res.json(output)
  }
  let birthday = body.birthday
  if (birthday !== undefined) {
    birthday = birthday ? String(birthday).slice(0, 10) : null
    const d = birthday && new Date(birthday + 'T00:00:00Z')
    if (
      birthday &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) ||
        isNaN(d) ||
        d.toISOString().slice(0, 10) !== birthday)
    ) {
      output.error = '生日格式錯誤，請用 YYYY-MM-DD'
      output.status = 430
      return res.json(output)
    }
  }
  const fields = [
    ['Email', body.email],
    ['Name', body.name],
    ['Gender', body.gender],
    ['Birthday', birthday],
    ['PhoneNumber', body.phonenumber],
    ['Address', body.address],
  ].filter(([, v]) => v !== undefined)
  if (body.password) fields.push(['Pwd', body.password])
  if (fields.length === 0) {
    output.error = '沒有要更新的資料'
    output.status = 400
    return res.json(output)
  }
  const sql =
    'UPDATE `member` SET ' +
    fields.map(([k]) => '`' + k + '`=?').join(',') +
    ' WHERE Account=?'
  db.queryAsync(sql, [...fields.map(([, v]) => v), body.account])
    .then(r => {
      output.result = r
      if (!r.affectedRows) {
        output.error = '找不到此會員，資料未更新'
        output.status = 404
        return res.json(output)
      }
      output.success = true
      return res.json(output)
    })
    .catch(error => {
      console.error('member update failed', error)
      output.error = '更新失敗，請稍後再試'
      output.status = 500
      return res.json(output)
    })
})

//撈所有會員資料(測試用)
router.get('/', (req, res) => {
  let sql = 'SELECT * FROM `member`'
  db.queryAsync(sql).then(r => {
    // 2026 修正：不回傳 Pwd
    return res.json(withoutPwd(r))
  })
})

// 2026 修正：登出時清除 session
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid')
    res.json({ success: true })
  })
})

module.exports = router
