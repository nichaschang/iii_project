const express = require('express');
const db = require(__dirname + '/db_connect');
const moment = require('moment-timezone');
const fm = "YYYY-MM-DD";
const fm2 = "YYYYMMDDHHmmss"
const router = express.Router();
const fs = require('fs')
const multer = require('multer');
const path = require('path')
const { promisify } = require('util')
// 2026 修正：限制上傳圖片大小（2MB），避免塞爆暫存資料夾
const upload = multer({ dest: 'tmp_uploads/', limits: { fileSize: 2 * 1024 * 1024 } })

// 2026 修正：共用的 DB 錯誤處理，原本 promise 鏈都沒有 .catch，DB 出錯時請求會永遠卡住
const dbError = res => err => {
    console.error('[getCoupon]', err)
    if (!res.headersSent) res.status(500).json({ success: false, error: '資料庫錯誤，請稍後再試' })
}

// 2026 修正：業務規則錯誤（領券、新增券的檢查），回傳 400 與中文訊息
class CouponError extends Error {}

// 2026 修正：嚴格的整數轉換，'12abc'、'1.5'、空字串都視為無效（NaN）
const toInt = v => {
    const s = String(v === undefined || v === null ? '' : v).trim()
    return /^-?\d+$/.test(s) ? Number(s) : NaN
}

// 2026 修正：日期欄位格式化，'0000-00-00'（尚未使用）等無效日期回傳空字串，不再顯示 Invalid date
const fmDate = v => {
    const m = moment(v, fm, true)
    return m.isValid() ? m.format(fm) : ''
}

// 2026 修正：交易包裝（寫法同 checkout.js），領券／新增券需要多句 SQL 一起成功或一起失敗
async function withTransaction(work) {
    const conn = await promisify(db.getConnection.bind(db))()
    const q = promisify(conn.query.bind(conn))
    try {
        await promisify(conn.beginTransaction.bind(conn))()
        const result = await work(q)
        await promisify(conn.commit.bind(conn))()
        return result
    } catch (err) {
        await promisify(conn.rollback.bind(conn))().catch(() => {})
        throw err
    } finally {
        conn.release()
    }
}

// 2026 修正：依日期算出狀態的 SQL 片段（未開始／進行中／已結束），以資料庫時間（+08:00）為準
const statusCase = (startCol, dueCol) =>
    "CASE WHEN " + startCol + " > CURRENT_DATE THEN '未開始' WHEN " + dueCol + " < CURRENT_DATE THEN '已結束' ELSE '進行中' END"


// SELECT *  ,(SELECT COUNT(*) FROM `coupon_item` WHERE `cpi_cp_id`=`cp_id`) AS `cp_getedCount` FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE `cp_id` NOT IN (SELECT `cpi_cp_id` FROM `coupon_item` WHERE `cpi_mb_id` = 6)

//會員id
router.post('/',(req,res)=>{

    

    const sqlTotalMember = 'SELECT COUNT(*) AS `cp_total` FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE `cp_id` NOT IN (SELECT `cpi_cp_id` FROM `coupon_item` WHERE `cpi_mb_id` = ?) AND `cp_start` <= CURRENT_DATE  AND `cp_due` >= CURRENT_DATE AND `cp_countdown` = 0'

    const sqlTotalNoMember = 'SELECT COUNT(*) AS `cp_total` FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE  `cp_start` <= CURRENT_DATE  AND `cp_due` >= CURRENT_DATE AND `cp_countdown` = 0'


    const sqlMember = 'SELECT *   FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE `cp_id` NOT IN (SELECT `cpi_cp_id` FROM `coupon_item` WHERE `cpi_mb_id` = ?) AND `cp_start` <= CURRENT_DATE  AND `cp_due` >= CURRENT_DATE AND `cp_countdown` = 0  ORDER BY `cp_created_at` DESC  LIMIT ?,?'

    const sqlNoMember = 'SELECT *  FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE  `cp_start` <= CURRENT_DATE  AND `cp_due` >= CURRENT_DATE AND `cp_countdown` = 0  ORDER BY `cp_created_at` DESC  LIMIT ?,?'

    // 2026 修正：page 轉成非負整數，避免字串或負數進到 LIMIT 造成 SQL 錯誤
    const page = toInt(req.body.page) > 0 ? toInt(req.body.page) : 0
    let start = null
    let end = null
    if(page === 0){
        start = 0
        end = 10
    }else{
        start = page
        end = 6
    }

    // 2026 修正：攤平 promise 鏈並加上 .catch，DB 出錯時回 JSON 錯誤而不是卡住
    let total = null
    if(req.body.mb_id){
        db.queryAsync(sqlTotalMember,[req.body.mb_id])
        .then(r=>{
            total = r
            return db.queryAsync(sqlMember,[req.body.mb_id,start,end])
        })
        .then(r=>{
            r.forEach(e => {
                e.cp_start = fmDate(e.cp_start)
                e.cp_due = fmDate(e.cp_due)
            })
            res.json({total,couponData:r})
        })
        .catch(dbError(res))
    }else{
        db.queryAsync(sqlTotalNoMember)
        .then(r=>{
            total = r
            return db.queryAsync(sqlNoMember,[start,end])
        })
        .then(r=>{
            r.forEach(e => {
                e.cp_start = fmDate(e.cp_start)
                e.cp_due = fmDate(e.cp_due)
            })
            res.json({total,couponData:r})
        })
        .catch(dbError(res))
    }

})

