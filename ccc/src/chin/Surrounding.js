import React, { useState, useEffect } from 'react'
import {
  BrowserRouter as Router,
  Route,
  Link,
  Switch,
  withRouter,
} from 'react-router-dom'
//scss
import './chin-css/items.scss'
import '../css/main.scss'
//components
import Commoditycomponents2 from './components/Commoditycomponents2'
import Commoditycomponents from './components/Commoditycomponents'
import Commoditylist from './components/Commoditylist'
import CompareProductSort from './components/CompareProductSort'
//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import { formServerItemsData, ResetListItemName } from './actions/itemsActions'

import {fromServerMbLikeData} from '../stacey/actions/couponAction'
import { filterItems } from './utils/chinUtils' // 2026 修正：共用篩選
import Pagination, { usePagination } from './components/Pagination' // 2026 修正：商品分頁


function Surrounding(props) {
  const [englishnameSurrounding, setEnglishnameSurrounding] = useState(
    'SURROUNDING'
  )

  const [commodityPrice, setCommdityPrice] = useState(false)
  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0





  useEffect(() => {
    props.formServerItemsData('surrounding')
    if(mb_id) {
      props.fromServerMbLikeData(mb_id)
    }
    return ()=> props.ResetListItemName()
  }, [])


  const [commodity, setCommdity] = useState(false)
  // 2026 修正：品牌與價格篩選改為同時套用（AND），價格用數字比較；比較模式也套用同樣的篩選
  const filteredData = filterItems(props.data, props.surrounding, props.ItemPrice, props.ItemPrice2)
  // 2026 修正：每頁 12 件；篩選、排序改變時回到第一頁
  const pager = usePagination(filteredData, 12, [props.data, props.surrounding, props.ItemPrice, props.ItemPrice2])

  const itemlist = pager.pageItems.map((val, ind) => {
    //判斷是否我的最愛
    let mbLike = false
    if(props.mbLikeData.findIndex((v)=>v.itemId === val.itemId) > -1 ){
      mbLike = true
    }
    return <Commoditycomponents key={val.itemId} data={val} arrIndex={ind} mbLike={mbLike}/>
  })

  const commodityItems = pager.pageItems.map((val, ind) => {
    return <Commoditycomponents2 key={val.itemId} data={val} arrIndex={ind}/>
  })

  return (
    <>
      <main className="chin-main">
        <section className="chin-section">
          <Commoditylist data={props.data} price={commodityPrice}  sendprice={v => {
                setCommdityPrice(v)
              }}/>
          <div className="chin-commodity-title">
            <CompareProductSort
              data={props.data}
              englishname={englishnameSurrounding}
              test={commodity}
              sendText={text => {
                setCommdity(text)
              }}
            />
            <div className="chin-commodity">
            {/* 2026 修正：統一使用篩選後的清單，沒有結果時顯示提示 */}
              {filteredData.length === 0 && props.data.length > 0 ? <p className="chin-no-result">沒有符合條件的商品</p> : commodity ? commodityItems : itemlist}
              {/* {commodity
                ? props.surrounding.length
                  ? commodityItems
                  : allcommodityItems
                :  props.surrounding.length
                ? itemlist
                : allitemlist} */}
            </div>
            <Pagination pager={pager} scrollTargetSelector=".chin-commodity-title" />
            <div className="circle">
              <div className="circle1">
                <div className="circle3"></div>
                <div className="circle3"></div>
                <div className="circle3"></div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { data: store.getItems, 
          surrounding: store.getListitemName,
          ItemPrice: store.getListitemPrice,
          ItemPrice2:store.getListitemPrice2,
          mbLikeData:store.memberLikeData,
          rest:store.rest}
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      formServerItemsData,
      ResetListItemName,
      fromServerMbLikeData,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(Surrounding)
)
