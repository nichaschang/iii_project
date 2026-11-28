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
    let sql='SELECT * FROM `useritem` WHERE `productId` = ?'
    db.queryAsync(sql,[req.params.itemId])
    .then(r=>{
        return res.json(r)
    })
})
module.exports = router;