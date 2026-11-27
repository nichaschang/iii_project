// 2026 升級：mysql 換成 mysql2（支援 MySQL 8 的預設驗證方式），
// 連線資訊可用環境變數覆寫，未設定時沿用原本的值。
const mysql = require('mysql2')
const bluebird = require('bluebird')

const pool = mysql.createPool({
  connectionLimit: 10,
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'test',
  password: process.env.DB_PASSWORD || 'T1st@localhost',
  database: process.env.DB_NAME || 'triplec',
  supportBigNumbers: true,
  charset: 'UTF8_GENERAL_CI',
  dateStrings: true,
  // socketPath: "/Applications/XAMPP/xamppfiles/var/mysql/mysql.sock"
})

// 原本跑在 XAMPP 的 MariaDB（寬鬆模式），部分寫入依賴「欄位沒給值自動補預設」；
// MySQL 8 預設是嚴格模式，這裡對每條連線改回寬鬆模式，維持原本行為。
pool.on('connection', conn => {
  conn.query("SET SESSION sql_mode = ''")
})

bluebird.promisifyAll(pool)

module.exports = pool