// 2026 修正：限時券輪播改成「每 2 張一組、依小時輪流」，任意張數（0、1、n 張）都能運作；
// 原本寫死回傳 [0][1] 或 [2][3]，限時券不足 4 張時會回傳 null，前端讀 null.geted 直接壞掉
const COUNTDOWN_PAGE_SIZE = 2
const sqlCountdownCoupon = 'SELECT *  FROM `coupon` INNER JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` WHERE  `cp_start` <= CURRENT_DATE  AND `cp_due` >= CURRENT_DATE  AND `cp_countdown` = 1  ORDER BY `cp_vendor` ASC, `cp_id` ASC '
const pickCountdownPage = list => {
    const pages = Math.ceil(list.length / COUNTDOWN_PAGE_SIZE)
    if (pages === 0) return []
    const page = moment().hour() % pages
    return list.slice(page * COUNTDOWN_PAGE_SIZE, (page + 1) * COUNTDOWN_PAGE_SIZE)
}

router.post('/countdownCoupon',(req,res)=>{
    // console.log('req.body.mb_id',req.body.mb_id)

    let countdownCoupon = null

    // 2026 修正：攤平 promise 鏈、加 .catch；只回傳這個小時輪到的那一組
    db.queryAsync(sqlCountdownCoupon)
    .then(r=>{
        countdownCoupon = pickCountdownPage(r)
        if(!req.body.mb_id) return []
        const sql = 'SELECT `cpi_cp_id` FROM `coupon_item` WHERE `cpi_mb_id` = ? AND `cpi_cp_id` IN (SELECT `cp_id` FROM `coupon` WHERE `cp_countdown` = 1)'
        return db.queryAsync(sql,[req.body.mb_id])
    })
    .then(r=>{
        const arr = r.map(e=>e.cpi_cp_id)
        countdownCoupon.forEach(e=>{
            e.cp_start = fmDate(e.cp_start)
            e.cp_due = fmDate(e.cp_due)
            if (arr.indexOf(e.cp_id) > -1 ) {
                e.geted = true
            }
        })
        res.json(countdownCoupon)
    })
    .catch(dbError(res))
})

