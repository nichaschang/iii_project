import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import '../I_css/MemberEdit.scss'
import '../I_css/MemberSidebar.scss'
import { FiUser, FiFileText, FiHeart, FiTag, FiBookOpen, FiChevronDown, FiClipboard } from 'react-icons/fi'
import { adminGet } from '../../api/orderStatus'

// 會員中心選單（2026 改寫）
// 原本：手機版抽屜選單的連結沒有網址、頭像是外部假圖、連結裡又包連結（HTML 不合法）；
// 桌機版「編輯」按鈕沒有作用、看不出目前在哪一頁；平板寬度文字斷成兩行。
// 現在：桌機為左側卡片選單（頭像、帳號、目前頁面標示、我的故事可展開）；
// 992px 以下改成內容上方一排可橫向捲動的分頁標籤。

// 2026 修正：專案只準備了會員 32～42 號的頭像，其他會員載入不到圖片時整頁會當掉；
// 找不到圖片時改用預設頭像。
const DEFAULT_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#e5e5e5"/><circle cx="60" cy="46" r="22" fill="#9e9e9e"/><path d="M20 112c4-24 20-36 40-36s36 12 40 36" fill="#9e9e9e"/></svg>'
  )
function avatarSrc(id) {
  try {
    return require(`../irene-img/${id}.png`)
  } catch (e) {
    return DEFAULT_AVATAR
  }
}

const STORY_LINKS = [
  { key: 'stories', label: '已發布故事', href: '/member/stories' },
  { key: 'drafts', label: '草稿', href: '/member/stories/drafts' },
  // 2026：寫故事改在獨立的編輯頁（離開會員中心），不再是會員中心裡的一頁
  { key: 'write', label: '寫新故事', href: '/story-editor/new', external: true },
]

function MemberSidebar() {
  const { pathname } = useLocation()
  let account = {}
  try {
    // 未登入時 userdata 為 null
    account = JSON.parse(localStorage.getItem('userdata')) || {}
  } catch (e) {
    account = {}
  }
  const username = account.username || ''
  const imgid = localStorage.getItem('userId')

  const links = [
    { key: 'profile', label: '基本資料管理', short: '基本資料', href: `/memberedit/${username}`, icon: <FiUser />, exact: true },
    { key: 'orders', label: '交易紀錄', short: '交易紀錄', href: `/memberedit/memberorder/${username}`, match: '/memberedit/memberorder', icon: <FiFileText /> },
    { key: 'likes', label: '我的收藏', short: '我的收藏', href: '/memberedit/ShopCartLike', icon: <FiHeart /> },
    { key: 'coupons', label: '優惠券', short: '優惠券', href: '/memberedit/memberCoupon', icon: <FiTag /> },
  ]
  // 目前頁面：路徑開頭最長相符的項目（基本資料需完全相符，否則所有 /memberedit/ 都會亮）
  const all = [...links, ...STORY_LINKS.filter(s => !s.external).map(s => ({ ...s, match: s.href }))]
  const active = all
    .filter(l =>
      l.exact
        ? decodeURIComponent(pathname).replace(/\/$/, '') === l.href
        : pathname.toLowerCase().startsWith((l.match || l.href).toLowerCase())
    )
    .sort((a, b) => (b.match || b.href).length - (a.match || a.href).length)[0]
  const activeKey = active ? active.key : ''
  const inStories = STORY_LINKS.some(s => s.key === activeKey)
  const [storyOpen, setStoryOpen] = useState(inStories)
  // 2026 訂單狀態流程：管理員多一個「訂單管理」連結（離開會員中心）
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    adminGet('/me')
      .then(r => setIsAdmin(!!r.data.isAdmin))
      .catch(() => setIsAdmin(false))
  }, [])
  // 窄螢幕的分頁標籤：目前頁面的標籤在畫面外時（例如「草稿」），捲到看得到的位置
  const tabsRef = useRef(null)
  useEffect(() => {
    const bar = tabsRef.current
    const current = bar && bar.querySelector('.is-active')
    if (current && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2
    }
  }, [activeKey])

  return (
    <>
      {/* 桌機：左側卡片選單 */}
      <aside className="irene-nav col-lg-3" aria-label="會員中心選單">
        <div className="irene-nav-card">
          <div className="irene-nav-profile">
            <img className="irene-nav-avatar" src={avatarSrc(imgid)} alt="會員頭像" />
            <b>{username || '會員'}</b>
            <a href={`/memberedit/${username}`}>編輯個人資料</a>
          </div>
          <ul className="irene-nav-list">
            {links.map(l => (
              <li key={l.key}>
                <a href={l.href} className={activeKey === l.key ? 'is-active' : ''} aria-current={activeKey === l.key ? 'page' : undefined}>
                  {l.icon}
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={`irene-nav-group${inStories ? ' is-active-group' : ''}`}
                aria-expanded={storyOpen}
                onClick={() => setStoryOpen(!storyOpen)}
              >
                <FiBookOpen />
                我的故事
                <FiChevronDown className={`irene-nav-caret${storyOpen ? ' is-open' : ''}`} />
              </button>
              {storyOpen ? (
                <ul className="irene-nav-sub">
                  {STORY_LINKS.map(s => (
                    <li key={s.key}>
                      <a href={s.href} className={activeKey === s.key ? 'is-active' : ''} aria-current={activeKey === s.key ? 'page' : undefined}>
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                ''
              )}
            </li>
            {isAdmin ? (
              <li className="irene-nav-admin">
                <a href="/admin/orders">
                  <FiClipboard />
                  訂單管理
                </a>
              </li>
            ) : (
              ''
            )}
          </ul>
        </div>
      </aside>

      {/* 992px 以下：內容上方一排分頁標籤 */}
      <nav className="irene-nav-tabs col-12" aria-label="會員中心選單" ref={tabsRef}>
        {[...links.map(l => ({ ...l, label: l.short })), ...STORY_LINKS].map(l => (
          <a key={l.key} href={l.href} className={activeKey === l.key ? 'is-active' : ''} aria-current={activeKey === l.key ? 'page' : undefined}>
            {l.label}
          </a>
        ))}
        {isAdmin ? <a href="/admin/orders">訂單管理</a> : ''}
      </nav>
    </>
  )
}

export default MemberSidebar
