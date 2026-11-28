import React, { useState, useEffect } from 'react'
import '../css/mao.scss'
import '../css/MaoCartShopTotal.scss'
import { withRouter, Link } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
  AddCart,
  AddCartItem,
  DelCartItem,
  calCart,
  CalShopCartTotal,cartCoupon,quoteCart
} from '../actions/ShopCartAction'
import $ from 'jquery'
import { FaTicketAlt } from 'react-icons/fa'
import { TiDeleteOutline } from 'react-icons/ti'
import {MaoCouponType} from '../MaoCouponType'

// 2026 修正：金額統一加千分位（原本小計、總金額顯示 23400，商品卻是 $23,400）
const money = n => '$' + (Math.round(Number(n) || 0)).toLocaleString('en-US')
// 2026 修正：選好的折價券記在瀏覽器，購物車頁與結帳頁共用，換頁不會不見
const SELECTED_COUPON_KEY = 'selectedCouponId'
function MaoCartShopTotal(props) {

  const [shipping, setShipping] = useState(100)
  const [discount, setDiscount] = useState(0)
  const [openCoupon, setOpenCoupon] = useState(true)
  //變化總額主要有hook更改,store的小計金額為最後變動
  const [saveStotal,setSaveStotal]=useState(0)
  //變化總額有hook變動
  const [saveTotal,setSaveTotal]=useState(0)
  let buyerTotal = 0

  //會員
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

  function CalTotal() {
    buyerTotal = props.sTotal + shipping - discount
    props.CalShopCartTotal(buyerTotal)
  }
  let LocalUser=localStorage.getItem('userId')||0
  let CheckrouteName = props.match.path
  //選擇折價券
  function showCoupon() {
    // 2026 修正：改用 class 開關；關閉時完全隱藏且不攔截點擊
    // （原本只把透明度設 0，金額框改為固定在畫面後，看不見的視窗會擋住結帳表單中間的欄位）
    if (openCoupon) {
      $('.Mao-couponBox').addClass('is-open')
      setOpenCoupon(false)
    } else {
      $('.Mao-couponBox').removeClass('is-open')
      setOpenCoupon(true)
    }
  }
  useEffect(() => {
    CalTotal()
    // 2026 修正：移除捲動時出現在畫面頂端的固定金額列（會疊在導覽列上，且與右側金額框重複）；右側金額框改為捲動時固定在畫面上
    $('.Mao-total-box')
      .on('mouseenter', () => {
        $('.Mao-total-box').css({ boxShadow: '0px 10px 12px #999' })
      })
      .on('mouseleave', () => {
        $('.Mao-total-box').css({ boxShadow: 'none' })
     }) 
     //得到store的小計金額
     setSaveStotal(props.sTotal)
     //得到store的總額
     setSaveTotal(props.FinalTotal)

     
  }, [])


  useEffect(() => {
    CalTotal()
    // console.log('discount',discount)
    //確保小計金額變動情形,獲取最新的變動
    setSaveStotal(props.sTotal)
    setSaveTotal(props.FinalTotal)
    // 2026 修正：原本依賴每次重繪都會重新產生的 CalTotal，導致每次重繪都重算並寫回 Redux
  }, [props.AddItem, props.sTotal, shipping, discount])
const totalSort=(
    <ul className="Mao-sort-ul">
    <li className="Mao-line-sortG">
      產品分類選項
    </li>
      <li>
        <Link to="/watch">
          穿戴式裝置
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
      <li>
        <Link to="/headset">
          耳機/喇叭
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
      <li>
        <Link to="/actioncamera">
          運動攝影機
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
      <li>
        <Link to="/surrounding">
          周邊
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
      <li>
        <Link to="/getCoupon">
          優惠券專區
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
      <li>
        <Link to="/stories">
          故事牆
        </Link>
        <div class="Mao-line-sort"></div>
      </li>
    </ul> 
)
  const changeCheckout = (
    <>
      <Link className="Mao-total-box-btn" to="/">
        <div className="Mao-total-show"></div>
        <span style={{ zIndex: 10 }}>繼續購物</span>
      </Link>
        {CheckrouteName == '/OrderInfo' ? (
      // 2026 修正：改成按鈕，送出成功後才由結帳頁跳到訂單明細
      <button type="button" className="Mao-total-box-btn-black" style={{width:'100%'}}
      disabled={props.submitting}
      onClick={()=>{ props.sendOrder && props.sendOrder() }}
      >{props.submitting ? '處理中…' : '確認結帳'}
        <div className="Mao-total-show-black"></div>
      </button>) : ( <Link className="Mao-total-box-btn-black" to="/OrderInfo"
      >前往結帳
        <div className="Mao-total-show-black"></div>
      </Link>)}
      
     
    </>
  )

  // const goshopNow = (
  //   <>
  //     <Link className="Mao-total-box-btn" to="/">
  //       <div className=".Mao-total-show-black"></div>
  //       繼續購物
  //     </Link>
  //   </>
  // )


  // 2026 修正：折扣改由後端 POST /shopCart/quote 試算（與結帳同一套規則）。
  // 原本前端另寫了一份 200 多行的折扣判斷，規則和後端不一致時，畫面金額會和實際扣款不同。
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(SELECTED_COUPON_KEY) || null)
  const [quote, setQuote] = useState(null)
  const cartKey = props.AddItem.map(v => v.itemId + 'x' + v.count).join(',')

  const selectCoupon = id => {
    const v = id ? String(id) : null
    setSelectedId(v)
    if (v) localStorage.setItem(SELECTED_COUPON_KEY, v)
    else localStorage.removeItem(SELECTED_COUPON_KEY)
    props.onSelectCoupon && props.onSelectCoupon(v ? Number(v) : null)
  }

  useEffect(() => {
    // 換頁回來時把記住的券告訴結帳頁
    props.onSelectCoupon && props.onSelectCoupon(selectedId ? Number(selectedId) : null)
    if (mb_id) props.cartCoupon(mb_id)
  }, [])

  // 購物車內容或選的券改變時重新試算
  useEffect(() => {
    let alive = true
    props.quoteCart(props.AddItem.map(v => ({ itemId: v.itemId, count: v.count })), selectedId).then(res => {
      if (!alive || !res || !res.success) return
      setQuote(res)
      setDiscount(res.discount)
      // 已選的券已經不在可用清單（例如用掉了、過期了）就清除選擇
      if (selectedId && res.loggedIn && !res.coupons.some(c => String(c.cpiId) === String(selectedId))) selectCoupon(null)
    })
    return () => {
      alive = false
    }
  }, [cartKey, selectedId])

  const couponStatus = id => (quote && quote.coupons ? quote.coupons.find(c => String(c.cpiId) === String(id)) : null)
  const selectedCoupon = selectedId ? props.saveCoupon.find(c => String(c.cpiId) === String(selectedId)) : null
  const selectedStatus = quote && quote.selectedCoupon
  const couponDOM = props.saveCoupon.map(v => {
    const st = couponStatus(v.cpiId)
    const active = String(v.cpiId) === String(selectedId)
    return (
      <div
        key={v.cpiId}
        onClick={() => selectCoupon(active ? null : v.cpiId)}
        className={`Mao-coupon-text ${active ? 'Mao-coupon-active' : ''} ${st && !st.applicable ? 'is-unavailable' : ''}`}
      >
        {v.slogan}
        {st ? <small className="Mao-coupon-status">{st.applicable ? `可折 ${money(st.discount)}` : st.reason}</small> : ''}
      </div>
    )
  })
  // 這張券適用的購物車商品（由後端判斷）
  const couponProduct = selectedStatus && selectedStatus.eligibleItemIds
    ? props.AddItem.filter(v => selectedStatus.eligibleItemIds.indexOf(v.itemId) > -1)
    : []