//cp_id 會員id 
// 2026 修正：領券改在伺服器端檢查（交易＋鎖住券的那一列避免同時領取超發）：
// 會員存在、券存在、在 cp_start～cp_due 期間內、限時券須是這個小時輪到的、未超過發放張數 cp_count、同一會員不能重複領取；
// 回傳 {success, error}
router.post('/geted',(req,res)=>{
    // console.log('45456',req.body.mb_id)
    const cp_id = toInt(req.body.cp_id)
    const mb_id = toInt(req.body.mb_id)
    if(!(mb_id > 0)) return res.status(400).json({success:false,error:'請先登入'})
    if(!(cp_id > 0)) return res.status(400).json({success:false,error:'優惠券不存在'})

    const sqlmbGet = 'INSERT INTO `coupon_item`( `cpi_cp_id`, `cpi_mb_id`, `cpi_use`) VALUES (?,?,0)'
    const sqlcpCount = 'UPDATE `coupon` SET `cp_getedCount`= `cp_getedCount`  + 1 WHERE `cp_id` = ?'

    withTransaction(async q => {
        const member = await q('SELECT `ID` FROM `member` WHERE `ID` = ?', [mb_id])
        if(member.length === 0) throw new CouponError('會員不存在，請重新登入')

        const found = await q('SELECT `cp_id`,`cp_count`,`cp_getedCount`,`cp_countdown`,(`cp_start` <= CURRENT_DATE) AS `started`,(`cp_due` >= CURRENT_DATE) AS `notEnded` FROM `coupon` WHERE `cp_id` = ? FOR UPDATE', [cp_id])
        if(found.length === 0) throw new CouponError('優惠券不存在')
        const cp = found[0]
        if(!Number(cp.started)) throw new CouponError('這張優惠券尚未開放領取')
        if(!Number(cp.notEnded)) throw new CouponError('這張優惠券已過期')
        if(cp.cp_countdown === 1){
            const nowList = pickCountdownPage(await q(sqlCountdownCoupon))
            if(!nowList.some(e=>e.cp_id === cp_id)) throw new CouponError('這張限時優惠券目前不在領取時段')
        }
        if(cp.cp_getedCount >= cp.cp_count) throw new CouponError('這張優惠券已發放完畢')

        const geted = await q('SELECT `cpi_id` FROM `coupon_item` WHERE `cpi_cp_id` = ? AND `cpi_mb_id` = ? LIMIT 1', [cp_id, mb_id])
        if(geted.length > 0) throw new CouponError('您已經領取過這張優惠券')

        const r = await q(sqlmbGet,[cp_id,mb_id])
        await q(sqlcpCount,[cp_id])
        return r.insertId
    })
    .then(cpi_id=>res.json({success:true,error:null,cpi_id}))
    .catch(err=>{
        if(err instanceof CouponError) return res.status(400).json({success:false,error:err.message})
        dbError(res)(err)
    })
})

// 2026 修正：會員優惠券改成回傳全部已領取的券（含已過期），並由伺服器依日期算好 cpi_status，
// 前端的「可使用／已使用／已過期」分頁才分得正確；原本只撈 cp_due >= 今天，已過期的永遠看不到。
// 另外明確列出 coupon_rule 欄位，避免 SELECT * 時 coupon_rule 的 created_at／updates_at 蓋掉前面同名欄位
router.post('/memberCoupon',(req,res)=>{
    const sql = "SELECT `coupon_item`.*, `coupon`.*, `cpr_id`, `cpr_object`, `cpr_rule`, `cpr_ruleNum`, `cpr_discount`, `cpr_discountNum`, " +
        "CASE WHEN `cpi_use` = 1 THEN 'used' WHEN `cp_due` < CURRENT_DATE THEN 'expired' WHEN `cp_start` > CURRENT_DATE THEN 'notStarted' ELSE 'usable' END AS `cpi_status` " +
        'FROM `coupon_item` INNER JOIN `coupon` ON `cpi_cp_id` = `cp_id` INNER JOIN `coupon_rule` ON `cp_rule` = `cpr_id` WHERE `cpi_mb_id` = ? ORDER BY `cp_due` ASC'
    db.queryAsync(sql,[req.body.mb_id])
    .then(r=>{
        r.forEach(e => {
            e.cp_start = fmDate(e.cp_start)
            e.cp_due = fmDate(e.cp_due)
            e.cpi_useDate = fmDate(e.cpi_useDate)
        });
        res.json(r)
    })
    .catch(dbError(res))
})

// 2026 修正：購物車可選的券也要檢查 cp_start（尚未開始的券不列出），並加 .catch
router.post('/memberCouponForCart',(req,res)=>{
    const sql = 'SELECT * FROM `coupon_item` INNER JOIN `coupon` ON `cpi_cp_id` = `cp_id` INNER JOIN `coupon_rule` ON `cp_rule` = `cpr_id` WHERE `cpi_mb_id` = ? AND `cp_start` <= CURRENT_DATE AND `cp_due` >= CURRENT_DATE AND `cpi_use` = 0'
    db.queryAsync(sql,[req.body.mb_id])
    .then(r=>{
        r.forEach(e => {
            e.cp_start = fmDate(e.cp_start)
            e.cp_due = fmDate(e.cp_due)
            e.cpi_useDate = fmDate(e.cpi_useDate)
        });
        res.json(r)
    })
    .catch(dbError(res))
})


