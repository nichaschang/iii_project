import React, { useEffect, useState } from 'react'
import './css/Orderbill.scss'
import './css/OrderInfo.scss' // 與結帳頁共用版面（.Mao-checkout-section 等）
import { Link, useParams } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import { fetchOrder } from './actions/ShopCartAction'
import { askRelogin } from '../Irene/actions/memberAction'
import MaoAD from './component/MaoAD'
import { FaCheckCircle } from 'react-icons/fa'
import Swal from 'sweetalert2'
import OrderTimeline from './component/OrderTimeline'
import { statusClass, statusText, cancelOrder } from '../api/orderStatus'

// 訂單完成／訂單明細頁（購物流程第 3 步）
// 2026 改寫：原本把訂單資訊塞在表格的表頭裡（<tr> 底下直接放 <div>，HTML 結構不合法）、
// 載入時顯示一張滿版背景圖、折扣 0 元也顯示「−NT$0」、手機上表格被擠壓；
// 改成「訂單已成立」提示、四格訂單資訊、含商品圖的明細、金額摘要與後續按鈕。
const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')
const priceOf = p => Number(String(p).replace(/[^0-9.]/g, '')) || 0

function Orderbill(props) {
  const { orderId: orderIdInUrl } = useParams()
  const mId = localStorage.getItem('userId') || 0
  const isLoggedIn = Boolean(mId && localStorage.getItem('userdata'))
  const orderId = orderIdInUrl || (props.lastOrder && props.lastOrder.orderId)
  // 剛結帳完成時（store 裡有這張訂單）顯示「訂單已成立」
  const justPlaced = Boolean(props.lastOrder && props.lastOrder.orderId === orderId)
  let username = ''
  try {
    username = (JSON.parse(localStorage.getItem('userdata')) || {}).username || ''
  } catch (e) {
    username = ''
  }

  const [state, setState] = useState({ loading: true, order: null, message: '' })

  useEffect(() => {
    window.scrollTo(0, 0)
    if (!isLoggedIn) {
      setState({ loading: false, order: null, message: '請先登入才能查看訂單' })
      return
    }
    if (!orderId) {
      setState({ loading: false, order: null, message: '沒有指定訂單編號' })
      return
    }
    let alive = true
    props.fetchOrder(orderId).then(result => {
      if (!alive) return
      if (result && result.code === 'UNAUTHENTICATED') {
        setState({ loading: false, order: null, message: '登入已過期' })
        askRelogin('重新登入後就能查看這張訂單')
        return
      }
      if (result && result.success) setState({ loading: false, order: result.order, message: '' })
      else setState({ loading: false, order: null, message: (result && result.message) || '找不到這張訂單' })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  const { loading, order, message } = state

  // 2026 訂單狀態流程：出貨前可以直接在這頁取消訂單
  const handleCancel = () => {
    Swal.fire({
      icon: 'warning',
      title: '確定取消這張訂單？',
      text: '取消後商品庫存與使用的優惠券會退回，無法復原。',
      showCancelButton: true,
      confirmButtonText: '取消訂單',
      cancelButtonText: '先不要',
    }).then(async res => {
      if (!res.value) return
      const r = await cancelOrder(order.orderId)
      if (r.status === 401) return askRelogin('重新登入後就能管理訂單')
      if (!r.data || !r.data.success) {
        Swal.fire({ icon: 'error', title: '無法取消', text: (r.data && r.data.message) || '系統忙碌，請稍後再試' })
        return
      }
      setState({ loading: false, order: r.data.order, message: '' })
      Swal.fire({ icon: 'success', title: '訂單已取消', showConfirmButton: false, timer: 1300 })
    })
  }
  const orderListLink = `/memberedit/memberorder/${username}`

  let content
  if (loading) {
    content = <section className="Mao-checkout-section Mao-bill-loading">訂單資料載入中…</section>
  } else if (!order) {
    content = (
      <section className="Mao-checkout-section Mao-bill-empty">
        <h2>{message}</h2>
        <Link
          to={isLoggedIn ? orderListLink : '/memberlogin'}
          className="Mao-order-Info-btn Mao-order-btn-color-black"
        >
          {isLoggedIn ? '查看交易紀錄' : '前往登入'}
        </Link>
      </section>
    )
  } else {
    const info = [
      { title: '訂購人', lines: [order.buyerName, order.mobile] },
      { title: '配送方式', lines: [order.shipping, order.destination] },
      { title: '付款方式', lines: [order.payment] },
      { title: '發票', lines: [order.invoice, order.taxNo ? `統編 ${order.taxNo}` : ''] },
    ]
    content = (
      <>
        {justPlaced && order.status === '訂單處理中' ? (
          <div className="Mao-bill-success" role="status">
            <FaCheckCircle className="Mao-bill-success-icon" />
            <div>
              <h2>訂單已成立，謝謝你的購買！</h2>
              <p>訂單處理狀態可隨時到「交易紀錄」查看。</p>
            </div>
          </div>
        ) : (
          ''
        )}

        <section className="Mao-checkout-section">
          <div className="Mao-bill-head">
            <div>
              <small>訂單編號</small>
              <h2 className="Mao-bill-id">{order.orderId}</h2>
              <small>訂購時間　{order.createdAt}</small>
            </div>
            <span className={`Mao-status ${statusClass(order.displayStatus || order.status)}`}>
              {statusText(order.displayStatus || order.status)}
            </span>
          </div>
          <dl className="Mao-bill-info">
            {info.map(box => (
              <div key={box.title} className="Mao-bill-info-box">
                <dt>{box.title}</dt>
                {box.lines.filter(Boolean).map(line => (
                  <dd key={line}>{line}</dd>
                ))}
              </div>
            ))}
          </dl>
        </section>

        <section className="Mao-checkout-section">
          <h2 className="Mao-checkout-title">訂單狀態</h2>
          <OrderTimeline history={order.history} />
        </section>

        <section className="Mao-checkout-section">
          <h2 className="Mao-checkout-title">
            商品明細
            <small className="Mao-checkout-title-note">
              共 {order.items.reduce((n, v) => n + Number(v.count || 0), 0)} 件
            </small>
          </h2>
          <ul className="Mao-cart-list">
            {order.items.map(v => (
              <li key={v.itemId} className="Mao-cart-item">
                <Link to={`/commidty/${v.itemId}`} className="Mao-cart-item-img">
                  <img src={`/chin-img/images/${v.itemName}/${v.itemImg}`} alt={v.itemName} />
                </Link>
                <div className="Mao-cart-item-main">
                  <Link to={`/commidty/${v.itemId}`} className="Mao-cart-item-name">
                    {v.itemName}
                  </Link>
                  <div className="Mao-cart-item-price">
                    {money(priceOf(v.itemPrice))} × {v.count}
                  </div>
                </div>
                <div className="Mao-cart-item-side">
                  <b className="Mao-cart-item-subtotal">{money(v.lineTotal)}</b>
                </div>
              </li>
            ))}
          </ul>
          <dl className="Mao-bill-sum">
            <div>
              <dt>商品小計</dt>
              <dd>{money(order.subtotal)}</dd>
            </div>
            <div>
              <dt>運費</dt>
              <dd>{money(order.shipCost)}</dd>
            </div>
            <div>
              <dt>折扣</dt>
              <dd>{order.discount > 0 ? `-${money(order.discount)}` : money(0)}</dd>
            </div>
            <div className="Mao-bill-sum-total">
              <dt>實付金額</dt>
              <dd>{money(order.payable)}</dd>
            </div>
          </dl>
        </section>

        <div className="Mao-bill-actions">
          {order.canCancel ? (
            <button type="button" className="Mao-order-Info-btn Mao-order-btn-color-white Mao-bill-cancel" onClick={handleCancel}>
              取消訂單
            </button>
          ) : (
            ''
          )}
          <Link to={orderListLink} className="Mao-order-Info-btn Mao-order-btn-color-white">
            查看交易紀錄
          </Link>
          <Link to="/" className="Mao-order-Info-btn Mao-order-btn-color-black">
            繼續購物
          </Link>
        </div>
      </>
    )
  }

  return (
    <>
      <MaoAD step={3} />
      <div className="Mao-bill">{content}</div>
    </>
  )
}

const mapStateToProps = store => {
  return {
    lastOrder: store.saveOrderBuyerInfoReducer,
  }
}

const mapDispatchToProps = dispatch => {
  return bindActionCreators({ fetchOrder }, dispatch)
}
export default connect(mapStateToProps, mapDispatchToProps)(Orderbill)
