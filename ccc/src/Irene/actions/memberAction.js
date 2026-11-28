import Swal from 'sweetalert2'

// 2026 修正：會員頁共用的登入判斷。以 localStorage 的 userId 為準（與 Header 同一規則），
// 會員頁還需要 userdata.username；兩者不一致時視為未登入並清掉殘留資料
export const getLoggedInMember = () => {
  const userId = localStorage.getItem('userId')
  let userdata = null
  try {
    userdata = JSON.parse(localStorage.getItem('userdata'))
  } catch (e) {
    userdata = null
  }
  if (userId && userdata && userdata.username) {
    return { userId, username: userdata.username }
  }
  localStorage.removeItem('userdata')
  localStorage.removeItem('userId')
  return null
}

// 2026 修正：伺服器回 401（登入已過期）時，明確請會員重新登入：
// 只有一顆「重新登入」按鈕，清掉瀏覽器裡的登入資料後帶到登入頁；登入成功後回到原本的頁面
const AFTER_LOGIN_KEY = 'afterLogin'
export const askRelogin = async (text = '為了保護你的資料，請重新登入後再繼續') => {
  await Swal.fire({
    icon: 'warning',
    title: '登入已過期，請重新登入',
    text,
    confirmButtonText: '重新登入',
    allowOutsideClick: false,
    allowEscapeKey: false,
  })
  sessionStorage.setItem(AFTER_LOGIN_KEY, window.location.pathname)
  localStorage.removeItem('userdata')
  localStorage.removeItem('userId')
  localStorage.removeItem('cartOwner')
  window.location = '/memberlogin'
}
// 登入成功後要去的頁面：有記下過期前的頁面就回去，否則到會員資料頁
const takeAfterLogin = fallback => {
  const path = sessionStorage.getItem(AFTER_LOGIN_KEY)
  sessionStorage.removeItem(AFTER_LOGIN_KEY)
  return path && path.startsWith('/') && !path.startsWith('//') && path !== '/memberlogin' ? path : fallback
}

export const userRegister = userData => ({
  type: 'USER_REGISTER',
  data: userData,
})
//補:檢查填寫格式
export const userRegisterAsync = (userData, callback) => {
  return async dispatch => {
    const request = new Request('http://localhost:5500/member/insert', {
      method: 'POST',
      credentials: 'include', // 2026 修正：讓伺服器設定登入 session cookie
      body: JSON.stringify(userData),
      headers: new Headers({
        Accept: 'application/json',
        'Content-Type': 'application/json',
      }),
    })

    // 2026 修正：先確認註冊成功，才寫入登入資料並跳轉；失敗時顯示原因，不留下半套登入狀態
    let data
    try {
      const response = await fetch(request)
      data = await response.json()
    } catch (e) {
      Swal.fire({ icon: 'error', title: '註冊失敗', text: '無法連線到伺服器，請稍後再試' })
      return
    }
    if (!data || !data.success || !data.result || !data.result.insertId) {
      Swal.fire({
        icon: 'error',
        title: '註冊失敗',
        text: (data && data.error) || '請稍後再試',
      })
      return
    }

    // 設定資料
    dispatch(userRegister(data))
    callback()
    localStorage.setItem('userdata', JSON.stringify(userData))
    localStorage.setItem('userId', JSON.stringify(data.result.insertId))
    // 2026 Docker 正式版：改用相對路徑，開發版（3000）與正式版（8080）都適用
    window.location = `/memberedit/${userData.username}`
  }
}

//登入
export const userLogin = userData => ({
  type: 'USER_LOGIN',
  data: userData,
})

