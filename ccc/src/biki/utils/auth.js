import Swal from 'sweetalert2/dist/sweetalert2'

// 2026 修正：後端未登入會回 401，這裡統一判斷並導向登入頁

// axios 的錯誤物件是否為 401
export const isUnauthorized = err => !!(err && err.response && err.response.status === 401)

// 判斷內容是否為空（draft.js raw：只有空白文字、沒有圖片就算空）
export const hasEditorText = raw => {
    if(!raw || !Array.isArray(raw.blocks)) return false
    return raw.blocks.some(b => b.type === 'atomic' || (b.text && b.text.trim().length))
}

// 摘要：以「字元」為單位截斷（Array.from 避免把 emoji 等字切成亂碼）
export const summary = (raw, max) => {
    let blocks = []
    try{
        blocks = (typeof raw === 'string' ? JSON.parse(raw) : raw).blocks || []
    }catch(e){
        blocks = []
    }
    const chars = Array.from(blocks.map(b => b.text || '').join(' ').trim())
    return chars.length > max ? chars.slice(0, max).join('') + '...' : chars.join('')
}

let alerting = false
export const goLogin = history => {
    if(alerting) return
    alerting = true
    Swal.fire({
        icon: 'warning',
        text: '請先登入',
        confirmButtonText: '確定',
        buttonsStyling: false,
        position: 'center',
        customClass: {
            popup: 'bk-swl-popup',
            icon: 'bk-swl-icon',
            content: 'bk-swl-content',
            confirmButton: 'bk-swl-confirm-button',
        }
    })
    .then(()=>{
        alerting = false
        if(history) history.push('/memberlogin')
        else window.location.href = '/memberlogin'
    })
}
