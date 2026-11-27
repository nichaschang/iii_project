import React, { useState, useEffect } from 'react'
import './css/mao.scss'
import './css/ShopCartList.scss'
import MaoCartShopTotal from './component/MaoCartShopTotal'
import { withRouter } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
  getShopCart,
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
import './css/MaoAD.scss'
import PicSlide from './component/PicSlide'
import MaoMoveIcon from './MaoMoveIcon'

function ShopCartList(props) {


  const [loaded, setLoaded] = useState(false)
  const [newItem,setNewItem] =useState(false)
  const currentHisitem = localStorage.getItem('hisitem') || []
  
  useEffect(() => {
    setLoaded(true)
  }, [])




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

  // 購物車內容
  const dataList = props.AddItem.map((v, i) => {
    return (
      <li key={v.itemId} className="Mao-shopcart-check-item">
        <img
          src={`/chin-img/images/${v.itemName}/${v.itemImg}`}
          alt=""
          style={{ width: '100px', height: '100px' }}
        />
        <div className="Mao-shopcart-check-item-info">
          <p>{v.itemName}</p>
          <div>
            <p style={{ width: '25%' }}>{v.itemPrice}</p>
            <div className="Mao-shopcart-check-item-count">
              <button
                className="Mao-btn-amount"
                onClick={() => {
                  props.AddCartItem(false, v.itemId, props.AddItem)
                }}
              >
                -
              </button>
              <input
                placeholder=""
                value={v.count}
                type="text"
                inputMode="numeric"
                onChange={e => {
                  // 可直接輸入數量，限制在 1～庫存
                  const typed = e.target.value.replace(/[^0-9]/g, '')
                  if (typed !== '') props.SetCartItemCount(v.itemId, typed, props.AddItem)
                }}
              />
              <button
                className="Mao-btn-amount"
                onClick={() => {
                  props.AddCartItem(true, v.itemId, props.AddItem)
                }}
              >
                +
              </button>
            </div>
          </div>
        </div>
        <div className="Mao-shopcart-check-item-action">
          <button
            className="Mao-btn-amount-whiteDel Mao-btn-amount-white-my"
            onClick={() => {
              props.DelCartItem(i, props.AddItem)
            }}
          >
            <FaRegTrashAlt
              className="Mao-del-img"
            />
            <span>刪除</span>
            <div className="Mao-btn-show"></div>
            <div className="Mao-btn-showL"></div>
          </button>
          <button
            className="Mao-btn-amount-whiteLike Mao-btn-amount-white-my"
            onClick={() => {
              moveToFavorite(i, v)
            }}
          >
            <FiHeart className="Mao-btn-in-favor"/>
            <span>下次購買</span>
            <div className="Mao-btn-show"></div>
            <div className="Mao-btn-showL"></div>
          </button>
        </div>
      </li>
    )
  })
  // 如果沒有購物車內沒有品項顯示的畫面
  const CartNoItem = (
    <div>
      <MaoMoveIcon />
      </div>
  )
  const CartNoItemTotal = <div className="Mao-Total-Box-none"></div>
  const ADrand =<PicSlide />
  const [getCard,setGetCard]=useState(false)

  return (
    <>
      <div className="Mao-shopcart-list-outsidest">
        <ul className="Mao-shopcart-check-item-ul">
          {props.AddItem.length > 0 ? dataList :
      <MaoMoveIcon />}
        </ul>
        {props.AddItem.length > 0 ? <MaoCartShopTotal /> : ADrand}
      </div>
      <ProductSlide 
      getdata={newItem} //hook
      sendData={items=>{ //func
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
      getShopCart,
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
