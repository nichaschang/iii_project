import React, { useState, useEffect } from 'react'
import { withRouter } from 'react-router-dom'
import { Button, Modal } from 'react-bootstrap'

import MemberSidebar from './components/MemberSidebar'
import './I_css/MemberOrder.scss'
import '../mao/css/OrderInfo.scss' // 明細彈窗沿用訂單頁的商品列樣式
import '../mao/css/Orderbill.scss'

import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import Swal from 'sweetalert2'
//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import { getServerMemberOrder, askRelogin } from './actions/memberAction'

// 2026 修正：訂單時間字串（YYYY-MM-DD HH:mm:ss）轉成 Date，方便做日期篩選
const toDate = str => new Date(String(str || '').replace(' ', 'T'))
const money = n =>
  n === null || n === undefined || isNaN(n) ? '-' : '$' + Number(n).toLocaleString()
const statusText = s => (!s || s === 'undefined' ? '未知' : s)

function MemberOrder(props) {
  // console.log('props', props.data[0].orderId)
  // console.log('orderdata', orderdata)

  const [startDate, setStartDate] = useState(new Date('2020/01/01'))
  const [endDate, setEndDate] = useState(new Date(new Date()))

  // 2026 修正：快速查詢（1個月內／1年內／未出貨）、日期區間、訂單編號都改成 React 狀態篩選，
  // 原本用 jQuery 操作 DOM 且選項沒有作用
  const [quick, setQuick] = useState('all')
  const [searchbar, setSearchbar] = useState('')

  // 2026 修正：訂單明細彈窗，點擊時才向 GET /shopCart/order/:orderId?mId= 取資料；
  // 原本每一列各放一個共用 showA 的空白 Modal，點一下全部一起開
  const [detailId, setDetailId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState('')

  useEffect(() => {
    props.getServerMemberOrder()
  }, [])

  const openDetail = orderId => {
    setDetailId(orderId)
    setDetail(null)
    setDetailError('')
    // 2026 修正：伺服器用登入狀態判斷會員，必須帶上登入 cookie（原本沒帶，明細一律顯示登入已過期）
    fetch(`http://localhost:5500/shopCart/order/${encodeURIComponent(orderId)}`, {
      credentials: 'include',
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.code === 'UNAUTHENTICATED') {
          setDetailId(null)
          return askRelogin('重新登入後就能查看訂單明細')
        }
        if (data && data.success) setDetail(data.order)
        else setDetailError((data && data.message) || '查詢訂單失敗')
      })
      .catch(() => setDetailError('無法連線到伺服器，請稍後再試'))
  }
  const closeDetail = () => setDetailId(null)

  const handleQuick = value => {
    setQuick(value)
    const now = new Date()
    if (value === 'month') {
      const d = new Date(now)
      d.setMonth(d.getMonth() - 1)
      setStartDate(d)
      setEndDate(now)
    } else if (value === 'year') {
      const d = new Date(now)
      d.setFullYear(d.getFullYear() - 1)
      setStartDate(d)
      setEndDate(now)
    }
  }

  const resetFilter = () => {
    setQuick('all')
    setStartDate(new Date('2020/01/01'))
    setEndDate(new Date())
    setSearchbar('')
  }

  const notOpen = () =>
    Swal.fire({ icon: 'info', title: '尚未開放', text: '此功能尚未開放，請洽客服' })

  const orders = Array.isArray(props.data) ? props.data : []
  const dayStart = new Date(startDate)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(endDate)
  dayEnd.setHours(23, 59, 59, 999)
  const filtered = orders.filter(v => {
    const t = toDate(v.created_at)
    if (!isNaN(t) && (t < dayStart || t > dayEnd)) return false
    if (quick === 'unshipped' && /已出貨|已送達|已完成/.test(v.outStatus || ''))
      return false
    if (
      searchbar.trim() &&
      !String(v.orderId)
        .toLowerCase()
        .includes(searchbar.trim().toLowerCase())
    )
      return false
    return true
  })

  const QUICK = [
    ['all', '全部'],
    ['month', '1 個月內'],
    ['year', '1 年內'],
    ['unshipped', '未出貨'],
  ]
  // 狀態標籤顏色：處理中（黃）、已出貨／完成（綠）、退貨（灰）
  const statusClass = s =>
    /退貨/.test(s || '') ? 'is-returned' : /已出貨|已送達|已完成/.test(s || '') ? 'is-done' : 'is-pending'

  // 2026 改寫：原本是 7 欄表格（手機上欄位超出畫面），改成一張訂單一張卡片；篩選條件集中在一列
  return (
    <>
      <div className="row d-flex">
        <MemberSidebar />
        <div className="memberorder col">
          <div className="irene-order-head">
            <h3>交易紀錄</h3>
            <span>共 {orders.length} 筆訂單</span>
          </div>

          <div className="irene-order-filter">
            <div className="irene-order-quick" role="radiogroup" aria-label="快速查詢">
              {QUICK.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={quick === value}
                  className={quick === value ? 'is-active' : ''}
                  onClick={() => handleQuick(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="irene-order-fields">
              {/* 日期欄外層不能用 <label>：點日期時 label 會再觸發一次點擊，日曆一打開就被關掉 */}
              <div className="irene-order-field" role="group" aria-label="訂單時間">
                <span>訂單時間</span>
                <div className="irene-order-dates">
                  <DatePicker
                    selected={startDate}
                    onChange={date => date && setStartDate(date)}
                    selectsStart
                    startDate={startDate}
                    endDate={endDate}
                    maxDate={endDate}
                    dateFormat="yyyy/MM/dd"
                    className="form-control"
                  />
                  <span>至</span>
                  <DatePicker
                    selected={endDate}
                    onChange={date => date && setEndDate(date)}
                    selectsEnd
                    startDate={startDate}
                    endDate={endDate}
                    minDate={startDate}
                    dateFormat="yyyy/MM/dd"
                    className="form-control"
                  />
                </div>
              </div>
              <label className="irene-order-field irene-order-search">
                <span>訂單編號</span>
                <input
                  type="search"
                  className="form-control"
                  placeholder="輸入編號搜尋，例如 TC2026"
                  value={searchbar}
                  onChange={e => setSearchbar(e.target.value)}
                />
              </label>
              {/* 2026 修正：條件改變即時篩選，這顆按鈕改成清除條件 */}
              <button type="button" className="irene-order-reset" onClick={resetFilter}>
                清除條件
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="irene-order-empty">
              {orders.length === 0 ? '目前沒有訂單' : '沒有符合條件的訂單'}
            </div>
          ) : (
            <ul className="irene-order-list">
              {filtered.map(v => (
                <li key={v.orderId} className="irene-order-card">
                  <div className="irene-order-card-main">
                    <div className="irene-order-card-id">
                      <b>{v.orderId}</b>
                      <small>{v.created_at}</small>
                    </div>
                    <span className={`irene-order-status ${statusClass(v.outStatus)}`}>
                      {statusText(v.outStatus)}
                    </span>
                  </div>
                  <div className="irene-order-card-sum">
                    <span>{v.itemCount} 件商品</span>
                    <b>{money(v.payable)}</b>
                  </div>
                  <div className="irene-order-card-actions">
                    <button type="button" className="is-primary" onClick={() => openDetail(v.orderId)}>
                      查看明細
                    </button>
                    <button type="button" onClick={notOpen}>
                      退貨
                    </button>
                    <button type="button" onClick={notOpen}>
                      評價
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal show={detailId !== null} onHide={closeDetail} size="lg" centered scrollable>
        <Modal.Header closeButton>
          <Modal.Title className="irene-order-modal-title">
            <small>訂單明細</small>
            {detailId}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailError ? (
            <p>{detailError}</p>
          ) : !detail ? (
            <p>載入中…</p>
          ) : (
            <>
              <div className="irene-order-modal-meta">
                <span>下單時間　{detail.createdAt}</span>
                <span className={`irene-order-status ${statusClass(detail.status)}`}>
                  {statusText(detail.status)}
                </span>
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
              <ul className="Mao-cart-list irene-order-modal-items">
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
          <Button variant="dark" onClick={closeDetail}>
            關閉
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { data: store.getMemberOrder }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      getServerMemberOrder,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(MemberOrder)
)
