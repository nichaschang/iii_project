const express = require('express');
const db = require(__dirname + '/db_connect');
const router = express.Router();



router.get('/allitems', (req, res)=>{
    let sql='SELECT * FROM `items` ORDER BY RAND() LIMIT 24'
    db.queryAsync(sql)
    .then(r=>{
        return res.json(r)
    })
})

router.get('/watch', (req, res)=>{
    let sql='SELECT * FROM `items` WHERE `itemCategoryId`="穿戴式裝置"'
    db.queryAsync(sql)
    .then(r=>{
        return res.json(r)
    })
})
router.get('/headset', (req, res)=>{
    let sql='SELECT * FROM `items` WHERE `itemCategoryId`="耳機/喇叭"'
    db.queryAsync(sql)
    .then(r=>{
        return res.json(r)
    })
})
router.get('/actioncamera', (req, res)=>{
    let sql='SELECT * FROM `items` WHERE `itemCategoryId`="運動攝影機"'
    db.queryAsync(sql)
    .then(r=>{
        return res.json(r)
    })
})
router.get('/surrounding', (req, res)=>{
    let sql='SELECT * FROM `items` WHERE `itemCategoryId`="周邊"'
    db.queryAsync(sql)
    .then(r=>{
        return res.json(r)
    })
})
router.get('/commidty/:itemId?',(req,res)=>{
    // res.json(req.params);
    // 2026 修正：itemId 必須是正整數，否則直接回 404 與空陣列（前端顯示「找不到商品」）
    if(!/^\d+$/.test(req.params.itemId || '')){
        return res.status(404).json([])
    }
    // 2026 修正：評分改由 useritem 評論平均計算（ratingAvg / ratingCount），不再寫死 5.0
    let sql='SELECT i.*, (SELECT ROUND(AVG(u.`rank`),1) FROM `useritem` u WHERE u.`productId` = i.`itemId`) AS ratingAvg, (SELECT COUNT(*) FROM `useritem` u WHERE u.`productId` = i.`itemId`) AS ratingCount FROM `items` i WHERE i.`itemId` = ?'
    db.queryAsync(sql,[req.params.itemId])
    .then(r=>{
        // 2026 修正：查無商品回 404
        if(r.length === 0) return res.status(404).json([])
        return res.json(r)
    })
    .catch(err=>{
        console.log(err)
        return res.status(500).json([])
    })
})
router.get('/multiple_images/:itemId?',(req,res)=>{
    let sql='SELECT * FROM `multiple_images` WHERE `itemId` = ? ORDER BY `multipleImageId` ASC'
    db.queryAsync(sql,[req.params.itemId])
    .then(r=>{
        return res.json(r)
    })
 })
router.get('/itemhis/:name?',(req,res)=>{
    let sql='SELECT * FROM `items` WHERE `name` = ?'
    db.queryAsync(sql,[req.params.name])
    .then(r=>{
        return res.json(r)
    })
})
router.get('/itemCategoryId/:itemCategoryId?/:headphone?',(req,res)=>{
    let sql='SELECT * FROM `items` WHERE `itemCategoryId` = ?'
    let newParms = req.params.itemCategoryId
    if(req.params.headphone !== undefined){
        newParms = newParms +  '/' + req.params.headphone
    }
    console.log('req.params',req.params)
    db.queryAsync(sql,[newParms])
    .then(r=>{
        return res.json(r)
    })
})
router.get('/users/:itemId?',(req,res)=>{
    // 2026 修正：新評論排前面；DB 錯誤時回空陣列，不讓請求卡住
    let sql='SELECT * FROM `useritem` WHERE `productId` = ? ORDER BY `created_at` DESC, `commentId` DESC'
    db.queryAsync(sql,[req.params.itemId])
    .then(r=>{
        return res.json(r)
    })
    .catch(err=>{
        console.log(err)
        return res.status(500).json([])
    })
})

// 2026 修正：「發表評論」原本不論誰按都只跳出「請購買此產品」，表單也送不出去。
// 改成伺服器檢查：會員存在、買過這件商品、還沒評論過，才可以發表。
async function reviewEligibility(mId, itemId){
    const member = await db.queryAsync('SELECT `ID`, `Account` FROM `member` WHERE `ID` = ?', [mId])
    if(!member.length) return { canReview:false, reason:'NOT_LOGGED_IN', message:'請先登入' }
    const bought = await db.queryAsync('SELECT 1 FROM `orderdetail` WHERE `mId` = ? AND `itemId` = ? LIMIT 1', [mId, String(itemId)])
    if(!bought.length) return { canReview:false, reason:'NOT_PURCHASED', message:'購買此商品後才能發表評論' }
    const reviewed = await db.queryAsync('SELECT 1 FROM `useritem` WHERE `userId` = ? AND `productId` = ? LIMIT 1', [mId, String(itemId)])
    if(reviewed.length) return { canReview:false, reason:'REVIEWED', message:'您已經評論過這件商品' }
    return { canReview:true, reason:'', message:'', account: member[0].Account }
}

router.get('/comment-eligibility', (req,res)=>{
    const mId = parseInt(req.query.mId, 10)
    const itemId = parseInt(req.query.itemId, 10)
    if(!mId) return res.json({ canReview:false, reason:'NOT_LOGGED_IN', message:'請先登入' })
    if(!itemId) return res.status(400).json({ canReview:false, reason:'BAD_ITEM', message:'商品編號錯誤' })
    reviewEligibility(mId, itemId)
    .then(r=>{ delete r.account; return res.json(r) })
    .catch(err=>{
        console.log(err)
        return res.status(500).json({ canReview:false, reason:'ERROR', message:'系統忙碌，請稍後再試' })
    })
})

router.post('/comment', (req,res)=>{
    const mId = parseInt(req.body.mId, 10)
    const itemId = parseInt(req.body.itemId, 10)
    const rank = parseInt(req.body.rank, 10)
    const title = String(req.body.title || '').trim()
    const text = String(req.body.text || '').trim()
    const errors = []
    if(!(rank >= 1 && rank <= 5)) errors.push('請選擇 1～5 顆星')
    if(!title) errors.push('請填寫標題')
    if(title.length > 200) errors.push('標題最多 200 字')
    if(!text) errors.push('請填寫內容')
    if(text.length > 300) errors.push('內容最多 300 字')
    if(!mId) return res.status(401).json({ success:false, error:'請先登入' })
    if(!itemId) return res.status(400).json({ success:false, error:'商品編號錯誤' })
    if(errors.length) return res.status(400).json({ success:false, error:errors.join('、') })
    reviewEligibility(mId, itemId)
    .then(r=>{
        if(!r.canReview) return res.status(403).json({ success:false, error:r.message, reason:r.reason })
        const sql = 'INSERT INTO `useritem`(`productId`, `userId`, `userName`, `rank`, `commentText`, `commentText2`, `img`) VALUES (?,?,?,?,?,?,?)'
        // userName 欄位長度 10；img 留空，前端顯示預設頭像
        return db.queryAsync(sql, [String(itemId), mId, String(r.account).slice(0,10), rank, text, title, ''])
        .then(result=>res.json({ success:true, commentId:result.insertId }))
    })
    .catch(err=>{
        console.log(err)
        return res.status(500).json({ success:false, error:'系統忙碌，請稍後再試' })
    })
})
module.exports = router;