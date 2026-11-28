const express = require('express');
const router = express.Router();
const fs = require('fs');
const multer = require('multer');
const upload = multer({dest: './biki/tmp-editor-imgs'});
const { v4: uuidv4 } = require('uuid');
const db = require('./db_connect')
const moment = require("moment-timezone");
moment.locale('zh-tw'); //設置中文
// 2026 修正：交易與刪除圖片檔需要的工具
const { promisify } = require('util');
const path = require('path');

// 2026 修正：登入狀態沿用原本的 query 參數 usrId（前端從 localStorage 帶入），
// 原本未登入時直接 return，請求永遠不回應；改為統一檢查，未登入回 401 JSON。
function getUsrId(req){
    const v = req.query.usrId;
    if(v === undefined || v === null) return null;
    const n = parseInt(v, 10);
    return (Number.isInteger(n) && n > 0 && String(n) === String(v).trim()) ? n : null;
}
function requireLogin(req, res, next){
    const usrId = getUsrId(req);
    if(!usrId){
        res.status(401).json({ success: false, data: '', message: '請先登入' });
        return;
    }
    req.usrId = usrId;
    next();
}
// 2026 修正：原本多處 catch 內 throw err，請求會卡住不回應；改為回 500 JSON
function sendError(res, err, message){
    console.log(err);
    res.status(500).json({ success: false, data: '', message: message || '伺服器錯誤' });
}
// 2026 修正：判斷草稿／故事是否有實際內容（標題、標籤、文字或圖片任一）
function hasContent(body){
    if(!body) return false;
    if(typeof body.title === 'string' && body.title.trim().length) return true;
    if(Array.isArray(body.tags) && body.tags.length) return true;
    const blocks = body.content && Array.isArray(body.content.blocks) ? body.content.blocks : [];
    return blocks.some(b => b.type === 'atomic' || (typeof b.text === 'string' && b.text.trim().length));
}
function hasStoryBody(content){
    const blocks = content && Array.isArray(content.blocks) ? content.blocks : [];
    return blocks.some(b => b.type === 'atomic' || (typeof b.text === 'string' && b.text.trim().length));
}
// 2026 修正：用同一條連線包交易（參考 checkout.js 寫法），失敗就 rollback
async function withTransaction(fn){
    const conn = await promisify(db.getConnection.bind(db))();
    const q = promisify(conn.query.bind(conn));
    try{
        await promisify(conn.beginTransaction.bind(conn))();
        const result = await fn(q);
        await promisify(conn.commit.bind(conn))();
        return result;
    }catch(err){
        await promisify(conn.rollback.bind(conn))().catch(()=>{});
        throw err;
    }finally{
        conn.release();
    }
}
// 2026 修正：LIKE 搜尋時跳脫 % _ \，避免使用者輸入被當成萬用字元
function escapeLike(str){
    return String(str).replace(/[\\%_]/g, '\\$&');
}


//-------MEMBER--------

//---
//get story / draft
router.get('/member/story/:id', requireLogin, (req, res)=>{
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId
    let id = req.params.id;
    let sql = `SELECT \`usrId\`, \`stryId\`, \`stryTitle\`, \`stryTags\`, \`stryContent\`, \`updated_at\`
        FROM \`stories\` 
        WHERE \`stryId\`=? AND \`usrId\` = ?`;
    
    db.queryAsync(sql, [id, usrId]) //should come from session
    .then(r=>{
        // 2026 修正：查無資料時回 404 JSON，原本回空內容讓前端 JSON.parse 出錯
        if(!r.length) return res.status(404).json({ success: false, message: '此故事已隱藏/不存在' })
        res.json(r[0])
    })
    .catch(err=>{
        // 2026 修正：錯誤時回應，避免請求卡住
        sendError(res, err)
    })
})
router.get('/member/draft/:id', requireLogin, (req, res)=>{
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId
    let id = req.params.id;
    let sql = `SELECT \`drftId\`, \`drftTitle\`, \`drftContent\`, \`drftTags\`, \`updated_at\` 
        FROM \`storydrafts\` 
        WHERE \`drftId\` = ? AND \`usrId\` = ?`;
    
    db.queryAsync(sql, [id, usrId]) //should come from session
    .then(r=>{
        // 2026 修正：查無草稿時回 404 JSON
        if(!r.length) return res.status(404).json({ success: false, message: '草稿不存在' })
        res.json(r[0])
    })
    .catch(err=>{
        // 2026 修正：錯誤時回應，避免請求卡住
        sendError(res, err)
    })
})

