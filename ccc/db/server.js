const express = require('express') //express
const session = require('express-session') //session
const cors = require('cors') //CORS
const db = require('./db_connect')
const bodyParser = require('body-parser') //解析POST參數

//建立webserver物件
const app = express()

app.use(
  session({
    saveUninitialized: false,
    resave: false,
    // 2026 修正：登入後由 session 記住會員（結帳、查訂單改用這裡的會員，不再相信前端傳來的編號）
    // secret 改由環境變數設定；有使用就延長期限（rolling），7 天沒使用才需要重新登入
    secret: process.env.SESSION_SECRET || 'whatever123456',
    rolling: true,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
    },
  })
)

//CORS
//記得前端設定credentials = 'include'
const whiteList = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:8080', // 2026 Docker 正式版前端（docker-compose.prod.yml）
  'http://127.0.0.1:5500', //vs code
  undefined,
]
const corsOptions = {
  credentials: true,
  origin: function(origin, callback) {
    if (whiteList.indexOf(origin) !== -1) {
      callback(null, true)
    } else {
      callback(null, false)
    }
  },
}
app.use(cors(corsOptions))

// post 傳送格式有兩種 urlencoded 和 json
app.use(bodyParser.urlencoded({ extended: false })) //解析urlencoded格式
app.use(bodyParser.json()) //解析json格式

//test db
app.get('/try-db', (req, res) => {
  let sql = 'SELECT * FROM `user_comment` '
  db.queryAsync(sql).then(r => {
    return res.json(r)
  }).catch(err => res.status(500).json({ success: false, error: 'database error' })) // 2026 修正：DB 錯誤回 JSON 500，不讓請求卡住
})

//test items
app.use('/items', require(__dirname + '/items'))
//stories
app.use('/shopCart', require(__dirname + '/shopCart'))
//coupon
app.use('/getCoupon', require(__dirname + '/getCoupon'))

//stories
app.use('/stories', require(__dirname + '/stories'))

//stories
app.use('/member', require(__dirname + '/member'))
//home page
app.use('/home', require(__dirname + '/home'))

//backend
app.use('/backend', require(__dirname + '/backend'))

// 2026 訂單狀態流程：訂單管理（店家端，需管理員帳號）
app.use('/api/admin', require(__dirname + '/adminOrders'))
// 2026 商品 API 重構：新版 REST 路由（/api/categories、/api/products）
app.use('/api', require(__dirname + '/products'))

app.use('/public', express.static('./public'))

//test
app.get('/', (req, res) => {
  res.send('hello')
})

//404
app.use((req, res) => {
  res.send('404 not found')
})

app.listen(5500, () => {
  console.log('Express server start')
})
