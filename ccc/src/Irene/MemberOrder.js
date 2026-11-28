import React, { useState, useEffect } from 'react'
import {
  BrowserRouter as Router,
  Route,
  Switch,
  withRouter,
} from 'react-router-dom'
import { Form, Button, Table, Modal } from 'react-bootstrap'

import MemberSidebar from './components/MemberSidebar'
import './I_css/MemberOrder.scss'

import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { FaInfoCircle } from 'react-icons/fa'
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

  return (
    <>
      <div className="row d-flex">
        <MemberSidebar />
        {/* 會員訂單 */}

        <div className="memberorder col">
          <h3>交易紀錄</h3>
          <hr></hr>
          <div className="memberorderquery">
            <div className="d-flex">
              <span>快速查詢：</span>
              <Form>
                {/* 單選 */}
                <div className="mb-3">
                  {[
                    ['all', '全部訂單'],
                    ['month', '1個月內訂單'],
                    ['year', '1年內訂單'],
                    ['unshipped', '未出貨訂單'],
                  ].map(([value, label]) => (
                    <Form.Check
                      key={value}
                      inline
                      id={`irene-quick-${value}`}
                      label={label}
                      type="radio"
                      name="quick"
                      checked={quick === value}
                      onChange={() => handleQuick(value)}
                    />
                  ))}
                </div>
              </Form>
            </div>
            <div className="d-flex">
              <span>訂單時間：</span>
              <div className="">
                <DatePicker
                  selected={startDate}
                  onChange={date => date && setStartDate(date)}
                  selectsStart
                  startDate={startDate}
                  endDate={endDate}
                  maxDate={endDate}
                />
                <span>至</span>
                <DatePicker
                  selected={endDate}
                  onChange={date => date && setEndDate(date)}
                  selectsEnd
                  startDate={startDate}
                  endDate={endDate}
                  minDate={startDate}
                />
              </div>
            </div>
            <div style={{ marginTop: '10px' }}>
              <span>訂單編號：</span>
              <input
                type="text"
                className="searchbar"
                value={searchbar}
                onChange={e => setSearchbar(e.target.value)}
              ></input>
            </div>
            <div className="text-right">
              {/* 2026 修正：條件改變即時篩選，這顆按鈕改成清除條件 */}
              <Button
                className="querysubmit text-right"
                variant="dark"
                onClick={resetFilter}
              >
                清除條件
              </Button>
            </div>
          </div>
          <div className="irene_memberorder_list">
            <Table>
              {/* 抓取訂單資料 */}
              <thead>
                <tr>
                  <th>訂單成立時間</th>
                  <th>訂單編號</th>
                  <th>商品件數</th>
                  <th>訂單金額</th>
                  <th>訂單狀態</th>
                  <th>退貨</th>
                  <th>商品評價</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      {orders.length === 0 ? '目前沒有訂單' : '沒有符合條件的訂單'}
                    </td>
                  </tr>
                ) : (
                  filtered.map(v => (
                    <tr key={v.orderId}>
                      <td>{v.created_at}</td>
                      <td className="irene-ordernumber">
                        <span>{v.orderId}</span>
                        <button
                          className="btn memberorderdetail"
                          type="button"
                          title="查看訂單明細"
                          onClick={() => openDetail(v.orderId)}
                        >
                          <FaInfoCircle />
                        </button>
                      </td>
                      <td>{v.itemCount}</td>
                      <td>{money(v.payable)}</td>
                      <td>{statusText(v.outStatus)}</td>
                      <td>
                        <button
                          className="irene-memberreturnbtn"
                          type="button"
                          onClick={notOpen}
                        >
                          退貨
                        </button>
                      </td>
                      <td>
                        <button
                          className="irene-membercommentbtn"
                          type="button"
                          onClick={notOpen}
                        >
                          評價
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </div>
      </div>
      <Modal show={detailId !== null} onHide={closeDetail} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>訂單明細 {detailId}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailError ? (
            <p>{detailError}</p>
          ) : !detail ? (
            <p>載入中…</p>
          ) : (
            <>
              <p>
                下單時間：{detail.createdAt}　狀態：{statusText(detail.status)}
                <br />
                收件人：{detail.buyerName}　電話：{detail.mobile}
                <br />
                配送：{detail.shipping}　{detail.destination}
                <br />
                付款方式：{detail.payment}　發票：{detail.invoice}
              </p>
              <Table size="sm">
                <thead>
                  <tr>
                    <th>商品名稱</th>
                    <th>商品價格</th>
                    <th>商品數量</th>
                    <th>小計</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((item, i) => (
                    <tr key={`${item.itemId}-${i}`}>
                      <td>{item.itemName}</td>
                      <td>{item.itemPrice}</td>
                      <td>{item.count}</td>
                      <td>{money(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="text-right">
                商品小計 {money(detail.subtotal)}　運費 {money(detail.shipCost)}
                　折扣 -{money(detail.discount)}
                <br />
                <strong>應付金額 {money(detail.payable)}</strong>
              </p>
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