//新增優惠券
// 2026 修正：後台新增優惠券改成先驗證所有欄位再寫入：
//   object 0~5、rule 0/1/2（1 要 rule_pic_num 件數、2 要 rule_cash_num 金額，都需正整數）、
//   discount 0＝打折（discount_p_num 10~99，例 85＝85折）／1＝折現金（discount_cash_num > 0）、
//   count 發放張數 > 0、start／due 為 YYYY-MM-DD 且 start <= due；
//   圖片（cp_img，選填）只收 jpg/png/gif、2MB 以內，搬到 public/img/vendors（前端用 /img/vendors/ 顯示），沒上傳就用預設 ccc.jpg；
//   coupon_rule 與 coupon 在同一個交易裡寫入，並回填 cpr_cp_id；回傳 {success, error}
const IMG_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' }
const VENDOR_IMG_DIR = path.join(__dirname, '..', 'public', 'img', 'vendors')
const removeFile = p => p && fs.unlink(p, () => {})

function validateCoupon(b){
    const errors = []
    const object = toInt(b.object)
    if(!(object >= 0 && object <= 5)) errors.push('適用對象 object 需為 0~5')

    const rule = toInt(b.rule)
    let rule_num = 0
    if(rule === 0){
        rule_num = 0
    }else if(rule === 1){
        rule_num = toInt(b.rule_pic_num)
        if(!(rule_num >= 1)) errors.push('滿件數 rule_pic_num 需為正整數')
    }else if(rule === 2){
        rule_num = toInt(b.rule_cash_num)
        if(!(rule_num >= 1)) errors.push('滿額 rule_cash_num 需為正整數')
    }else{
        errors.push('使用條件 rule 需為 0（無門檻）、1（滿件）或 2（滿額）')
    }

    const discount = toInt(b.discount)
    let discount_num = null
    if(discount === 0){
        discount_num = toInt(b.discount_p_num)
        if(!(discount_num >= 10 && discount_num <= 99)) errors.push('折數 discount_p_num 需為 10~99 的整數（例：85 代表 85 折）')
    }else if(discount === 1){
        discount_num = toInt(b.discount_cash_num)
        if(!(discount_num >= 1)) errors.push('折抵金額 discount_cash_num 需為正整數')
    }else{
        errors.push('折扣方式 discount 需為 0（打折）或 1（折現金）')
    }

    const count = toInt(b.count)
    if(!(count >= 1)) errors.push('發放張數 count 需為正整數')

    const start = moment(b.start, fm, true)
    const due = moment(b.due, fm, true)
    if(!start.isValid()) errors.push('開始日期 start 格式需為 YYYY-MM-DD')
    if(!due.isValid()) errors.push('結束日期 due 格式需為 YYYY-MM-DD')
    if(start.isValid() && due.isValid() && start.isAfter(due)) errors.push('開始日期不可晚於結束日期')

    return { errors, values: { object, rule, rule_num, discount, discount_num, count, start: start.format(fm), due: due.format(fm) } }
}

// 2026 修正：multer 的錯誤（例如檔案超過 2MB）也回 JSON，而不是丟出 HTML 錯誤頁
const uploadCouponImg = (req, res, next) => upload.single('cp_img')(req, res, err => {
    if(err) return res.status(400).json({ success: false, error: '圖片上傳失敗：' + err.message })
    next()
})

// router.post('/addCoupon', upload.single('cp_img'), (req, res) => {
router.post('/addCoupon',uploadCouponImg, (req, res) => {

    const tmpPath = req.file ? req.file.path : null
    const { errors, values } = validateCoupon(req.body || {})
    if(req.file && !IMG_EXT[req.file.mimetype]) errors.push('圖片只接受 jpg、png、gif')
    if(errors.length){
        removeFile(tmpPath)
        return res.status(400).json({ success: false, error: errors.join('；'), errors })
    }

    //設定圖片：有上傳就搬到 public/img/vendors，檔名用時間戳記＋副檔名（依 mimetype，不信任原始檔名）
    let cp_img = 'ccc.jpg'
    let savedPath = null
    if(req.file){
        cp_img = moment(new Date()).format(fm2) + '_' + Math.random().toString(36).slice(2, 8) + '.' + IMG_EXT[req.file.mimetype]
        savedPath = path.join(VENDOR_IMG_DIR, cp_img)
    }

    const sqlForRule = 'INSERT INTO `coupon_rule`( `cpr_cp_id`, `cpr_object`, `cpr_rule`, `cpr_ruleNum`, `cpr_discount`, `cpr_discountNum`) VALUES (0,?,?,?,?,?)'
    const sqlForCoupon ='INSERT INTO `coupon` (`cp_vid`,`cp_vendor`,`cp_count`, `cp_start`, `cp_due`, `cp_img`, `cp_rule`, `cp_countdown`, `cp_getedCount`, `cp_useCount`) VALUES (?,?,?,?,?,?,?,0,0,0)'

    const moveImg = () => savedPath ? promisify(fs.rename)(tmpPath, savedPath) : Promise.resolve()

    moveImg()
    .then(() => withTransaction(async q => {
        const rule = await q(sqlForRule, [values.object, values.rule, values.rule_num, values.discount, values.discount_num])
        const coupon = await q(sqlForCoupon, [89, 'TRIPLEC', values.count, values.start, values.due, cp_img, rule.insertId])
        await q('UPDATE `coupon_rule` SET `cpr_cp_id` = ? WHERE `cpr_id` = ?', [coupon.insertId, rule.insertId])
        return coupon.insertId
    }))
    .then(cp_id => res.json({ success: true, error: null, cp_id, cp_img }))
    .catch(err => {
        removeFile(tmpPath)
        removeFile(savedPath)
        dbError(res)(err)
    })
})