export const userLoginAsync = (userData, callback) => {
  return async dispatch => {
    // 2026 修正：改呼叫 POST /member/login，由伺服器比對密碼（支援 SHA1 種子資料、擋停用帳號）；
    // 查無帳號、密碼錯誤、帳號停用、連線失敗都用 Swal 顯示明確訊息（原本查無帳號時毫無反應）
    const request = new Request('http://localhost:5500/member/login', {
      method: 'POST',
      credentials: 'include', // 2026 修正：讓伺服器設定登入 session cookie
      body: JSON.stringify({
        username: userData.username,
        password: userData.password,
      }),
      headers: new Headers({
        Accept: 'application/json',
        'Content-Type': 'application/json',
      }),
    })

    let data
    try {
      const response = await fetch(request)
      data = await response.json()
    } catch (e) {
      Swal.fire({ icon: 'error', title: '登入失敗', text: '無法連線到伺服器，請稍後再試' })
      return
    }

    if (!data || !data.success || !data.member) {
      Swal.fire({
        icon: data && data.code === 'BLOCKED' ? 'warning' : 'error',
        title: data && data.code === 'BLOCKED' ? '帳號已停用' : '登入失敗',
        text: (data && data.error) || '請稍後再試',
      })
      return
    }

    // 設定資料
    dispatch(userLogin({ username: data.member.Account }))
    // 2026 修正：localStorage 只存帳號與會員 ID，不再存明碼密碼
    localStorage.setItem('userdata', JSON.stringify({ username: data.member.Account }))
    localStorage.setItem('userId', data.member.ID)
    // 2026 Docker 正式版：改用相對路徑
    window.location = takeAfterLogin(`/memberedit/${data.member.Account}`)
  }
}

//回傳memberId
export const getMember = userData => ({
  type: 'SHOW_MEMBERID',
  data: userData,
})

//member跟server要資料
export const getserverMember = () => {
  const account = localStorage.getItem('userdata')
  const datafromlocalstorage = JSON.parse(account)
  // console.log('account', account)
  return async dispatch => {
    const request = new Request(
      'http://localhost:5500/member/' + datafromlocalstorage.username,
      {
        method: 'GET',
        credentials: 'include',
        headers: new Headers({
          Accept: 'application/json',
          'Content-Type': 'application/json',
        }),
      }
    )
    // console.log('datafromlocalstorage', datafromlocalstorage.username)
    // console.log('userData', userData)
    const res = await fetch(request)
    const data = await res.json()
    console.log('hehehe', data)

    dispatch(getMember(data))
  }
}

//會員資料更新
export const updateMember = userData => ({
  type: 'UPDATE_MEMBERINFO',
  data: userData,
})

export const updateServerMember = val => {
  // const account = localStorage.getItem('userdata')
  // const datafromlocalstorage = JSON.parse(account)
  // console.log('account', account)
  return async dispatch => {
    const request = new Request('http://localhost:5500/member/update', {
      method: 'POST',
      credentials: 'include',
      headers: new Headers({
        Accept: 'application/json',
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(val),
    })
    // console.log('datafromlocalstorage', datafromlocalstorage.username)
    // console.log('userData', userData)
    // 2026 修正：失敗（格式錯誤、找不到會員、連線失敗）也要顯示訊息，原本失敗時畫面毫無反應
    let data
    try {
      const res = await fetch(request)
      data = await res.json()
    } catch (e) {
      Swal.fire({ icon: 'error', title: '更新失敗', text: '無法連線到伺服器，請稍後再試' })
      return false
    }
    dispatch(updateMember(data))
    if (data && data.success) {
      Swal.fire({
        icon: 'success',
        title: '更新成功!',
        timer: 2000,
      })
      return true
    }
    Swal.fire({
      icon: 'error',
      title: '更新失敗',
      text: (data && data.error) || '資料未更新，請稍後再試',
    })
    return false
  }
}

//回傳訂單資料跟server要會員的訂單資料
export const getMemberOrder = userData => ({
  type: 'SHOW_MEMBERORDER',
  data: userData,
})

export const getServerMemberOrder = () => {
  // 2026 修正：改用 GET /member/orders，會員由伺服器的登入狀態決定（不再把會員編號放在網址）
  return async dispatch => {
    try {
      const res = await fetch('http://localhost:5500/member/orders', {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
      const data = await res.json().catch(() => null)
      if (res.status === 401) {
        dispatch(getMemberOrder([]))
        return askRelogin('重新登入後就能查看交易紀錄')
      }
      dispatch(getMemberOrder(Array.isArray(data) ? data : []))
    } catch (e) {
      Swal.fire({ icon: 'error', title: '無法連線到伺服器', text: '請稍後再試' })
      dispatch(getMemberOrder([]))
    }
  }
}
