import React from 'react'
import { withRouter } from 'react-router'
import '../css/MaoAD.scss'

// 購物流程步驟條：1 加入購物車 → 2 填寫寄送資料 → 3 送出訂單
// 2026 修正：原本固定寬度（手機上撐破版面、文字直排），且用完整路徑比對，
// 「送出訂單」頁的路徑帶訂單編號（/Orderbill/xxx）時永遠不會亮；改成由 step 指定或用路徑開頭判斷
const STEPS = [
  { label: '加入購物車', path: '/member/ShopCartList' },
  { label: '填寫寄送資料', path: '/OrderInfo' },
  { label: '送出訂單', path: '/Orderbill' },
]

function MaoAD(props) {
  const fromPath = STEPS.findIndex(s => props.location.pathname.startsWith(s.path)) + 1
  const current = props.step || fromPath || 1
  return (
    <ol className="Mao-steps" aria-label="購物流程">
      {STEPS.map((s, i) => {
        const n = i + 1
        const state = n < current ? 'is-done' : n === current ? 'is-current' : ''
        return (
          <li key={s.path} className={`Mao-step ${state}`} aria-current={n === current ? 'step' : undefined}>
            <span className="Mao-step-circle">{n}</span>
            <span className="Mao-step-label">{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
export default withRouter(MaoAD)
