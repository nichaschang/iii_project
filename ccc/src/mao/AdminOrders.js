import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal, Button } from 'react-bootstrap'
import Swal from 'sweetalert2'
import OrderTimeline from './component/OrderTimeline'
import { statusClass, statusText, formatTime, adminGet, adminSetStatus } from '../api/orderStatus'
import './css/OrderInfo.scss' // 商品列樣式（.Mao-cart-item）
import './css/Orderbill.scss' // 資訊區塊與金額摘要（.Mao-bill-info、.Mao-bill-sum）
import './css/AdminOrders.scss'

// 訂單管理（店家端，2026 訂單狀態流程）
// 只有 ADMIN_ACCOUNTS 列出的帳號能使用；可依狀態篩選、搜尋，並把訂單標記為已出貨、已送達或取消。
const TABS = [
  ['', '全部', 'all'],
  ['訂單處理中', '處理中', '訂單處理中'],
  ['已出貨', '已出貨', '已出貨'],
  ['已送達', '已送達', '已送達'],
  ['已取消', '已取消', '已取消'],
  ['退貨完成', '退貨完成', '退貨完成'],
]
// 店家操作按鈕
const MOVE_LABEL = { 已出貨: '標記已出貨', 已送達: '標記已送達', 已取消: '取消訂單' }
const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')

