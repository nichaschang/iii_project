import React, { useState, useEffect } from 'react'
// 2026 修正：「功能」篩選沒有對應資料，先不顯示
// import Features from '../small components/Features'
import Brand from '../small components/Brand'
// import Price from '../small components/Price'
import Discount from '../small components/Discount'
import { withRouter } from 'react-router-dom'
//classnames
import classNames from 'classnames'
//redux
import { connect ,useDispatch } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import {ListItemPrice,ListItemPrice2,ResetListItemPrice,ResetListItemName} from '../actions/itemsActions'


function Commoditylist(props) {

const [price,setPrice] = useState(false)
const [volume, setVolume] = useState([0,40000]);
// 2026 修正：價格輸入框改為受控元件，重設時能一起清空
const [minInput,setMinInput] = useState('')
const [maxInput,setMaxInput] = useState('')
const PriceClassName= classNames('chin-totalprice',{active:price})
  const dispatch = useDispatch()
  useEffect(()=>{
    return ()=>{
      dispatch({type:'SHOW_DISCOUNT',value:{isShow:false,value:{}}})
      // 2026 修正：離開分類頁時一併清掉價格篩選，避免帶到別的分類
      props.ResetListItemPrice()
    }
  },[])

  
  // 2026 商品 API 重構：列表改成伺服器分頁後，畫面上只有這一頁的商品，
  // 品牌清單改用伺服器回傳的「該分類全部品牌」（props.brands）
  let nameList = props.brands ? [...props.brands] : []
  if (!props.brands) {
    for (let i = 0; i < props.data.length; i++) {
      if (nameList.indexOf(props.data[i].name) === -1) {
        nameList.push(props.data[i].name)
      }
    }
    nameList.sort()
  }

  const Itemprice = function (e){
    props.ListItemPrice({itemPrice:e.target.value})
  }
  const Itemprice2 = function (e){
    props.ListItemPrice2({itemPrice2:e.target.value})
  }
  // 2026 修正：重設篩選＝品牌、價格（含輸入框）全部清空
  const resetFilter = function (){
    setMinInput('')
    setMaxInput('')
    props.ResetListItemPrice()
    props.ResetListItemName()
  }
  return (
    <ul className="chin-commoditylist">
    {/* 2026 修正：「重設篩選」移到篩選區最上方的標題列，捲動時整個篩選區固定在畫面上 */}
    <li className="chin-filter-head">
      <span>篩選條件</span>
      <button type="button" className="chin-reset-filter" onClick={resetFilter}>重設篩選</button>
    </li>
    <li className={PriceClassName} >
                {/* 2026 修正：開合價格面板不再偷偷清掉價格條件（改用下方「重設篩選」） */}
                <div className="chin-price" onClick={()=>{setPrice(!price)
                                                          props.sendprice(!props.price)
                                                          }}>
                    <span>價格</span>
                    <img src="./chin-img/chevron-down-black.svg" alt=""/>
                </div>
                <div className="chin-slide">
                    <div className="chin-price-input">
                        <input type="text" inputMode="numeric" placeholder="$0" value={minInput} onChange={(e)=>setMinInput(e.target.value)} onBlur={(e)=>Itemprice(e)}/>
                        <input type="text" inputMode="numeric" placeholder="$40,000" value={maxInput} onChange={(e)=>setMaxInput(e.target.value)} onBlur={(e)=>Itemprice2(e)}/>
                    </div>
                    {/* {CustomizedSlider()} */}
                </div>
      </li>
      {/* <Price price={props.data} /> */}
      {props.showDiscount.isShow ? <Discount data={props.showDiscount.value}/> : ''}
      <Brand list={nameList} />
      {/* 2026 修正：「功能」篩選沒有後端資料，隱藏 */}
      {/* <Features /> */}
    </ul>
  )
}



// 選擇對應的reducer
const mapStateToProps = store => {
  return { showDiscount: store.showDiscount, 
            ItemPrice: store.getListitemPrice,
          ItemPrice2:store.getListitemPrice2
           }
}
//action
const mapDispatchToProps = dispatch =>{
  return bindActionCreators({
    ListItemPrice,
    ListItemPrice2,
    ResetListItemPrice,
    ResetListItemName
  },dispatch)
}

export default withRouter(
  connect(mapStateToProps,mapDispatchToProps)(Commoditylist)
)


