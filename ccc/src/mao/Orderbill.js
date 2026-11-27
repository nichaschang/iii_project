import React, { useEffect, useState } from 'react'
import { Table } from 'react-bootstrap'
import './css/Orderbill.scss'
import MemberSidebar from '../Irene/components/MemberSidebar'
import { Link, useParams } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import { fetchOrder } from './actions/ShopCartAction'

// 2026 修正：明細頁改用網址上的訂單編號向後端查詢，重新整理也能顯示；
// 移除固定等待 2 秒；顯示品項小計、折扣與實付金額。
function Orderbill(props) {
  const { orderId: orderIdInUrl } = useParams()
  const mId = localStorage.getItem('userId') || 0
  const isLoggedIn = Boolean(mId && localStorage.getItem('userdata'))
  const orderId = orderIdInUrl || (props.lastOrder && props.lastOrder.orderId)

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
    props.fetchOrder(orderId, mId).then(result => {
      if (!alive) return
      if (result && result.success) setState({ loading: false, order: result.order, message: '' })
      else setState({ loading: false, order: null, message: (result && result.message) || '找不到這張訂單' })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  const nt = n => 'NT$' + Number(n || 0).toLocaleString('en-US')
  const { loading, order, message } = state

  let content
  if (loading) {
    content = <div className="Mao-waiting-display"></div>
  } else if (!order) {
    content = (
      <div style={{ padding: '40px 0' }}>
        <h4>{message}</h4>
        <Link to={isLoggedIn ? '/memberedit/memberorder' : '/memberlogin'}>
          {isLoggedIn ? '查看交易紀錄' : '前往登入'}
        </Link>
      </div>
    )
  } else {
    content = (
      <div className="Mao-orderbill-border-box">
        <Table hover responsive="md" className="w-100">
          <thead className="Mao-orderbill-border">
            <tr>
              <th className="d-flex flex-wrap">
                <div className="mr-5">
                  訂單編號：<span>{order.orderId}</span>
                </div>
                <div className="mr-5">
                  訂購日期：<span>{order.createdAt}</span>
                </div>
                <div className="mr-5">
                  狀態：<span>{order.status}</span>
                </div>
              </th>
            </tr>
            <tr>
              <th className="d-flex flex-wrap">
                <div className="mr-5">
                  購買人姓名：<span>{order.buyerName}</span>
                </div>
                <div className="mr-5">
                  取貨方式：<span>{order.shipping}　{order.destination}</span>
                </div>
                <div className="mr-5">
                  付款方式：<span>{order.payment}</span>
                </div>
                <div>
                  發票：<span>{order.invoice}{order.taxNo ? `（統編 ${order.taxNo}）` : ''}</span>
                </div>
              </th>
            </tr>
          </thead>
          <thead className="Mao-orderbill-Item-thead">
            <tr className="d-flex p-2">
              <div className="w-50">產品名稱</div>
              <div className="w-25">數量 × 單價</div>
              <div className="w-25">小計</div>
            </tr>
          </thead>
          <tbody>
            {order.items.map(v => (
              <tr key={v.itemId}>
                <td className="d-flex">
                  <div className="w-50">
                    <Link to={`/commidty/${v.itemId}`} style={{ color: '#000' }}>
                      {v.itemName}
                    </Link>
                  </div>
                  <div className="w-25 px-3">
                    {v.count} × {v.itemPrice}
                  </div>
                  <div className="w-25 px-3">{nt(v.lineTotal)}</div>
                </td>
              </tr>
            ))}
            <tr>
              <td className="d-flex justify-content-end flex-wrap">
                <div className="mr-5">商品小計：{nt(order.subtotal)}</div>
                <div className="mr-5">運費：{nt(order.shipCost)}</div>
                <div className="mr-5">活動折扣：−{nt(order.discount)}</div>
                <div>
                  <b>實付金額：{nt(order.payable)}</b>
                </div>
              </td>
            </tr>
          </tbody>
        </Table>
      </div>
    )
  }

  return (
    <div className="d-flex">
      {isLoggedIn ? <MemberSidebar /> : ''}
      <div style={{ width: '1000px' }}>
        <div className="Mao-orderbill-title">
          <h3>訂單</h3>
        </div>
        {content}
      </div>
    </div>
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