function AdminOrders() {
  const [access, setAccess] = useState('checking') // checking | login | denied | ok
  const [status, setStatus] = useState('')
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [list, setList] = useState({ data: [], meta: null, loading: true, error: '' })
  const [detail, setDetail] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminGet('/me')
      .then(r => setAccess(!r.data.loggedIn ? 'login' : r.data.isAdmin ? 'ok' : 'denied'))
      .catch(() => setAccess('denied'))
  }, [])

  // 搜尋框停止輸入 300ms 後才查詢
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(keyword.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [keyword])

  const load = () => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (query) params.set('q', query)
    params.set('page', page)
    setList(l => ({ ...l, loading: true, error: '' }))
    return adminGet(`/orders?${params}`)
      .then(r => setList({ data: r.data, meta: r.meta, loading: false, error: '' }))
      .catch(err => setList({ data: [], meta: null, loading: false, error: err.message }))
  }

  useEffect(() => {
    if (access === 'ok') load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access, status, query, page])

  const openDetail = orderId => {
    setDetail({ orderId, loading: true })
    adminGet(`/orders/${encodeURIComponent(orderId)}`)
      .then(r => setDetail(r.data))
      .catch(err => setDetail({ orderId, error: err.message }))
  }

  const move = async (orderId, to) => {
    const isCancel = to === '已取消'
    const res = await Swal.fire({
      icon: isCancel ? 'warning' : 'question',
      title: `${MOVE_LABEL[to]}？`,
      text: isCancel ? `${orderId}：取消後庫存與優惠券會退回會員，無法復原。` : orderId,
      input: isCancel ? 'text' : undefined,
      inputPlaceholder: isCancel ? '取消原因（選填，會顯示在訂單歷程）' : undefined,
      showCancelButton: true,
      confirmButtonText: MOVE_LABEL[to],
      cancelButtonText: '返回',
    })
    if (res.dismiss) return // 按「返回」或點視窗外
    setBusy(true)
    try {
      const r = await adminSetStatus(orderId, to, isCancel ? res.value || '店家取消' : null)
      if (detail && detail.orderId === orderId) setDetail(r.data)
      await load()
      Swal.fire({ icon: 'success', title: `已改為「${to}」`, showConfirmButton: false, timer: 1200 })
    } catch (err) {
      Swal.fire({ icon: 'error', title: '無法變更', text: err.message })
      load()
    } finally {
      setBusy(false)
    }
  }

  const moveButtons = (o, size) =>
    (o.adminMoves || []).map(to => (
      <button
        key={to}
        type="button"
        disabled={busy}
        className={`Admin-btn${to === '已取消' ? ' is-danger' : ' is-primary'}${size === 'sm' ? ' is-sm' : ''}`}
        onClick={() => move(o.orderId, to)}
      >
        {MOVE_LABEL[to]}
      </button>
    ))

  if (access === 'checking') return <div className="Admin-page Admin-notice">確認權限中…</div>
  if (access === 'login')
    return (
      <div className="Admin-page Admin-notice">
        <h2>請先登入</h2>
        <p>訂單管理需要以管理員帳號登入。</p>
        <Link to="/memberlogin" className="Admin-btn is-primary">
          前往登入
        </Link>
      </div>
    )
  if (access === 'denied')
    return (
      <div className="Admin-page Admin-notice">
        <h2>沒有訂單管理權限</h2>
        <p>這個帳號不是管理員。管理員帳號由伺服器的 ADMIN_ACCOUNTS 設定。</p>
        <Link to="/" className="Admin-btn">
          回首頁
        </Link>
      </div>
    )

  const meta = list.meta
  const counts = (meta && meta.counts) || {}
  return (
    <div className="Admin-page">
      <div className="Admin-head">
        <h2>訂單管理</h2>
        <input
          type="search"
          className="form-control Admin-search"
          placeholder="搜尋訂單編號、姓名或電話"
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
        />
      </div>

      <div className="Admin-tabs" role="tablist">
        {TABS.map(([value, label, countKey]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={status === value}
            className={status === value ? 'is-active' : ''}
            onClick={() => {
              setStatus(value)
              setPage(1)
            }}
          >
            {label}
            <span>{counts[countKey] || 0}</span>
          </button>
        ))}
      </div>

      {list.error ? (
        <div className="Admin-empty">{list.error}</div>
      ) : !list.loading && list.data.length === 0 ? (
        <div className="Admin-empty">沒有符合條件的訂單</div>
      ) : (
        <div className={`Admin-table${list.loading ? ' is-loading' : ''}`}>
          <div className="Admin-row Admin-row-head" aria-hidden="true">
            <span>訂單</span>
            <span>訂購人</span>
            <span>金額</span>
            <span>配送／付款</span>
            <span>狀態</span>
            <span>操作</span>
          </div>
          {list.data.map(o => (
            <div key={o.orderId} className="Admin-row">
              <span className="Admin-cell-order">
                <button type="button" className="Admin-link" onClick={() => openDetail(o.orderId)}>
                  {o.orderId}
                </button>
                <small>{formatTime(o.createdAt)}</small>
              </span>
              <span>
                {o.buyerName}
                <small>{o.mobile}</small>
              </span>
              <span>
                <b>{money(o.payable)}</b>
                <small>{o.itemCount} 件</small>
              </span>
              <span>
                {o.shipping}
                <small>{o.payment}</small>
              </span>
              <span>
                <span className={`Mao-status ${statusClass(o.displayStatus)}`}>{statusText(o.displayStatus)}</span>
              </span>
              <span className="Admin-cell-actions">
                {moveButtons(o, 'sm')}
                <button type="button" className="Admin-btn is-sm" onClick={() => openDetail(o.orderId)}>
                  明細
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <nav className="Admin-pager" aria-label="訂單分頁">
          <button type="button" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
            上一頁
          </button>
          <span>
            第 {meta.page} / {meta.totalPages} 頁・共 {meta.total} 筆
          </span>
          <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => setPage(meta.page + 1)}>
            下一頁
          </button>
        </nav>
      ) : (
        ''
      )}

      <Modal show={!!detail} onHide={() => setDetail(null)} size="lg" centered scrollable>
        <Modal.Header closeButton>
          <Modal.Title className="Admin-modal-title">
            <small>訂單明細</small>
            {detail && detail.orderId}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!detail || detail.loading ? (
            <p>載入中…</p>
          ) : detail.error ? (
            <p>{detail.error}</p>
          ) : (
            <>
              <div className="Admin-modal-meta">
                <span>下單時間　{formatTime(detail.createdAt)}</span>
                <span className={`Mao-status ${statusClass(detail.displayStatus)}`}>{statusText(detail.displayStatus)}</span>
              </div>
              <dl className="Mao-bill-info">
                {[
                  ['訂購人', [detail.buyerName, detail.mobile]],
                  ['配送方式', [detail.shipping, detail.destination]],
                  ['付款方式', [detail.payment]],
                  ['發票', [detail.invoice, detail.taxNo ? `統編 ${detail.taxNo}` : '']],
                ].map(([title, lines]) => (
                  <div key={title} className="Mao-bill-info-box">
                    <dt>{title}</dt>
                    {lines.filter(Boolean).map(line => (
                      <dd key={line}>{line}</dd>
                    ))}
                  </div>
                ))}
              </dl>
              <h6 className="Admin-modal-sub">訂單狀態</h6>
              <OrderTimeline history={detail.history} />
              <h6 className="Admin-modal-sub">商品</h6>
              <ul className="Mao-cart-list">
                {detail.items.map((item, i) => (
                  <li key={`${item.itemId}-${i}`} className="Mao-cart-item">
                    <span className="Mao-cart-item-img">
                      <img src={`/chin-img/images/${item.itemName}/${item.itemImg}`} alt={item.itemName} />
                    </span>
                    <div className="Mao-cart-item-main">
                      <span className="Mao-cart-item-name">{item.itemName}</span>
                      <div className="Mao-cart-item-price">
                        {item.itemPrice} × {item.count}
                      </div>
                    </div>
                    <div className="Mao-cart-item-side">
                      <b className="Mao-cart-item-subtotal">{money(item.lineTotal)}</b>
                    </div>
                  </li>
                ))}
              </ul>
              <dl className="Mao-bill-sum">
                <div>
                  <dt>商品小計</dt>
                  <dd>{money(detail.subtotal)}</dd>
                </div>
                <div>
                  <dt>運費</dt>
                  <dd>{money(detail.shipCost)}</dd>
                </div>
                <div>
                  <dt>折扣</dt>
                  <dd>{detail.discount > 0 ? `-${money(detail.discount)}` : money(0)}</dd>
                </div>
                <div className="Mao-bill-sum-total">
                  <dt>實付金額</dt>
                  <dd>{money(detail.payable)}</dd>
                </div>
              </dl>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          {detail && !detail.loading && !detail.error ? moveButtons(detail) : ''}
          <Button variant="dark" onClick={() => setDetail(null)}>
            關閉
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default AdminOrders
