import React, { useState, useEffect, useRef } from 'react'
import { Link, useHistory } from 'react-router-dom'
import MaoCartShopTotal from './component/MaoCartShopTotal'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
  DelCart,
  CalShopCart,
  saveOrderBuyerInfo,
  submitCheckout,
} from './actions/ShopCartAction'

import { getserverMember } from '../Irene/actions/memberAction'
import Swal from 'sweetalert2'
import GetDayRange from './GetDayRange'
import './css/OrderInfo.scss'
import MaoAD from './component/MaoAD'

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

// 2026 修正重點：
// - 表單值集中在 state，送出時重新驗證全部欄位（原本通過一次後改壞也能送出）
// - 修正 ATM、公司戶判斷錯誤，統編會送出並驗證
// - 7-11 必須在地圖選門市，選到的門市寫入訂單；萊爾富填門市、宅配填地址
// - 未登入或購物車為空時不顯示表單
// - 改呼叫後端 /shopCart/checkout：後端計算金額並在交易內建單、扣庫存、核銷優惠券；
//   送出期間停用按鈕，成功才清空購物車並帶訂單編號到明細頁

const SHIP_TYPES = [
  { type: 'Seven-store', name: '7-11超商' },
  { type: 'HiLife', name: '萊爾富' },
  { type: 'Adress', name: '收貨地址' },
]
const PAY_TYPES = [
  { type: 'COD', name: '貨到付款' },
  { type: 'CreditCard', name: '信用卡一次付清' },
  { type: 'ATM', name: 'ATM轉帳' },
]
const INVOICE_TYPES = [
  { type: 'personal-invoice', name: '個人電子發票' },
  { type: 'donate', name: '捐贈發票' },
  { type: 'company', name: '公司戶電子發票' },
]

function isValidTaxNo(no) {
  if (!/^\d{8}$/.test(no)) return false
  const w = [1, 2, 1, 2, 1, 2, 4, 1]
  let sum = 0
  for (let i = 0; i < 8; i++) {
    const p = Number(no[i]) * w[i]
    sum += Math.floor(p / 10) + (p % 10)
  }
  return sum % 5 === 0 || (no[6] === '7' && (sum + 1) % 5 === 0)
}

function validateForm(form, store711) {
  const errors = {}
  if (!form.buyerName.trim()) errors.buyerName = '名字不能空白'
  if (!form.mobile.trim()) errors.mobile = '電話號碼不能為空白'
  else if (!/^09\d{8}$/.test(form.mobile.trim()))
    errors.mobile = '電話號碼格式有誤，請以09xxxxxxxx輸入'
  if (!form.shipping) errors.shipping = '請選擇運送方式'
  else if (form.shipping === 'Seven-store' && !store711) errors.shipping = '請在地圖上點選取貨門市'
  else if (form.shipping === 'HiLife' && !form.hiLifeStore.trim()) errors.shipping = '請填寫萊爾富門市名稱'
  else if (form.shipping === 'Adress' && form.address.trim().length < 6) errors.shipping = '請填寫完整收貨地址'
  if (!form.payment) errors.payment = '請選擇付款方式'
  if (!form.invoice) errors.invoice = '請選擇發票類型'
  else if (form.invoice === 'company' && !isValidTaxNo(form.taxNo.trim()))
    errors.invoice = '統一編號格式或檢查碼不正確'
  return errors
}