//廣告
router.get('/adData',(req,res)=>{

    const sqlForAd = 'SELECT * FROM `plan` INNER JOIN `ad` ON `plan`.`planId` = `ad`.`adPlanId` INNER JOIN `promotion_group` ON `plan`.`planId` = `promotion_group`.`groupPlanId` WHERE `planStatus` = "上架" '
    db.queryAsync(sqlForAd)
    .then(r=>{
        res.json(r)
    })
    .catch(dbError(res)) // 2026 修正：加 .catch
})


//會員收藏
router.post('/mbLike',(req,res)=>{
    const sql = 'SELECT `collect_id`,`itemId`,`name`,`itemName`,`itemImg`,`itemPrice`,`itemCategoryId`,`itemQty`,`mb_id` FROM `member_collect` INNER JOIN `items` ON `items`.`itemId` = `member_collect`.`p_id` WHERE `mb_id` = ? '
    db.queryAsync(sql,[req.body.mb_id])
    .then(r=>{
        res.json(r)
    })
    .catch(dbError(res)) // 2026 修正：加 .catch
})

//新增會員收藏
// 2026 修正：伺服器端去重 —— 同一會員同一商品已收藏就不再新增（INSERT ... SELECT ... WHERE NOT EXISTS 一句完成，
// 縮小同時送出兩次的空窗）；重複收藏視為成功（冪等），回傳 {success, error, duplicated}
router.post('/addMbLike',(req,res)=>{
    const obj = req.body.obj || {}
    const mb_id = toInt(req.body.mb_id)
    const p_id = toInt(obj.itemId)
    if(!(mb_id > 0)) return res.status(400).json({success:false,error:'請先登入'})
    if(!(p_id > 0)) return res.status(400).json({success:false,error:'商品資料有誤'})

    const sql = 'INSERT INTO `member_collect` ( `mb_id`, `p_id`, `p_category`, `p_vendor`) SELECT ?,?,?,? FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `member_collect` WHERE `mb_id` = ? AND `p_id` = ?)'
    const arr = [mb_id,
                p_id,
                obj.itemCategoryId || '',
                obj.name || '',
                mb_id,
                p_id]
    db.queryAsync(sql,arr)
    .then(r=>{
        res.json({success:true,error:null,duplicated:r.affectedRows === 0})
    })
    .catch(dbError(res))
})

//刪除會員收藏
router.post('/delMbLike',(req,res)=>{
    const sql = 'DELETE FROM `member_collect` WHERE `mb_id` = ? AND `p_id` = ?'
    // 2026 修正：obj 沒帶時不要讓 req.body.obj.itemId 直接丟例外
    db.queryAsync(sql,[req.body.mb_id,(req.body.obj || {}).itemId])
    .then(r=>{
        res.json(r)
    })
    .catch(dbError(res)) // 2026 修正：加 .catch
})

