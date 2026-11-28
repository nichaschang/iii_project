const express = require('express');
const router = express.Router();
// const fs = require('fs');
// const multer = require('multer');
// const upload = multer({dest: './biki/tmp-editor-imgs'});
// const { v4: uuidv4 } = require('uuid');
const db = require('./db_connect')
// const moment = require("moment-timezone");
// moment.locale('zh-tw'); //設置中文


router.get('/search', (req, res)=>{

    // 2026 修正：沒有 key 或只有空白時回空陣列，避免 undefined.replace 造成 500
    let key = req.query.key || ''
    if(!key.trim()) return res.json([])
    let keyarr= key.replace(/\s+/g, ' ').trim().split(' ')
    console.log(keyarr)
    
    let selectArr = [
        '`itemId`', 
        '`name`', 
        '`itemName`', 
        '`itemImg`', 
        '`itemDescription`', 
        '`itemPrice`', 
        '`itemCategoryId`'
    ]

    let queryArr = [
        '`name`', 
        '`itemName`', 
        '`itemDescription`', 
        '`itemCategoryId`'
    ]

    let likeStr = ``;
    // 2026 修正：關鍵字改用參數化查詢（?），避免含 ' % 等字元時 SQL 錯誤或被注入
    let params = [];

    // keyarr.forEach((elm, idx)=>{
    //     queryArr.forEach((e, i)=>{
    //         if(idx === keyarr.length -1 && i === queryArr.length -1){
    //             likeStr += `${e} LIKE '%${elm}' OR ${e} LIKE '${elm}%' OR ${e} LIKE '%${elm}%'`
    //         }else{
    //             likeStr += `${e} LIKE '%${elm}' OR ${e} LIKE '${elm}%' OR ${e} LIKE '%${elm}%' OR `
    //         }
    //     })
    // })

    keyarr.forEach((elm, idx)=>{
        likeStr += `(`
        queryArr.forEach((e, i)=>{
            // 2026 修正：'%x%' 已涵蓋前綴／後綴比對，一個欄位一個 LIKE ? 即可
            params.push(`%${elm}%`)
            if(i === queryArr.length -1){
                likeStr += `${e} LIKE ?`
            }else{
                likeStr += `${e} LIKE ? OR `
            }
        })
        if(idx === keyarr.length -1 ){
            likeStr += `)`
        }else{
            likeStr += `) AND `
        }
    })

    let sql = `SELECT ${selectArr.join(' ,')} FROM \`items\` WHERE ${likeStr}`;

    // console.log(sql)
    // return;

    db.queryAsync(sql, params)
    .then(r=>{
        res.json(r)
        // console.log(r)
    })
    .catch(err=>{
        res.json(err)
        console.log(err)
    })
})

// 2026 修正：首頁精選商品改由資料庫取得（名稱、品牌、價格、圖片、連結一致），依傳入 ids 順序回傳
router.get('/featured', (req, res)=>{
    let ids = String(req.query.ids || '').split(',').map(v=>parseInt(v, 10)).filter(v=>v > 0).slice(0, 20)
    if(ids.length === 0) return res.json([])
    let sql = 'SELECT `itemId`, `name`, `itemName`, `itemImg`, `itemPrice`, `itemQty`, `itemCategoryId` FROM `items` WHERE `itemId` IN (?)'
    db.queryAsync(sql, [ids])
    .then(r=>{
        res.json(ids.map(id=>r.find(v=>v.itemId === id)).filter(Boolean))
    })
    .catch(err=>{
        console.log(err)
        res.status(500).json([])
    })
})

module.exports = router;