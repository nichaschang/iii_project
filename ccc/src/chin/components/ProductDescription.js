import React, { useEffect, useState } from 'react'
import { Link, useHistory} from 'react-router-dom'
import {
  IoIosStarOutline,
  IoIosStar,
} from 'react-icons/io'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
    AddCart,
    getShopCart,
    AddCartItem,
    DelCartItem,
    CalShopCart,
    Handle_AddMyFavorite,AddCartNewItem_sendcal} from '../../mao/actions/ShopCartAction'
    
import {addMbLikeData,delMbLikeData} from '../../stacey/actions/couponAction'
// 2026 修正：商品頁「加入比較」沿用列表頁的比較清單
import { ItemscompareNo } from '../actions/itemsActions'
import { COMPARE_PATH } from '../utils/chinUtils'


import { FiHeart ,FiShoppingBag, FiColumns, FiShare2} from 'react-icons/fi'
import Swal from 'sweetalert2'
function ProductDescription(props){

const [forMyfavor,setForMyfavor]=useState(false)

const [alertType,setAlertType]=useState('')

//會員
const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0
const history = useHistory()
const item = props.data[0]
// 2026 修正：評分來自 useritem 平均（後端 ratingAvg / ratingCount）
const ratingAvg = item && item.ratingAvg !== null && item.ratingAvg !== undefined ? Number(item.ratingAvg) : 0
const ratingCount = item && item.ratingCount ? Number(item.ratingCount) : 0

// 2026 修正：立即購買只加入一次（購物車已有就不再加），再前往結帳頁
const buyNow = () => {
  if(!item) return
  if(!props.AddItem.some(v => v.itemId == item.itemId)){
    props.AddCartNewItem_sendcal(item, props.AddItem)
  }
  history.push('/OrderInfo')
}

// 2026 修正：加入比較（去重、同分類由 ItemscompareNo 處理），已有 2 件以上可直接前往比較頁
const comparePath = item ? COMPARE_PATH[item.itemCategoryId] : ''
const inCompare = item ? props.compare.some(v => v.itemId === item.itemId) : false
const addCompare = () => {
  if(!item || !comparePath) return
  const sameCat = props.compare.filter(v => v.itemCategoryId === item.itemCategoryId)
  if(!inCompare && sameCat.length >= 4){
    Swal.fire({ icon:'error', title:'最多比較 4 件商品', showConfirmButton:false, timer:1200 })
    return
  }
  if(!inCompare) props.ItemscompareNo(true, item, props.compare)
  const count = inCompare ? sameCat.length : sameCat.length + 1
  if(count >= 2){
    history.push(comparePath)
  }else{
    Swal.fire({ icon:'success', title:'已加入比較，再選一件同類商品即可比較', showConfirmButton:false, timer:1500 })
  }
}

// 2026 修正：分享（支援 Web Share API 的裝置直接分享，否則複製連結）
const share = () => {
  const url = window.location.href
  if(navigator.share){
    navigator.share({ title: item ? item.itemName : document.title, url }).catch(()=>{})
  }else if(navigator.clipboard){
    navigator.clipboard.writeText(url).then(()=>{
      Swal.fire({ icon:'success', title:'已複製商品連結', showConfirmButton:false, timer:1000 })
    })
  }else{
    window.prompt('複製商品連結', url)
  }
}


const checkAlertType=showTpye=>{
  switch(showTpye){
      case '加入購物車':
          Swal.fire({
              position: 'center',
              icon: 'success',
              title: '已加入購物車',
              showConfirmButton: false,
              timer: 1000
            })
            break
      case '加入我的最愛':
          Swal.fire({
              position: 'center',
              icon:'success',
              title: '已加入我的最愛',
              showConfirmButton: false,
              timer: 1000
            })
            break
            case '已取消我的最愛':
                Swal.fire({
                    position: 'center',
                    icon:'error',
                    title: '已取消我的最愛',
                    showConfirmButton: false,
                    timer: 1000
                  })
                  break
      default:
          break                
  }
}
    return(
        <div className="chin-productname">
        <h6>{props.data[0] ? props.data[0].name : ''}</h6>
        <h5>{props.data[0] ? props.data[0].itemName : ''}</h5>
        <div className="chin-starimg">
          {/* 2026 修正：依實際平均分數顯示星數與評論數 */}
          {[1,2,3,4,5].map(n => n <= Math.round(ratingAvg)
            ? <IoIosStar key={n} style={{width:'25px',height:'25px',color:'#E0A100'}}/>
            : <IoIosStarOutline key={n} style={{width:'25px',height:'25px'}}/>)}
        <span>{ratingCount ? `${ratingAvg.toFixed(1)} (${ratingCount})` : '尚無評論'}</span>
        </div>
        <h4>NT{props.data[0] ? props.data[0].itemPrice : ''}</h4>
        <p>
          {props.data[0] ? props.data[0].itemDescription : ''}
        </p>
        <div className="chin-myfavourite-shopping">
          {/* 2026 修正：收藏／比較／分享改為橫排，放在購物車按鈕上方 */}
          <div className="chin-item-actions">
            <button className="chin-favourite"
            onClick={()=>{
              if(mb_id){
                props.mbLike ? props.delMbLikeData(mb_id,props.data[0]) : props.addMbLikeData(mb_id,props.data[0])
              let info=!props.mbLike?"加入我的最愛":"已取消我的最愛"
              checkAlertType(info)
              }else{
                alert('請先登入')
              }}}>
              <FiHeart className={props.mbLike?'Mao-like-red':''}/>
              <span>{!props.mbLike?"加入我的最愛":"我的最愛"}</span>
            </button>
            {comparePath ? (
            <button className="chin-favourite" onClick={addCompare}>
              <FiColumns/>
              <span>{inCompare ? '前往比較' : '加入比較'}</span>
            </button>
            ) : ''}
            <button className="chin-favourite" onClick={share}>
              <FiShare2/>
              <span>分享</span>
            </button>
          </div>
          <div className="chin-myfavourite">
            <div className="chin-shopping">
              <button  onClick={()=>{
                              props.AddCartNewItem_sendcal(props.data[0],props.AddItem) 
                              checkAlertType("加入購物車")
                            }}>加入購物車</button>
              <Link to='/OrderInfo' onClick={(e)=>{
                              e.preventDefault()
                              buyNow()
                            }}>立即購買</Link>
            </div>
          </div>
        </div>
      </div>
    )
}

const mapStateToProps = store => {
  return {
    AddItem: store.AddItem,
    MyFavorite: store.MyFavorite,
    CtrlData: store.ControlDataState,
    compare: store.getItemscompare,
  }
}


const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      AddCart,
      getShopCart,
      AddCartItem,
      DelCartItem,
      CalShopCart,
      Handle_AddMyFavorite,
      AddCartNewItem_sendcal,
      delMbLikeData,
      addMbLikeData,
      ItemscompareNo,
    },
    dispatch
  )
}
export default connect(mapStateToProps, mapDispatchToProps)(ProductDescription)
// export default ProductDescription