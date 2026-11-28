// 2026 商品 API 重構
// 取代原本每個分類各一條的 /items/watch、/items/headset、/items/actioncamera、/items/surrounding，
// 以及 /items/itemCategoryId、/items/itemhis。篩選、排序、分頁都在資料庫完成。
//
//   GET /api/categories
//   GET /api/products?category=watch&brand=GARMIN&brand=APPLE&minPrice=10000&maxPrice=20000&sort=price_asc&page=1&pageSize=12&exclude=1&exclude=2
//
// 成功：{ data, meta }；失敗：{ error: { code, message } }
const express = require('express')
const db = require(__dirname + '/db_connect')
const router = express.Router()

const SORTS = {
  default: '`i`.`itemId` ASC',
  newest: '`i`.`itemId` DESC',
  price_asc: '`i`.`price` ASC, `i`.`itemId` ASC',
  price_desc: '`i`.`price` DESC, `i`.`itemId` ASC',
  // 沒有銷量資料，沿用原本「熱銷」的定義：庫存越少排越前面
  hot: 'CAST(`i`.`itemQty` AS UNSIGNED) ASC, `i`.`itemId` ASC',
}
const DEFAULT_PAGE_SIZE = 12
const MAX_PAGE_SIZE = 48

const sendError = (res, status, code, message) => res.status(status).json({ error: { code, message } })

const toInt = v => {
  if (v === undefined || v === null || String(v).trim() === '') return null
  const n = Number(String(v).replace(/[^\d]/g, ''))
  return Number.isFinite(n) && String(v).replace(/[^\d]/g, '') !== '' ? n : null
}

// brand 可以重複帶（brand=A&brand=B）或用逗號分隔（brand=A,B）
const toList = v => {
  const arr = Array.isArray(v) ? v : v === undefined ? [] : [v]
  return arr
    .flatMap(s => String(s).split(','))
    .map(s => s.trim())
    .filter(Boolean)
}

// category 接受 slug（watch）、id（1）或中文名稱（穿戴式裝置），方便舊資料（例如瀏覽紀錄）沿用
async function findCategory(value) {
  if (value === undefined || String(value).trim() === '') return null
  const v = String(value).trim()
  const rows = await db.queryAsync(
    'SELECT `id`, `slug`, `name`, `englishName`, `hasCompare` FROM `categories` WHERE `slug` = ? OR `name` = ? OR `id` = ? LIMIT 1',
    [v, v, /^\d+$/.test(v) ? Number(v) : -1]
  )
  return rows[0] || false
}

router.get('/categories', (req, res) => {
  const sql =
    'SELECT c.`id`, c.`slug`, c.`name`, c.`englishName`, c.`hasCompare`, COUNT(i.`itemId`) AS `productCount` ' +
    'FROM `categories` c LEFT JOIN `items` i ON i.`categoryId` = c.`id` ' +
    'GROUP BY c.`id` ORDER BY c.`sortOrder`'
  db.queryAsync(sql)
    .then(rows => res.json({ data: rows.map(r => ({ ...r, hasCompare: !!r.hasCompare })) }))
    .catch(err => {
      console.error('GET /api/categories', err)
      sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
    })
})

router.get('/products', async (req, res) => {
  try {
    const category = await findCategory(req.query.category)
    if (category === false) return sendError(res, 404, 'CATEGORY_NOT_FOUND', '找不到這個商品分類')

    const sortKey = req.query.sort === undefined || req.query.sort === '' ? 'default' : String(req.query.sort)
    if (!SORTS[sortKey]) return sendError(res, 400, 'BAD_SORT', `sort 只接受：${Object.keys(SORTS).join(', ')}`)

    const pageSize = Math.min(Math.max(toInt(req.query.pageSize) || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE)
    const requestedPage = Math.max(toInt(req.query.page) || 1, 1)
    let minPrice = toInt(req.query.minPrice)
    let maxPrice = toInt(req.query.maxPrice)
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice]
    const brands = toList(req.query.brand)
    // exclude 可重複或用逗號分隔（例如推薦商品要排除購物車裡的所有商品），最多 100 個
    const excludeIds = toList(req.query.exclude)
      .flatMap(v => String(v).split(','))
      .map(toInt)
      .filter(n => n !== null && n > 0)
      .slice(0, 100)

    // 分類條件（品牌清單與價格區間只套用分類，讓篩選面板永遠列出該分類全部品牌）
    const baseWhere = []
    const baseParams = []
    if (category) {
      baseWhere.push('i.`categoryId` = ?')
      baseParams.push(category.id)
    }
    const where = [...baseWhere]
    const params = [...baseParams]
    if (brands.length) {
      where.push('i.`name` IN (?)')
      params.push(brands)
    }
    if (minPrice !== null) {
      where.push('i.`price` >= ?')
      params.push(minPrice)
    }
    if (maxPrice !== null) {
      where.push('i.`price` <= ?')
      params.push(maxPrice)
    }
    if (excludeIds.length) {
      where.push('i.`itemId` NOT IN (?)')
      params.push(excludeIds)
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const baseWhereSql = baseWhere.length ? 'WHERE ' + baseWhere.join(' AND ') : ''

    const [{ total }] = await db.queryAsync(`SELECT COUNT(*) AS total FROM \`items\` i ${whereSql}`, params)
    const totalPages = Math.max(Math.ceil(total / pageSize), 1)
    const page = Math.min(requestedPage, totalPages)

    const [rows, brandRows, [range]] = await Promise.all([
      db.queryAsync(
        `SELECT i.*, c.\`slug\` AS categorySlug FROM \`items\` i LEFT JOIN \`categories\` c ON c.\`id\` = i.\`categoryId\` ` +
          `${whereSql} ORDER BY ${SORTS[sortKey]} LIMIT ? OFFSET ?`,
        [...params, pageSize, (page - 1) * pageSize]
      ),
      db.queryAsync(
        `SELECT i.\`name\`, COUNT(*) AS \`count\` FROM \`items\` i ${baseWhereSql} GROUP BY i.\`name\` ORDER BY i.\`name\``,
        baseParams
      ),
      db.queryAsync(`SELECT MIN(i.\`price\`) AS min, MAX(i.\`price\`) AS max FROM \`items\` i ${baseWhereSql}`, baseParams),
    ])

    res.json({
      data: rows,
      meta: {
        total,
        page,
        pageSize,
        totalPages,
        sort: sortKey,
        category: category ? { ...category, hasCompare: !!category.hasCompare } : null,
        filters: { brands, minPrice, maxPrice },
        brands: brandRows,
        priceRange: { min: range.min, max: range.max },
      },
    })
  } catch (err) {
    console.error('GET /api/products', err)
    sendError(res, 500, 'DB_ERROR', '系統忙碌，請稍後再試')
  }
})

module.exports = router