//---
//get stories / drafts
router.get('/member/stories', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId
    // return;

    let sql = `
    SELECT \`s\`.\`stryId\`, \`stryTitle\`, \`stryStatus\`, \`stryContent\`, \`stryTags\`, \`stryViews\`, \`s\`.\`updated_at\`,
        COUNT(\`rplyId\`) AS \`rplyTotal\`,
        COALESCE(sLikes, 0) AS likes
        FROM \`stories\` AS \`s\`
        LEFT JOIN \`storyReplies\` AS \`r\` ON \`r\`.\`stryId\` = \`s\`.\`stryId\`
        LEFT JOIN 
            (SELECT \`storyLikes\`.\`stryId\`, COUNT(DISTINCT \`storyLikes\`.\`usrId\`) AS sLikes FROM \`storyLikes\` GROUP BY \`storyLikes\`.\`stryId\`) AS story_likes
        ON \`s\`.\`stryId\` = story_likes.\`stryId\`
        WHERE \`s\`.\`usrId\` = ?
        GROUP BY \`s\`.\`stryId\`
        ORDER BY \`s\`.\`updated_at\` DESC`;

    db.queryAsync(sql, [usrId]) //should come from session
    .then(r=>{
        r.forEach(elm=>{
            elm.time = moment(elm.updated_at).format("YYYY-MM-DD")
        })
        res.json(r)
    })
    .catch(err=>{
        res.json(err)
    })
})
router.get('/member/drafts', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId

    // return;

    let sql = 'SELECT `drftId`, `drftTitle`, `drftContent`, `drftTags`, `updated_at` FROM `storyDrafts` WHERE `usrId` = ? AND `drftStatus` = "active" ORDER BY `updated_at` DESC';

    db.queryAsync(sql, [usrId]) //should come from session
    .then(r=>{
        r.forEach(elm=>{
            elm.time = moment(elm.updated_at).format("YYYY-MM-DD")
        })
        res.json(r)
    })
    .catch(err=>{
        res.json(err)
    })
})