//後臺資料
// 2026 修正：後台優惠券列表改成列出全部優惠券（原本只列進行中的，未開始／已結束的後台看不到），
// 用 LEFT JOIN 讓沒有對應規則的券也會出現；cp_status 依日期算出 未開始／進行中／已結束；
// coupon_rule 欄位明確列出，避免 created_at／updates_at 同名欄位被覆蓋
router.get('/backCouponData',(req,res)=>{

    const sql = 'SELECT `coupon`.*, `cpr_id`, `cpr_object`, `cpr_rule`, `cpr_ruleNum`, `cpr_discount`, `cpr_discountNum`, ' +
        statusCase('`cp_start`', '`cp_due`') + ' AS `cp_status` ' +
        'FROM `coupon` LEFT JOIN `coupon_rule` ON `coupon`.`cp_rule` = `coupon_rule`.`cpr_id` ORDER BY `cp_created_at` DESC '

    db.queryAsync(sql)
    .then(r=>{
        r.forEach(e => {
            e.cp_start = fmDate(e.cp_start)
            e.cp_due = fmDate(e.cp_due)
        })
        res.json(r)
    })
    .catch(dbError(res))
})

// 2026 修正：後台廣告列表改用 LEFT JOIN（沒有廣告素材或分眾設定的方案也會列出），
// 日期欄位統一 YYYY-MM-DD，另外依 planStartTime／planDueTime 算出 planDateStatus（未開始／進行中／已結束）；
// planStatus（上架／下架）仍是後台手動切換的欄位，不受影響
router.get('/backAdData',(req,res)=>{

    const sql = 'SELECT `plan`.*, `ad`.*, `promotion_group`.*, ' +
        statusCase('`planStartTime`', '`planDueTime`') + ' AS `planDateStatus` ' +
        'FROM `plan` LEFT JOIN `ad` ON `plan`.`planId` = `ad`.`adPlanId` LEFT JOIN `promotion_group` ON `plan`.`planId` = `promotion_group`.`groupPlanId` ORDER BY `planId` ASC '
    db.queryAsync(sql)
    .then(r=>{
        r.forEach(e => {
            e.planStartTime = fmDate(e.planStartTime)
            e.planDueTime = fmDate(e.planDueTime)
        })
        res.json(r)
    })
    .catch(dbError(res))
})


// 2026 修正：只接受 上架／下架 兩種狀態與有效的 planId，回傳 {success, error}
router.post('/backAdSetState',(req,res)=>{

    const planId = toInt(req.body.planId)
    if(['上架','下架'].indexOf(req.body.planStatus) === -1) return res.status(400).json({success:false,error:'planStatus 只能是 上架 或 下架'})
    if(!(planId > 0)) return res.status(400).json({success:false,error:'planId 有誤'})

    const sql = 'UPDATE `plan` SET `planStatus` = ? WHERE `planId` = ?'
    db.queryAsync(sql,[req.body.planStatus,planId])
    .then(r=>{
        if(r.affectedRows === 0) return res.status(404).json({success:false,error:'找不到這個廣告方案'})
        res.json({success:true,error:null,affectedRows:r.affectedRows})
    })
    .catch(dbError(res))
})


// INSERT INTO `coupon`( `cp_vid`, `cp_vendor`, `cp_count` ,`cp_img`, `cp_start`, `cp_due`) VALUES 
// (73,'AFAMIC 艾法',100,'AFAMIC 艾法.jpg',2020-03-11,2020-04-2),
// (79,'GOLiFE',130,'GOLiFE.png',2020-03-09,2020-04-20),
// (81,'HTR',120,'HTR.jpg',2020-03-19,2020-04-10),
// (82,'JLab',80,'JLab.jpg',2020-03-15,2020-04-10),
// (83,'Plantronics繽特力',100,'Plantronics繽特力.jpg',2020-03-19,2020-04-30),
// (85,'Holy Stone',100,'Holy Stone.png',2020-03-19,2020-04-10),
// (86,'JOBY ',150,'JOBY.jpg',2020-03-19,2020-04-10),
// (87,'Jenova 吉尼佛',100,'Jenova 吉尼佛.jpg',2020-03-15,2020-04-10),
// (88,'Incase',100,'Incase.jpg',2020-03-19,2020-04-10)

// INSERT INTO `coupon_rule`( `cpr_object`, `cpr_rule`, `cpr_ruleNum`, `cpr_discount`, `cpr_discountNum`) VALUES 
// (1,2,15000,0,90),
// (1,0,0,1,3000),
// (4,1,3,0,86),
// (2,1,2,1,5000),
// (2,0,0,0,77),
// (3,2,20000,1,4000),
// (4,1,3,1,3000),
// (4,0,0,0,95),
// (4,2,10000,1,3500),


module.exports = router