function OrderInfo(props) {
  const history = useHistory()
  const LocalUser = localStorage.getItem('userId') || 0
  const isLoggedIn = Boolean(LocalUser && localStorage.getItem('userdata'))

  const [taipei711, setTaipei711] = useState([])
  const [choose711, setChoose711] = useState('')
  const [form, setForm] = useState({
    buyerName: '',
    mobile: '',
    shipping: '',
    hiLifeStore: '',
    address: '',
    payment: '',
    invoice: '',
    taxNo: '',
  })
  const [errors, setErrors] = useState({})
  const [sameAsMember, setSameAsMember] = useState(false)
  const [couponItemId, setCouponItemId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const mapRef = useRef(null)

  const { getMonth, getYear } = GetDayRange()
  const setField = (name, value) => {
    setForm(f => ({ ...f, [name]: value }))
    setErrors(e => ({ ...e, [name]: undefined }))
  }

  async function get711() {
    try {
      const res = await fetch('http://localhost:5500/backend/get711', { credentials: 'include' })
      setTaipei711(await res.json())
    } catch (e) {
      setTaipei711([])
    }
  }

  useEffect(() => {
    if (!isLoggedIn) return
    get711()
    props.getserverMember(LocalUser)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 7-11 門市地圖：只建立一次
  useEffect(() => {
    if (!taipei711.length || mapRef.current || !document.getElementById('mapid')) return
    const map = L.map('mapid').setView([25.033778350065916, 121.54337204522369], 16)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map)
    const greenIcon = new L.Icon({
      iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41],
    })
    taipei711.forEach(shop => {
      L.marker([shop.shopLat, shop.shopLong], { icon: greenIcon })
        .addTo(map)
        .bindPopup(`<b>${shop.shopName}</b><br>${shop.shopAddress}`)
        .on('click', () => {
          setChoose711(`7-11 ${shop.shopName}門市（${shop.shopAddress}）`)
          setErrors(e => ({ ...e, shipping: undefined }))
        })
    })
    mapRef.current = map
  }, [taipei711, form.shipping])

  // 地圖在隱藏狀態下建立，切到 7-11 時要重新計算尺寸
  useEffect(() => {
    if (form.shipping === 'Seven-store' && mapRef.current) {
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0)
    }
  }, [form.shipping])

  function fillMemberData(checked) {
    setSameAsMember(checked)
    if (!checked) {
      setForm(f => ({ ...f, buyerName: '', mobile: '' }))
      return
    }
    const member = props.Userdata && props.Userdata[0]
    if (!member || !member.Name || !member.PhoneNumber) {
      Swal.fire({ icon: 'info', text: '會員資料不完整，請先到會員中心填寫姓名與電話' })
      setSameAsMember(false)
      return
    }
    setForm(f => ({ ...f, buyerName: member.Name, mobile: member.PhoneNumber }))
    setErrors(e => ({ ...e, buyerName: undefined, mobile: undefined }))
  }

  function destination() {
    if (form.shipping === 'Seven-store') return choose711
    if (form.shipping === 'HiLife') return `萊爾富 ${form.hiLifeStore.trim()}`
    return form.address.trim()
  }

  async function POSTorderInfo() {
    if (submitting) return
    if (!isLoggedIn) {
      Swal.fire({ icon: 'info', text: '請先登入' })
      return
    }
    if (props.AddItem.length === 0) {
      Swal.fire({ icon: 'info', text: '購物車是空的' })
      return
    }
    const found = validateForm(form, choose711)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      Swal.fire({ icon: 'error', title: '資料填寫不完整', showConfirmButton: false, timer: 1500 })
      return
    }

    setSubmitting(true)
    const result = await props.submitCheckout({
      mId: Number(LocalUser),
      items: props.AddItem.map(v => ({ itemId: v.itemId, count: v.count })),
      couponItemId,
      buyerName: form.buyerName.trim(),
      mobile: form.mobile.trim(),
      shipping: form.shipping,
      destination: destination(),
      payment: form.payment,
      invoice: form.invoice,
      taxNo: form.taxNo.trim(),
    })
    setSubmitting(false)

    // 2026 修正：伺服器端登入已過期（或在這次更新前登入）時，請會員重新登入；購物車內容保留
    if (result && result.code === 'UNAUTHENTICATED') {
      await Swal.fire({ icon: 'info', title: '請重新登入', text: '登入已過期，重新登入後購物車內容會保留' })
      localStorage.removeItem('userdata')
      localStorage.removeItem('userId')
      history.push('/memberlogin')
      return
    }
    if (!result || !result.success) {
      Swal.fire({ icon: 'error', title: '結帳失敗', text: (result && result.message) || '請稍後再試' })
      return
    }
    props.saveOrderBuyerInfo(result.order)
    props.DelCart([])
    localStorage.removeItem('selectedCouponId') // 2026 修正：折價券已核銷，清掉記住的選擇
    props.CalShopCart([])
    await Swal.fire({ icon: 'success', title: '結帳完成', showConfirmButton: false, timer: 1200 })
    history.push(`/Orderbill/${result.order.orderId}`)
  }

  // 未登入或購物車為空：不顯示結帳表單
  if (!isLoggedIn || props.AddItem.length === 0) {
    return (
      <div className="Mao-form-outer-box" style={{ justifyContent: 'center', padding: '80px 0' }}>
        <div style={{ textAlign: 'center' }}>
          <h3>{!isLoggedIn ? '請先登入再結帳' : '購物車是空的'}</h3>
          <Link
            to={!isLoggedIn ? '/memberlogin' : '/'}
            className="Mao-order-Info-btn Mao-order-btn-color-black"
            style={{ display: 'inline-block', marginTop: '24px', width: 'auto', padding: '10px 32px', whiteSpace: 'nowrap', writingMode: 'horizontal-tb' }}
          >
            {!isLoggedIn ? '前往登入' : '繼續購物'}
          </Link>
        </div>
      </div>
    )
  }

  const errorText = key =>
    errors[key] ? <p className="Mao-prompt-word">{errors[key]}</p> : ''

  const CreditCardInfo = (
    <div id="creditCardInfo">
      <p className="Mao-prompt-word" style={{ marginTop: '16px' }}>
        信用卡為示範畫面，不會送出卡號，也不會實際扣款。
      </p>
      <div className="form-row my-5  d-flex align-items-center">
        <div className="col-2">
          <h4>信用卡號</h4>
        </div>
        {[0, 1, 2, 3].map(i => (
          <div className="col-2" key={i}>
            <input type="text" className="form-control" maxLength="4" />
          </div>
        ))}
      </div>
      <div className="form-row my-5 d-flex align-items-center">
        <div className="col-2">
          <h4>有效期限</h4>
        </div>
        <div className="col-2 d-flex align-items-center">
          <select className="custom-select mr-3">{getMonth()}</select>
          <span>月</span>
        </div>
        <div className="col-3 d-flex align-items-center">
          <select className="custom-select mr-3">{getYear()}</select>
          <span>年</span>
        </div>
      </div>
      <div className="form-row mt-3 d-flex align-items-center">
        <div className="col-2">
          <h4>檢核碼</h4>
        </div>
        <div className="col-5 d-flex align-items-center">
          <input type="text" className="form-control mr-3 w-25" maxLength="3" />
          <p style={{ width: '50%', margin: 0 }}>卡片背面，後三碼</p>
        </div>
      </div>
    </div>
  )

  const taxInfo = (
    <div className="form-row mt-3 d-flex align-items-center">
      <div className="col-2">
        <h4>統一編號</h4>
      </div>
      <div className="col-10 d-flex align-items-center">
        <input
          type="text"
          id="taxNo"
          className="form-control mr-3 w-25"
          maxLength="8"
          value={form.taxNo}
          onChange={e => {
            setField('taxNo', e.target.value.replace(/[^0-9]/g, ''))
            setErrors(er => ({ ...er, invoice: undefined }))
          }}
        />
      </div>
    </div>
  )

  const radioGroup = (name, options) =>
    options.map(v => (
      <div className="custom-control custom-radio mr-5" key={v.type}>
        <input
          type="radio"
          className="custom-control-input"
          name={name}
          id={v.type}
          checked={form[name] === v.type}
          onChange={() => {
            setField(name, v.type)
            if (name === 'invoice') setErrors(e => ({ ...e, invoice: undefined }))
          }}
        />
        <label className="custom-control-label" htmlFor={v.type}>
          {v.name}
        </label>
      </div>
    ))

  return (
    <>
      <MaoAD />
      <div className="Mao-form-outer-box">
        <div className="Mao-orderInfo-form-contain-box">
          <div className="form-row d-flex flex-column">
            <h2 className="border-bottom p-3 mt-4">訂購人資料</h2>
            <div className="col my-3">
              <h4>訂購人姓名</h4>
              <input
                type="text"
                id="buyerName"
                className="form-control"
                placeholder="訂購人姓名"
                style={{ border: 'none', borderBottom: '1px solid #ddd' }}
                value={form.buyerName}
                onChange={e => setField('buyerName', e.target.value)}
              />
              {errorText('buyerName')}
            </div>
            <div className="col my-3">
              <h4>訂購人電話</h4>
              <input
                type="text"
                id="mobile"
                className="form-control"
                placeholder="手機號碼"
                maxLength="10"
                style={{ border: 'none', borderBottom: '1px solid #ddd' }}
                value={form.mobile}
                onChange={e => setField('mobile', e.target.value.replace(/[^0-9]/g, ''))}
              />
              {errorText('mobile')}
            </div>
          </div>
          <div className="custom-control custom-checkbox">
            <input
              type="checkbox"
              className="custom-control-input"
              id="customCheck1"
              checked={sameAsMember}
              onChange={e => fillMemberData(e.target.checked)}
            />
            <label className="custom-control-label" htmlFor="customCheck1">
              同會員資料
            </label>
          </div>

          <div>
            <div className="form-row d-flex flex-column my-5">
              <h2 className="border-bottom p-3">運送方式</h2>
            </div>
            <div className="d-flex">{radioGroup('shipping', SHIP_TYPES)}</div>
          </div>

          {form.shipping === 'HiLife' ? (
            <input
              type="text"
              className="form-control mt-3"
              placeholder="萊爾富門市名稱，例如：大安和平門市"
              value={form.hiLifeStore}
              onChange={e => setField('hiLifeStore', e.target.value)}
            />
          ) : ''}
          {form.shipping === 'Adress' ? (
            <input
              type="text"
              className="form-control mt-3"
              placeholder="收貨地址"
              value={form.address}
              onChange={e => setField('address', e.target.value)}
            />
          ) : ''}

          <div style={{ display: form.shipping === 'Seven-store' ? 'block' : 'none' }}>
            <label style={{ marginTop: '15px', fontSize: '20px' }}>
              你選擇的門市：{choose711 || '請點選地圖上的門市'}
            </label>
            <div id="mapid" style={{ height: '40vh', width: '30vw', marginTop: '10px' }} />
          </div>
          {errorText('shipping')}

          <div>
            <div className="form-row d-flex flex-column my-5">
              <h2 className="border-bottom p-3" style={{ display: 'block' }}>
                選擇付款方式
              </h2>
            </div>
            <div className="d-flex">{radioGroup('payment', PAY_TYPES)}</div>
          </div>
          {errorText('payment')}
          {form.payment === 'CreditCard' ? CreditCardInfo : ''}

          <div className="form-row d-flex flex-column">
            <div className="form-row d-flex flex-column mt-5">
              <h2 className="border-bottom p-3" style={{ display: 'block' }}>
                發票
              </h2>
            </div>
            <div className="d-flex ">{radioGroup('invoice', INVOICE_TYPES)}</div>
            {form.invoice === 'company' ? taxInfo : ''}
            {errorText('invoice')}
          </div>
          <br />
          <div className="d-flex justify-content-center my-4">
            <Link
              to="/member/ShopCartList"
              className="Mao-order-Info-btn Mao-order-btn-color-white"
            >
              上一步：回購物車
            </Link>
            {/* 2026 修正：原本這裡和右側金額框各有一顆結帳按鈕（功能相同），只保留右側固定在畫面上的「確認結帳」 */}
          </div>
        </div>
        <MaoCartShopTotal
          sendOrder={POSTorderInfo}
          submitting={submitting}
          onSelectCoupon={id => setCouponItemId(id)}
          postDiscount={() => {}}
          CatchCoupon={() => {}}
        />
      </div>
    </>
  )
}

const mapStateToProps = store => {
  return {
    //購物車內容
    AddItem: store.AddItem,
    Userdata: store.getMemberID,
  }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      saveOrderBuyerInfo,
      DelCart,
      CalShopCart,
      submitCheckout,
      getserverMember,
    },
    dispatch
  )
}
export default connect(mapStateToProps, mapDispatchToProps)(OrderInfo)