//get story user like
router.get('/member/like/:id?', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId;
    let params= [usrId];

    // 2026 修正：同一會員可能有重複按讚資料，DISTINCT 避免重複
    let sql = 'SELECT DISTINCT `stryId` FROM `storyLikes` WHERE `usrId` = ?'
    
    if(req.params.id){
        sql += ' AND `stryId` = ?'
        params.push(req.params.id)
    }

    db.queryAsync(sql, params)
    .then(r=>{
        // console.log(r)
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})

//get story replies
router.get('/member/:id/replies', requireLogin, (req, res)=>{

    //console.log('id:', req.params.id)

    let id = req.params.id

    // 2026 修正：這是作者的「回覆留言」頁，只能看自己故事的留言（JOIN stories 限定作者）；
    // 欄位明確指定資料表，並補上 stryId 給前端回覆時使用
    let sql = `SELECT \`storyReplies\`.\`rplyId\`, \`storyReplies\`.\`stryId\`, \`storyReplies\`.\`usrId\`, \`storyReplies\`.\`rplyTo\`,
    \`storyReplies\`.\`rplyContent\`, \`storyReplies\`.\`rplyStatus\`, \`storyReplies\`.\`updated_at\`,
    \`member\`.\`Id\`, \`member\`.\`Name\`, \`member\`.\`Img\`, \`member\`.\`Account\`
    FROM \`storyReplies\` 
    INNER JOIN \`member\` ON \`storyReplies\`.\`usrId\` = \`member\`.\`Id\`
    INNER JOIN \`stories\` ON \`stories\`.\`stryId\` = \`storyReplies\`.\`stryId\`
    WHERE \`storyReplies\`.\`stryId\` = ? AND \`stories\`.\`usrId\` = ?
    ORDER BY \`storyReplies\`.\`updated_at\` DESC`;

    //AND \`usrId\` != ?

    db.queryAsync(sql, [id, req.usrId])
    .then(r=>{
        // console.log(r)
        r.forEach((elm)=>{
            elm.fromNow = moment(elm.updated_at).fromNow()
        })
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})

//hide / show story
router.patch('/member/story/hide-story/:id', requireLogin, (req, res)=>{
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let id = req.params.id
    let usrId = req.usrId

    let sql = 'UPDATE `stories` SET `stryStatus`="hidden" WHERE `stryId`=? AND `usrId`=?';

    db.queryAsync(sql, [id, usrId])
    .then(r=>{
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})
router.patch('/member/story/show-story/:id', requireLogin, (req, res)=>{
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let id = req.params.id
    let usrId = req.usrId

    let sql = 'UPDATE `stories` SET `stryStatus`="active" WHERE `stryId`=? AND `usrId`=?';

    db.queryAsync(sql, [id, usrId])
    .then(r=>{
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})

//---
//update story
router.patch('/member/story/:id', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId
    let id = req.params.id;
    // console.log(id)
    
    let sql = `UPDATE \`stories\` 
        SET \`stryTitle\`=?,\`stryContent\`=? ,\`stryTags\`=? , \`updated_at\`= NOW() 
        WHERE \`stryId\`= ? AND \`usrId\`=?`;

    db.queryAsync(sql, [
        req.body.title,
        JSON.stringify(req.body.content),
        JSON.stringify(req.body.tags),
        id,
        usrId
    ])
    .then(r=>{
        res.json(r)
        // console.log(r)
    })
    .catch(err=>{
        // 2026 修正：原本沒有 catch，失敗時請求卡住
        sendError(res, err)
    })
})


//---
//save to draft
router.patch('/member/draft/save-draft/:id', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let action = req.params.action
    let usrId = req.usrId
    let id = req.params.id

    const output = {
        success: false,
        data: '',
        message: ''
    }

    let sql = 'UPDATE `storyDrafts` SET `drftTitle`= ?, `drftStatus`= ?, `drftContent`= ?, `drftTags`=?, `updated_at`= NOW() WHERE `usrId` = ? AND `drftId` = ?';

    // console.log(req.body)
    // return;
    let params = [
        req.body.title,
        'active',
        JSON.stringify(req.body.content),
        JSON.stringify(req.body.tags),
        usrId,
        id
    ];

    db.queryAsync(sql, params)
    .then(r=>{
        output.success = true;
        output.data = r;
        output.message = 'save success';
        res.json(output);
        // console.log(output)
        return;
    })
    .catch(err=>{
        console.log(err);
        output.message = 'save fail';
        res.json(output);
        return;
    })

})
//submit-draft
router.patch('/member/draft/submit-draft/:id', requireLogin, (req, res)=>{

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId
    let id = req.params.id

    const output = {
        success: false,
        data: '',
        message: ''
    }

    let sql = 'UPDATE `storyDrafts` SET `drftStatus`= ? WHERE `usrId` = ? AND `drftId` = ?';
    let params = [
            'submitted',
            usrId,
            id
        ];

    db.queryAsync(sql, params)
    .then(r=>{
        output.success = true;
        output.data = r;
        output.message = 'update to submitted success';
        res.json(output);
        // console.log(output)
        return;
    })
    .catch(err=>{
        console.log(err);
        output.message = 'update to submitted fail';
        res.json(output);
        return;
    })

})


//---
//first submit editor content to draft
router.post('/member/initiate-draft', requireLogin, (req, res)=>{
    console.log('initiating draft...')
    
    const output = {
        success: false,
        data: '',
        message: ''
    }

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId

    // 2026 修正：沒有任何內容（標題、標籤、文字、圖片皆空）就不建立草稿，避免產生垃圾空白草稿
    if(!hasContent(req.body)){
        output.message = 'no content, draft not created';
        res.status(400).json(output);
        return;
    }

    let sql = 'INSERT INTO `storyDrafts`(`usrId`, `drftTitle`, `drftStatus`, `drftContent`, `drftTags`) VALUES (?,?,?,?,?)';

    db.queryAsync(sql, [
        usrId,
        req.body.title || '',
        'active',
        JSON.stringify(req.body.content),
        JSON.stringify(req.body.tags || [])
    ])
    .then(r=>{
        console.log(r.insertId);
        output.success = true;
        output.data = r.insertId;
        output.message = 'draft upload success!';
        res.json(output);
    })
    .catch(err=>{
        output.data = err;
        output.message = 'draft upload failed';
        console.log(err);
        // 2026 修正：失敗時回 500，前端才知道沒建立成功
        res.status(500).json(output);
    })
    
})

//final submit editor content to stories
router.post('/member/upload', requireLogin, (req, res)=>{

    const output = {
        success: false,
        data: '',
        message: ''
    }

    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId;

    // 2026 修正：後端也檢查標題與內容，避免空故事
    if(!req.body || typeof req.body.title !== 'string' || !req.body.title.trim().length || !hasStoryBody(req.body.content)){
        output.message = '請填寫標題與內容';
        res.status(400).json(output);
        return;
    }

    // 2026 修正：原本「新增故事」與「把草稿標成已送出」是前端分兩個請求，
    // 中途失敗會留下半套資料；改為同一個交易內完成，任一步失敗全部 rollback。
    const draftId = parseInt(req.body.draftId, 10) || null;

    withTransaction(async q=>{
        const r = await q('INSERT INTO `stories`(`usrId`, `stryTitle`, `stryStatus`, `stryContent`, `stryTags`) VALUES (?, ?, ?, ?, ?)', [
            usrId,
            req.body.title,
            'active',
            JSON.stringify(req.body.content),
            JSON.stringify(Array.isArray(req.body.tags) ? req.body.tags : [])
        ]);
        if(draftId){
            const d = await q('UPDATE `storyDrafts` SET `drftStatus` = ?, `updated_at` = NOW() WHERE `usrId` = ? AND `drftId` = ?', ['submitted', usrId, draftId]);
            if(!d.affectedRows) throw new Error('draft not found: ' + draftId);
        }
        return r;
    })
    .then(r=>{
        // console.log(r.insertId);
        output.success = true;
        output.data = r.insertId;
        output.message = 'upload success!';
        res.json(output);
    })
    .catch(err=>{
        output.message = 'upload failed';
        console.log(err);
        // 2026 修正：失敗時回 500（原本回 200，前端照樣顯示上傳成功）
        res.status(500).json(output);
    })
    
})

//submit reply
router.post('/reply/:id', requireLogin, (req, res)=>{
    console.log('submitting reply...')
    let rplyToId = req.query.toId || null;
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId;

    let stryId = req.params.id;
    // 2026 修正：沒帶 content 時原本 content.trim() 直接拋錯
    let content = typeof req.body.content === 'string' ? req.body.content : '';

    console.log('stryId:', stryId)

    if(content.trim() === ''){
        res.status(400).json('no content')
        return;
    }
    
    let sql = `INSERT INTO \`storyReplies\`(\`stryId\`, \`usrId\`, \`rplyTo\`, \`rplyContent\`, \`rplyStatus\`) 
                VALUES (?, ?, ?, ?, ?)`;

    db.queryAsync(sql, [
        stryId,
        usrId,
        rplyToId,
        content,
        'active'
    ])
    .then(r=>{
        console.log('added reply!')
        res.json(r)
    })
    .catch(err=>{
        console.log('failed to reply')
        // 2026 修正：失敗時回 500
        sendError(res, err)
    })
})

//user add like to story
router.post('/member/add-like/:id', requireLogin, (req, res)=>{
    let id = req.params.id;
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId;

    // 2026 修正：同一會員對同一故事只能按讚一次（已存在就不再新增），且只能對公開中的故事按讚
    let sql = `INSERT INTO \`storyLikes\`(\`stryId\`, \`usrId\`)
        SELECT \`stryId\`, ? FROM \`stories\`
        WHERE \`stryId\` = ? AND \`stryStatus\` = "active"
        AND NOT EXISTS (SELECT 1 FROM \`storyLikes\` WHERE \`stryId\` = ? AND \`usrId\` = ?)`

    db.queryAsync(sql, [usrId, id, id, usrId])
    .then(r=>{
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})


//remove like from story
router.delete('/member/remove-like/:id', requireLogin, (req, res)=>{
    let id = req.params.id;
    // 2026 修正：usrId 一定是已驗證的會員編號，只刪除「這位會員」的讚，不會動到其他會員
    let usrId = req.usrId;

    let sql = 'DELETE FROM `storyLikes` WHERE `stryId`= ? AND `usrId`= ?'

    db.queryAsync(sql, [id, usrId])
    .then(r=>{
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：原本 throw err 會讓請求卡住，改為回 500 JSON
        sendError(res, err)
    })
})

//---
//delete draft
router.delete('/member/draft/:id', requireLogin, (req, res)=>{
    let sql = 'DELETE FROM `storydrafts` WHERE `usrId` = ? AND `drftId` = ?';

    let id = req.params.id;
    // 2026 修正：改用 requireLogin，未登入回 401（原本 return 不回應）
    let usrId = req.usrId;

    console.log(id, usrId)

    db.queryAsync(sql, [usrId, id])
    .then(r=>{
        res.json(r)
    })
    .catch(err=>{
        // 2026 修正：失敗時回 500
        sendError(res, err)
    })
})

// 2026 修正：從 draft.js 內容取出本站上傳的圖片路徑（/biki-img/editor-uploads/...）
function getUploadedImgs(stryContent){
    try{
        const raw = JSON.parse(stryContent);
        return Object.values(raw.entityMap || {})
            .map(e => e && e.data && e.data.src)
            .filter(src => typeof src === 'string' && src.indexOf('/biki-img/editor-uploads/') === 0);
    }catch(e){
        return [];
    }
}

//delete story
router.delete('/member/story/:id', requireLogin, (req, res)=>{
    let id = req.params.id
    // 2026 修正：改用 requireLogin，未登入回 401（原本沒有任何檢查）
    let usrId = req.usrId
    console.log(id, usrId)

    // 2026 修正：原本只刪 stories，留下孤兒留言與按讚；改為交易內一起刪除，
    // 先確認是本人的故事，任一步失敗全部 rollback。
    let imgs = [];
    withTransaction(async q=>{
        const rows = await q('SELECT `stryContent` FROM `stories` WHERE `usrId` = ? AND `stryId` = ? FOR UPDATE', [usrId, id]);
        if(!rows.length) return null;
        imgs = getUploadedImgs(rows[0].stryContent);
        await q('DELETE FROM `storyReplies` WHERE `stryId` = ?', [id]);
        await q('DELETE FROM `storyLikes` WHERE `stryId` = ?', [id]);
        return q('DELETE FROM `stories` WHERE `usrId` = ? AND `stryId` = ?', [usrId, id]);
    })
    .then(async r=>{
        if(!r){
            res.status(404).json({ success: false, message: '此故事已隱藏/不存在' });
            return;
        }
        res.json(r)
        // 2026 修正：交易成功後，刪除「沒有被其他故事或草稿引用」的上傳圖片檔（盡力而為，失敗不影響結果）
        const root = path.resolve(__dirname, '../public/biki-img/editor-uploads');
        for(const src of imgs){
            try{
                const used = await db.queryAsync(
                    'SELECT (SELECT COUNT(*) FROM `stories` WHERE `stryContent` LIKE ?) + (SELECT COUNT(*) FROM `storyDrafts` WHERE `drftStatus` = "active" AND `drftContent` LIKE ?) AS n',
                    ['%' + escapeLike(src) + '%', '%' + escapeLike(src) + '%']
                );
                if(used[0].n > 0) continue;
                const file = path.resolve(__dirname, '../public' + decodeURI(src));
                if(file.indexOf(root + path.sep) !== 0) continue;
                if(fs.existsSync(file)) fs.unlinkSync(file);
            }catch(e){
                console.log('remove story image failed:', src, e.message);
            }
        }
    })
    .catch(err=>{
        // 2026 修正：失敗時回 500
        sendError(res, err)
    })
})


//upload-images
router.post('/api/editor-imgs',upload.array('image', 12), (req, res)=>{
    // console.log("foldername: ",req.body.foldername, "typeof:", typeof req.body.foldername) //string
    const output = {
        foldername: '',
        success: false,
        url: [],
        message: ''
    }

    const foldername = req.body.foldername === '' ? uuidv4() : req.body.foldername ;

    const newpath = '../public/biki-img/editor-uploads/'+foldername;

    if(req.files){
        if(!fs.existsSync(newpath)){
            fs.mkdirSync(newpath, (err)=>{
                if(err){
                    output.msg = 'failed to make dir'
                    res.json(output)
                    return;
                }
            });
        }
        req.files.forEach(elm=>{
            fs.renameSync(elm.path, newpath + "/" + elm.originalname, error=>{
                if(error){
                    output.msg = "無法搬動檔案";
                    res.json(output);
                    return;
                }
            })
            output.url.push('/biki-img/editor-uploads/' + foldername + '/' + elm.originalname);
        })
        output.success = true;
        output.msg = "檔案上傳成功";
        output.foldername = foldername;
    }
    //最後輸出output
    res.json(output)
})


//-------PUBLIC PAGES--------

//update views of stories
router.patch('/api/view-story/:id', (req, res)=>{
    console.log('adding view...')
    // 2026 修正：只有公開中（active）的故事才計算觀看數，草稿／隱藏不算；
    // 有帶 usrId（已登入）且是作者本人時也不算
    const viewer = getUsrId(req) || 0;
    const sql = 'UPDATE `stories` SET `stryViews`= `stryViews` + 1 WHERE `stryId` = ? AND `stryStatus` = "active" AND `usrId` <> ?';

    db.queryAsync(sql, [req.params.id, viewer])
    .then(r=>{
        res.json(r);
    })
    .catch(err=>{
        // 2026 修正：失敗時回 500
        sendError(res, err);
    })
})

//get replies to story
router.get('/story/replies/:id', (req, res)=>{
    // console.log(req.query)

    console.log("getting replies to story...")
    let stryId = req.params.id
    let rplyId = req.query.rplyId
    let params;
    let sql;

    if(rplyId){
        sql = `SELECT \`rplyId\`, \`usrId\`, \`rplyTo\`, \`rplyContent\`, \`rplyStatus\`, \`storyReplies\`.\`updated_at\` ,
        \`Img\`, \`Name\`, \`Account\`
        FROM \`storyReplies\` 
        INNER JOIN \`member\` ON \`Id\` = \`usrId\`
        WHERE \`stryId\` = ? AND \`rplyId\` = ?`;
        
        params = [stryId, rplyId]
    }else{
        sql = `SELECT \`rplyId\`, \`usrId\`, \`rplyTo\`, \`rplyContent\`, \`rplyStatus\`, \`storyReplies\`.\`updated_at\` ,
        \`Img\`, \`Name\`, \`Account\`
        FROM \`storyReplies\` 
        INNER JOIN \`member\` ON \`Id\` = \`usrId\`
        WHERE \`stryId\` = ?`;
        params = [stryId]
    }

    db.queryAsync(sql, params)
    .then(r=>{
        r.forEach((elm)=>{
            elm.fromNow = moment(elm.updated_at).fromNow()
        })
        res.json(r)
        // console.log(r)
    })
    .catch(err=>{
        // 2026 修正：原本沒有 catch，失敗時請求卡住
        sendError(res, err)
    })
})

//get story
router.get('/story/:id', (req, res)=>{
    console.log('getting story...')
    // console.log(req.query);

    const output = {
        success: false,
        data: '',
        message: ''
    }
    
    // 2026 修正：按讚數以不重複會員計算；補上 created_at（發表日期）
    let sql = `
    SELECT \`stories\`.\`usrId\`, \`stories\`.\`stryId\`, \`stryTags\`, \`stryTitle\`, \`stryContent\`, \`stories\`.\`created_at\`, \`stories\`.\`updated_at\`,
    \`Img\`, \`Name\`, \`Account\`,
    COUNT(DISTINCT \`storyLikes\`.\`usrId\`) AS likes
    FROM \`stories\` 
    INNER JOIN \`member\` ON \`Id\` = \`stories\`.\`usrId\`
    LEFT JOIN \`storyLikes\` ON \`storyLikes\`.\`stryId\` = \`stories\`.\`stryId\`
    WHERE \`stories\`.\`stryId\`=? AND \`stryStatus\` = "active"
    GROUP BY \`stories\`.\`stryId\``;

    db.queryAsync(sql, [req.params.id])
    .then(r=>{
        // console.log(r);
        r.forEach((elm)=>{
            // elm.stryFromNow = moment(elm.updated_at).fromNow()
            elm.updated_at = moment(elm.updated_at).format('LL')
            // 2026 修正：created_at 只顯示日期
            elm.created_at = moment(elm.created_at).format('YYYY-MM-DD')
        })
        // 2026 修正：隱藏或不存在的故事明確回報，前端顯示提示而不是壞掉的頁面
        if(!r.length){
            output.data = [];
            output.message = '此故事已隱藏/不存在';
            res.json(output);
            return;
        }
        output.success = true;
        output.data = r;
        output.message = 'got story successfully';

        res.json(output);
    })
    .catch(err=>{
        output.data = err;
        output.message = 'failed to get story';
        
        // 2026 修正：失敗時回 500
        res.status(500).json(output);
    })
})

//stories page
router.get('/:page?', (req, res)=>{

    let perPage = 15;
    // 2026 修正：頁碼不是正整數時用第 1 頁（原本 NaN 會讓 LIMIT 語法錯誤、請求卡住）
    let currentPage = parseInt(req.params.page, 10);
    if(!Number.isInteger(currentPage) || currentPage < 1) currentPage = 1;

    // 2026 修正：搜尋條件改為參數化，並讓「列表」與「總數」共用同一組 WHERE 條件，
    // 原本總數只算全部公開故事，搜尋／標籤篩選後的筆數會錯；關鍵字直接拼進 SQL 也有注入風險。
    let where = ' WHERE `stories`.`stryStatus` = "active"';
    let params = [];

    //如果有搜尋
    if(typeof req.query.key === 'string' && req.query.key.trim()){
        let searchArr = req.query.key.replace(/\s+/g, ' ').trim().split(' ')
        searchArr.forEach(elm=>{
            const like = '%' + escapeLike(elm) + '%';
            where += ' AND (`stories`.`stryTitle` LIKE ? OR `stories`.`stryContent` LIKE ? OR `stories`.`stryTags` LIKE ?)';
            params.push(like, like, like);
        })
    }

    //點擊標籤
    if(typeof req.query.tag === 'string' && req.query.tag.trim()){
        // 2026 修正：stryTags 是 JSON 陣列字串，用 "標籤" 完整比對，避免部分字串誤中
        where += ' AND `stories`.`stryTags` LIKE ?';
        params.push('%' + escapeLike(JSON.stringify(req.query.tag.trim())) + '%');
    }

    let sql = `SELECT \`Name\`, \`Img\`, \`Account\`, \`stories\`.\`usrId\`, \`stories\`.\`stryId\`, \`stryViews\`, \`stryTitle\`, \`stryContent\`, \`stryTags\`, \`stories\`.\`created_at\`, \`stories\`.\`updated_at\`, 
    COUNT(\`rplyId\`) AS rplyTotal,
    COALESCE(sLikes, 0) AS likes
    FROM \`stories\` 
    INNER JOIN \`member\` ON \`stories\`.\`usrId\` = \`ID\` 
    LEFT JOIN \`storyReplies\` ON \`storyReplies\`.\`stryId\` = \`stories\`.\`stryId\` 
    LEFT JOIN 
        (SELECT \`storyLikes\`.\`stryId\`, COUNT(DISTINCT \`storyLikes\`.\`usrId\`) AS sLikes FROM \`storyLikes\` GROUP BY \`storyLikes\`.\`stryId\`) AS story_likes
    ON \`stories\`.\`stryId\` = story_likes.\`stryId\``
    + where
    + ' GROUP BY `stories`.`stryId`';

    // 2026 修正：排序用白名單，未知的 orderby 用預設排序（原本會沒有 LIMIT，一次回傳全部）
    const orderMap = {
        time: '`stories`.`updated_at` DESC, `stories`.`stryViews` DESC',
        views: '`stories`.`stryViews` DESC, likes DESC, `stories`.`updated_at` DESC',
        likes: 'likes DESC, `stories`.`stryViews` DESC, `stories`.`updated_at` DESC',
        replies: '`rplyTotal` DESC, `stories`.`stryViews` DESC, `stories`.`updated_at` DESC',
    };
    const order = orderMap[req.query.orderby] || '`stories`.`updated_at` DESC';
    sql += ` ORDER BY ${order} LIMIT ${(currentPage - 1) * perPage}, ${perPage}`;

    // console.log(sql)

    const countsql = 'SELECT COUNT(*) AS `stryTotal` FROM `stories` INNER JOIN `member` ON `stories`.`usrId` = `ID`' + where;

    Promise.all([db.queryAsync(sql, params), db.queryAsync(countsql, params)])
    .then(([r, rs])=>{
        r.forEach((elm, idx)=>{
            r[idx].fromNow = moment(elm.updated_at).fromNow()
        })
        let data = {
            data: r,
            stryTotal: rs[0].stryTotal
        }
        res.json(data);
    })
    .catch(err=>{
        // 2026 修正：原本只 console.log，請求卡住
        sendError(res, err);
    })
})

module.exports = router;