let cartItemText=[]
const shopCartItemText=props.AddItem.map((v,i)=>{
  cartItemText.push(
    <Link to={`/commidty/${v.itemId}`}>
    <div className="Mao-shopCart-item-text">
    <img className="chin-watchs" src={`/chin-img/images/${v.itemName}/${v.itemImg}`} alt=""/>
    <div>
    <p>{v.itemName}</p>
      <p>價格：{v.itemPrice}<span className="ml-3">數量：{v.count}</span></p>
    </div>
      
    </div>
    </Link>
  )
})
let couponTargetDOM=[]
const couponTarget=couponProduct.map((v,i)=>{
  couponTargetDOM.push(
      <li className="Mao-coupon-list-img">
      <img className="Mao-coupon-img" src={`/chin-img/images/${v.itemName}/${v.itemImg}`} alt=""/>
      <p>{v.itemName}</p>
      </li>
  )
})
const NofixedDisplay = (
    <>
      <div className="Mao-total-box">
        <p className="Mao-total-box-title">
          <b>TOTAL</b>
        </p>
        <div className="Mao-total-box-title-info">
          <div>
            <b>小計金額</b>
            <span className="float-right">{money(quote ? quote.subtotal : props.sTotal)}</span>
          </div>
          <div>
            <b>運費</b>
            <span className="float-right">{money(quote ? quote.shipCost : shipping)}</span>
          </div>
          <div>
            <b>活動折扣</b>
            <span className="float-right">{discount ? '-' + money(discount) : money(0)}</span>
          </div>
          {selectedCoupon ? (
            <div className={`Mao-total-coupon-chosen${selectedStatus && !selectedStatus.applicable ? ' is-unavailable' : ''}`}>
              已選：{selectedCoupon.slogan}
              {selectedStatus ? (selectedStatus.applicable ? `，折抵 ${money(selectedStatus.discount)}` : `（${selectedStatus.reason}）`) : ''}
            </div>
          ) : ''}
          {quote && quote.stockIssues && quote.stockIssues.length ? (
            <div className="Mao-total-stock-issue">{quote.stockIssues.map(i => <div key={i.itemId}>{i.message}</div>)}</div>
          ) : ''}
          {/* 2026 修正：購物車頁也能選折價券（原本只有結帳頁） */}
          {mb_id?( <label htmlFor="coupon" className="Mao-total-box-title-coupon">
            <div>
              <Link
                className="Mao-total-box-btn Mao-total-box-btn-border-b"
                onClick={() => {
                  showCoupon()
                }}
              >
                <FaTicketAlt />
                <b className="mx-2">選擇折價券</b>
              </Link>
              <div className="Mao-couponBox">
                <TiDeleteOutline
                  className="Mao-coupon-exit"
                  onClick={() => {
                    showCoupon()
                    selectCoupon(null)
                  }}
                />
                <div style={{ margin: '15px' }}></div>
                <div className="Mao-coupon-text-box">
                <div>
                  <div className="Mao-coupon-DOM">
                  {couponDOM}
                  </div>
                  <ul className="Mao-coupon-ullist-img">
                    {couponTargetDOM}
                  </ul>  
                </div>
                <div className="d-flex">
                <button className="Mao-total-box-btn-black" onClick={()=>{
                  showCoupon()
                }
                    }>確認<div className="Mao-total-show-black"></div>
                </button>
                <div style={{width:'270px',marginLeft:'35px',marginTop:'15px'}}>
                <p className="m-0">限定品牌： </p>
                <b style={{fontSize:'22px'}}>{!selectedCoupon ? '—' : (!selectedCoupon.Cname || selectedCoupon.Cname === 'TRIPLEC' ? '全部系列' : selectedCoupon.Cname)}</b>
               </div>
                </div>
                
                
                  
                </div>
              </div>
            </div>
          </label>):''}
         
        </div>
        <p style={{ fontSize: '18px' }}>
          <b>總金額</b>
          <span className="float-right">{money(quote ? quote.total : props.FinalTotal)}</span>
        </p>
        {changeCheckout}
        {CheckrouteName == '/member/ShopCartList' ?totalSort: ( <div className="Mao-shopCart-item-text-box">
       {cartItemText}
        </div>)}
       
        
      </div>
    </>
  )
  return (
    <>
      {NofixedDisplay}
    </>
  )
}
// 告訴redux該怎麼對應它的store中的state到這個元件的props的哪裡
const mapStateToProps = store => {
  return {
    //購物車內容
    data: store.getShop,
    AddItem: store.AddItem,
    Cart: store.displayShopCart,
    sTotal: store.calculator,
    FinalTotal: store.calculator_total,
    saveDiscount:store.saveDiscount,
    // saveCoupon:store.saveCoupon,
    saveCoupon:store.cartCouponData,
  }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      AddCart,
      AddCartItem,
      DelCartItem,
      calCart,
      CalShopCartTotal,cartCoupon,quoteCart
    },
    dispatch
  )
}
export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(MaoCartShopTotal)
)
