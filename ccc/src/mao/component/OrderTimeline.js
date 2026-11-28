import React from 'react'
import { formatTime, statusClass } from '../../api/orderStatus'
import '../css/OrderStatus.scss'

// 訂單狀態歷程（2026 訂單狀態流程）：每次狀態變更的時間、狀態、操作者與備註（例如退貨原因）
const ACTOR = { member: '會員', admin: '店家', system: '系統' }

function OrderTimeline({ history }) {
  if (!history || !history.length) return null
  return (
    <ol className="Mao-timeline" aria-label="訂單狀態歷程">
      {history.map((h, i) => (
        <li key={i} className={i === history.length - 1 ? 'is-latest' : ''}>
          <span className={`Mao-timeline-dot ${statusClass(h.status)}`} />
          <div>
            <b>{h.note === '訂單成立' ? '訂單成立' : h.status}</b>
            <small>
              {formatTime(h.at)}・{ACTOR[h.actor] || h.actor}
              {h.note && h.note !== '訂單成立' ? `・${h.note}` : ''}
            </small>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default OrderTimeline
