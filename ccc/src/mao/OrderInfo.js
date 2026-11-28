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

import { getserverMember, askRelogin } from '../Irene/actions/memberAction'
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
  { type: 'Seven-store', name: '7-11超商', desc: '在地圖上選擇取貨門市' },
  { type: 'HiLife', name: '萊爾富', desc: '填寫取貨門市名稱' },
  { type: 'Adress', name: '宅配到府', desc: '填寫收貨地址' },
]
const PAY_TYPES = [
  { type: 'COD', name: '貨到付款', desc: '取貨時付款' },
  { type: 'CreditCard', name: '信用卡一次付清', desc: '示範畫面，不會實際扣款' },
  { type: 'ATM', name: 'ATM轉帳', desc: '' },
]
const INVOICE_TYPES = [
  { type: 'personal-invoice', name: '個人電子發票', desc: '' },
  { type: 'donate', name: '捐贈發票', desc: '' },
  { type: 'company', name: '公司戶電子發票', desc: '需填寫統一編號' },
]
// 驗證失敗時捲到第一個有錯的區塊
const ERROR_SECTIONS = [
  ['buyerName', 'checkout-buyer'],
  ['mobile', 'checkout-buyer'],
  ['shipping', 'checkout-shipping'],
  ['payment', 'checkout-payment'],
  ['invoice', 'checkout-invoice'],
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
      const first = ERROR_SECTIONS.find(([key]) => found[key])
      const el = first && document.getElementById(first[1])
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      Swal.fire({ icon: 'error', title: '資料填寫不完整', text: '請依紅字提示補齊資料', showConfirmButton: false, timer: 1500 })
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
    // 登入後回到結帳頁
    if (result && result.code === 'UNAUTHENTICATED') {
      return askRelogin('重新登入後購物車內容會保留，並回到結帳頁')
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
    errors[key] ? (
      <p className="Mao-checkout-error" role="alert">
        {errors[key]}
      </p>
    ) : (
      ''
    )

  // 輸入欄位：標題、輸入框、錯誤訊息
  const field = (name, label, input) => (
    <div className={`Mao-checkout-field${errors[name] ? ' has-error' : ''}`}>
      <label htmlFor={`checkout-${name}`}>
        {label}
        <span className="Mao-checkout-required">必填</span>
      </label>
      {input}
      {errorText(name)}
    </div>
  )

  // 選項卡片：整張卡都能點，選到的卡片有外框與底色
  const optionGroup = (name, options) => (
    <div className="Mao-checkout-options" role="radiogroup">
      {options.map(v => (
        <label
          key={v.type}
          className={`Mao-checkout-option${form[name] === v.type ? ' is-checked' : ''}`}
          htmlFor={`${name}-${v.type}`}
        >
          <input
            type="radio"
            name={name}
            id={`${name}-${v.type}`}
            checked={form[name] === v.type}
            onChange={() => setField(name, v.type)}
          />
          <span className="Mao-checkout-option-text">
            <b>{v.name}</b>
            {v.desc ? <small>{v.desc}</small> : ''}
          </span>
        </label>
      ))}
    </div>
  )

  const CreditCardInfo = (
    <div className="Mao-checkout-detail" id="creditCardInfo">
      <p className="Mao-checkout-note">信用卡為示範畫面，不會送出卡號，也不會實際扣款。</p>
      <div className="Mao-checkout-card-grid">
        <div className="Mao-checkout-field Mao-checkout-card-number">
          <label>信用卡號</label>
          <div className="Mao-checkout-card-inputs">
            {[0, 1, 2, 3].map(i => (
              <input key={i} type="text" inputMode="numeric" className="form-control" maxLength="4" aria-label={`卡號第 ${i + 1} 段`} />
            ))}
          </div>
        </div>
        <div className="Mao-checkout-field">
          <label>有效期限</label>
          <div className="Mao-checkout-inline">
            <select className="custom-select" aria-label="月">{getMonth()}</select>
            <span>月</span>
            <select className="custom-select" aria-label="年">{getYear()}</select>
            <span>年</span>
          </div>
        </div>
        <div className="Mao-checkout-field">
          <label>檢核碼</label>
          <div className="Mao-checkout-inline">
            <input type="text" inputMode="numeric" className="form-control Mao-checkout-cvc" maxLength="3" aria-label="檢核碼" />
            <span className="Mao-checkout-hint">卡片背面後三碼</span>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <MaoAD step={2} />
      <div className="Mao-checkout">
        <div className="Mao-checkout-main">
          <section className="Mao-checkout-section" id="checkout-buyer">
            <h2 className="Mao-checkout-title">
              <span className="Mao-checkout-num">1</span>訂購人資料
            </h2>
            <div className="Mao-checkout-grid">
              {field(
                'buyerName',
                '訂購人姓名',
                <input
                  type="text"
                  id="checkout-buyerName"
                  className="form-control"
                  placeholder="例如：王小明"
                  autoComplete="name"
                  value={form.buyerName}
                  onChange={e => setField('buyerName', e.target.value)}
                />
              )}
              {field(
                'mobile',
                '手機號碼',
                <input
                  type="tel"
                  id="checkout-mobile"
                  className="form-control"
                  placeholder="09xxxxxxxx"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength="10"
                  value={form.mobile}
                  onChange={e => setField('mobile', e.target.value.replace(/[^0-9]/g, ''))}
                />
              )}
            </div>
            <div className="custom-control custom-checkbox Mao-checkout-same">
              <input
                type="checkbox"
                className="custom-control-input"
                id="customCheck1"
                checked={sameAsMember}
                onChange={e => fillMemberData(e.target.checked)}
              />
              <label className="custom-control-label" htmlFor="customCheck1">
                帶入會員資料
              </label>
            </div>
          </section>

          <section className="Mao-checkout-section" id="checkout-shipping">
            <h2 className="Mao-checkout-title">
              <span className="Mao-checkout-num">2</span>運送方式
              <small className="Mao-checkout-title-note">運費一律 $100</small>
            </h2>
            {optionGroup('shipping', SHIP_TYPES)}
            {form.shipping === 'HiLife' ? (
              <div className="Mao-checkout-detail">
                <div className={`Mao-checkout-field${errors.shipping ? ' has-error' : ''}`}>
                  <label htmlFor="checkout-hilife">取貨門市</label>
                  <input
                    type="text"
                    id="checkout-hilife"
                    className="form-control"
                    placeholder="萊爾富門市名稱，例如：大安和平門市"
                    value={form.hiLifeStore}
                    onChange={e => {
                      setField('hiLifeStore', e.target.value)
                      setErrors(er => ({ ...er, shipping: undefined }))
                    }}
                  />
                </div>
              </div>
            ) : ''}
            {form.shipping === 'Adress' ? (
              <div className="Mao-checkout-detail">
                <div className={`Mao-checkout-field${errors.shipping ? ' has-error' : ''}`}>
                  <label htmlFor="checkout-address">收貨地址</label>
                  <input
                    type="text"
                    id="checkout-address"
                    className="form-control"
                    placeholder="縣市、區、路名與門牌號碼"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={e => {
                      setField('address', e.target.value)
                      setErrors(er => ({ ...er, shipping: undefined }))
                    }}
                  />
                </div>
              </div>
            ) : ''}
            <div className="Mao-checkout-detail" style={{ display: form.shipping === 'Seven-store' ? 'block' : 'none' }}>
              <div className={`Mao-checkout-store${choose711 ? ' is-chosen' : ''}`}>
                {choose711 ? (
                  <>
                    <small>取貨門市</small>
                    <b>{choose711}</b>
                  </>
                ) : (
                  '請點選地圖上的綠色標記選擇取貨門市'
                )}
              </div>
              <div id="mapid" className="Mao-checkout-map" />
            </div>
            {errorText('shipping')}
          </section>

          <section className="Mao-checkout-section" id="checkout-payment">
            <h2 className="Mao-checkout-title">
              <span className="Mao-checkout-num">3</span>付款方式
            </h2>
            {optionGroup('payment', PAY_TYPES)}
            {errorText('payment')}
            {form.payment === 'CreditCard' ? CreditCardInfo : ''}
          </section>

          <section className="Mao-checkout-section" id="checkout-invoice">
            <h2 className="Mao-checkout-title">
              <span className="Mao-checkout-num">4</span>發票
            </h2>
            {optionGroup('invoice', INVOICE_TYPES)}
            {form.invoice === 'company' ? (
              <div className="Mao-checkout-detail">
                <div className={`Mao-checkout-field Mao-checkout-taxno${errors.invoice ? ' has-error' : ''}`}>
                  <label htmlFor="taxNo">統一編號</label>
                  <input
                    type="text"
                    id="taxNo"
                    className="form-control"
                    inputMode="numeric"
                    placeholder="8 碼數字"
                    maxLength="8"
                    value={form.taxNo}
                    onChange={e => {
                      setField('taxNo', e.target.value.replace(/[^0-9]/g, ''))
                      setErrors(er => ({ ...er, invoice: undefined }))
                    }}
                  />
                </div>
              </div>
            ) : ''}
            {errorText('invoice')}
          </section>

          <div className="Mao-checkout-actions">
            {/* 2026 修正：原本這裡和右側金額框各有一顆結帳按鈕（功能相同），只保留金額框的「確認結帳」 */}
            <Link to="/member/ShopCartList" className="Mao-order-Info-btn Mao-order-btn-color-white">
              上一步：回購物車
            </Link>
          </div>
        </div>
        <aside className="Mao-checkout-aside">
          <MaoCartShopTotal
            sendOrder={POSTorderInfo}
            submitting={submitting}
            onSelectCoupon={id => setCouponItemId(id)}
            postDiscount={() => {}}
            CatchCoupon={() => {}}
          />
        </aside>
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
