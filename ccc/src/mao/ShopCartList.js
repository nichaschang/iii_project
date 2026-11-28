import React, { useState } from 'react'
import './css/mao.scss'
import './css/ShopCartList.scss'
import MaoCartShopTotal from './component/MaoCartShopTotal'
import { withRouter, Link } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
  AddCart,
  AddCartItem,
  SetCartItemCount,
  DelCartItem,
  CalShopCart,
  Handle_AddMyFavorite,
  ControlDataOne
} from './actions/ShopCartAction'
import { addMbLikeData } from '../stacey/actions/couponAction'
import Swal from 'sweetalert2'
import ProductSlide from './ProductSlide'
import { FaRegTrashAlt } from 'react-icons/fa'
import { FiHeart } from 'react-icons/fi'
import MaoAD from './component/MaoAD'
import './css/OrderInfo.scss' // 與結帳頁共用版面（.Mao-checkout）
import PicSlide from './component/PicSlide'
import MaoMoveIcon from './MaoMoveIcon'

function ShopCartList(props) {
  const [newItem, setNewItem] = useState(false)
  const mb_id = localStorage.getItem('userId') || 0

  // 下次購買（2026 修正）：移到會員收藏資料表，收藏頁才看得到；未登入時不移除
  function moveToFavorite(i, v) {
    if (!mb_id) {
      Swal.fire({ icon: 'info', text: '請先登入，才能把商品留到下次購買' })
      return
    }
    props.addMbLikeData(mb_id, v)
    props.DelCartItem(i, props.AddItem)
  }

  // 價格字串（例如 "$25,495"）轉數字，用來算品項小計
  const priceOf = v => Number(String(v.itemPrice).replace(/[^0-9.]/g, '')) || 0
  const money = n => '$' + Math.round(n).toLocaleString('en-US')
  const itemCount = props.AddItem.reduce((sum, v) => sum + (Number(v.count) || 0), 0)

  // 購物車內容（2026 改寫：商品卡片，顯示單價與品項小計，名稱與圖片可點回商品頁）
  const dataList = props.AddItem.map((v, i) => (
    <li key={v.itemId} className="Mao-cart-item">
      <Link to={`/commidty/${v.itemId}`} className="Mao-cart-item-img">
        <img src={`/chin-img/images/${v.itemName}/${v.itemImg}`} alt={v.itemName} />
      </Link>
      <div className="Mao-cart-item-main">
        <Link to={`/commidty/${v.itemId}`} className="Mao-cart-item-name">
          {v.itemName}
        </Link>
        <div className="Mao-cart-item-price">單價 {money(priceOf(v))}</div>
        <div className="Mao-cart-item-actions">
          <button type="button" onClick={() => props.DelCartItem(i, props.AddItem)}>
            <FaRegTrashAlt />
            刪除
          </button>
          <button type="button" onClick={() => moveToFavorite(i, v)}>
            <FiHeart />
            下次購買
          </button>
        </div>
      </div>
      <div className="Mao-cart-item-side">
        <div className="Mao-cart-qty" role="group" aria-label="數量">
          <button
            type="button"
            aria-label="減少數量"
            disabled={Number(v.count) <= 1}
            onClick={() => props.AddCartItem(false, v.itemId, props.AddItem)}
          >
            −
          </button>
          <input
            value={v.count}
            type="text"
            inputMode="numeric"
            aria-label="數量"
            onChange={e => {
              // 可直接輸入數量，限制在 1～庫存
              const typed = e.target.value.replace(/[^0-9]/g, '')
              if (typed !== '') props.SetCartItemCount(v.itemId, typed, props.AddItem)
            }}
          />
          <button
            type="button"
            aria-label="增加數量"
            onClick={() => props.AddCartItem(true, v.itemId, props.AddItem)}
          >
            +
          </button>
        </div>
        <b className="Mao-cart-item-subtotal">{money(priceOf(v) * (Number(v.count) || 0))}</b>
      </div>
    </li>
  ))

  return (
    <>
      <MaoAD step={1} />
      <div className="Mao-checkout Mao-cart">
        <div className="Mao-checkout-main">
          {props.AddItem.length > 0 ? (
            <section className="Mao-checkout-section">
              <h2 className="Mao-checkout-title">
                購物車
                <small className="Mao-checkout-title-note">共 {itemCount} 件商品</small>
              </h2>
              <ul className="Mao-cart-list">{dataList}</ul>
            </section>
          ) : (
            <section className="Mao-checkout-section Mao-cart-empty">
              <MaoMoveIcon />
              <Link to="/watch" className="Mao-order-Info-btn Mao-order-btn-color-black">
                前往購物
              </Link>
            </section>
          )}
        </div>
        <aside className="Mao-checkout-aside">
          {props.AddItem.length > 0 ? <MaoCartShopTotal /> : <div className="Mao-cart-ad"><PicSlide /></div>}
        </aside>
      </div>
      <ProductSlide
        getdata={newItem} //hook
        sendData={items => {
          //func
          setNewItem(items)
        }}
      />
    </>
  )
}

// 告訴redux該怎麼對應它的store中的state到這個元件的props的哪裡
const mapStateToProps = store => {
  return {
    //購物車內容
    // data: store.getShop,
    AddItem: store.AddItem,
    getRANDitemid:store.getRANDitemid,
    MyFavorite: store.MyFavorite,
    CtrlData: store.ControlDataState,
    getItems:store.getItems
  }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      AddCart,
      AddCartItem,
      SetCartItemCount,
      DelCartItem,
      CalShopCart,
      Handle_AddMyFavorite,
      ControlDataOne,
      addMbLikeData,
    },
    dispatch
  )
}
export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(ShopCartList)
)
