const express = require('express')
const db = require(__dirname + '/db_connect')
const router = express.Router()
const multer = require('multer')

//抓會員的account轉json在前端比對登入帳密
router.get('/test', (req, res) => {
  // res.json(req.params)
  let sql = 'SELECT * FROM `member` WHERE `Account` = ?'
  db.queryAsync(sql, [req.query.memberaccount]).then(r => {
    return res.json(r)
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

//抓指定會員的account資料轉json貼入資料編輯畫面
router.get('/:account', (req, res) => {
  // res.json(req.params)
  let sql = 'SELECT * FROM `member` WHERE `Account` = ?'
  db.queryAsync(sql, req.params.account).then(r => {
    return res.json(r)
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
  // return
  const sql =
    'UPDATE `member` SET `Email`=?,`Pwd`=?,`Name`=?,`Gender`=?,`Birthday`=?,`PhoneNumber`=?,`Address`=? WHERE Account=?'
  // 'UPDATE `member` SET `Name`=? WHERE Account=?'
  db.queryAsync(sql, [
    req.body.email,
    req.body.password,
    req.body.name,
    req.body.gender,
    req.body.birthday,
    req.body.phonenumber,
    req.body.address,
    req.body.account,
  ])
    .then(r => {
      output.result = r
      output.success = true
      // console.log('result:', output)
      return res.json(output)
    })
    .catch(error => {
      // console.log('更新錯誤:', error)
      return res.json(output)
    })
})

//抓會員訂單
router.get('/searchorder/:account', (req, res) => {
  // res.json(req.params)
  let sql =
    'SELECT * FROM `orderdetail` INNER JOIN `orderbuyer` ON orderdetail.orderId=orderbuyer.orderId WHERE mId=?'
  db.queryAsync(sql, req.params.account).then(r => {
    return res.json(r)
  })
})

//撈所有會員資料(測試用)
router.get('/', (req, res) => {
  let sql = 'SELECT * FROM `member`'
  db.queryAsync(sql).then(r => {
    return res.json(r)
  })
})

module.exports = router
