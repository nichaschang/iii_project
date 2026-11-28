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
import { formServerItemsData, ResetListItemName,ResetListItemNameCom,ItemscompareNo } from './actions/itemsActions'
import {fromServerMbLikeData} from '../stacey/actions/couponAction'
import { filterItems } from './utils/chinUtils' // 2026 修正：共用篩選
import Pagination, { usePagination } from './components/Pagination' // 2026 修正：商品分頁


function Actioncamera(props) {
  const [englishnameActioncamera, setEnglishnameActioncamera] = useState('ACTION CAMERA')
  const [delitems,setDelitems] = useState()
  const [commodity, setCommdity] = useState(false)
  const [commodityPrice, setCommdityPrice] = useState(false)

  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0




  useEffect(() => {
    props.formServerItemsData('actioncamera')
    if(mb_id) {
      props.fromServerMbLikeData(mb_id)
    }
    return ()=> props.ResetListItemName()
  }, [])


  // 2026 修正：品牌與價格篩選改為同時套用（AND），價格用數字比較；比較模式也套用同樣的篩選
  const filteredData = filterItems(props.data, props.actioncamera, props.ItemPrice, props.ItemPrice2)
  // 2026 修正：每頁 12 件；篩選、排序改變時回到第一頁
  const pager = usePagination(filteredData, 12, [props.data, props.actioncamera, props.ItemPrice, props.ItemPrice2])

  const itemlist = pager.pageItems.map((val, ind) => {
    //判斷是否我的最愛
    let mbLike = false
    if(props.mbLikeData.findIndex((v)=>v.itemId === val.itemId) > -1 ){
      mbLike = true
    }
    return <Commoditycomponents key={val.itemId} data={val} arrIndex={ind} mbLike={mbLike}/>
  })

  const commodityItems = pager.pageItems.map((val, ind) => {
    return <Commoditycomponents2 key={val.itemId} data={val} arrIndex={ind} delitems={delitems} sendx={v=>{setDelitems(v)}}/>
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
              englishname={englishnameActioncamera}
              test={commodity}
              sendText={text => {
                setCommdity(text)
              }}
            />
            <div className="chin-commodity">
            {/* 2026 修正：統一使用篩選後的清單，沒有結果時顯示提示 */}
              {filteredData.length === 0 && props.data.length > 0 ? <p className="chin-no-result">沒有符合條件的商品</p> : commodity ? commodityItems : itemlist}
              {/* {commodity
                ? props.actioncamera.length
                  ? commodityItems
                  : allcommodityItems
                : props.actioncamera.length
                ? itemlist
                : allitemlist} */}
            </div>
            <Pagination pager={pager} scrollTargetSelector=".chin-commodity-title" />
            {commodity ? (
              <div className="chin-article">
                <div className="chin-itemcompares">
                {props.compare.map((val,ind)=>{
                  return(
                      <div className="chin-compares" key={val.itemId}>
                        <img src="./chin-img/x.svg" className="chin-x" onClick={()=>{
                                                                                props.ItemscompareNo(false,val,props.compare)
                                                                                setDelitems(val.itemId)
                                                                                }}/>
                        <div><img src={`/chin-img/images/${val.itemName}/${val.itemImg}`} className="chin-watch3"/></div>
                        <span>{val.itemName}</span>
                      </div>
                      )
                })}
                </div>
                <div className="chin-button-compares">{props.compare.length>1?
                  <Link to="/Comparepagesactioncamera" className="chin-com-a"><button>功能比較</button></Link>:
                    // 2026 修正：少於 2 件時不包 Link，避免點到仍跳到空的比較頁
                    <button disabled style={{cursor:"no-drop"}}>功能比較</button>}
                    {/* 2026 修正：可一鍵清空比較清單 */}
                    <button onClick={()=>{props.ResetListItemNameCom()}}>清空</button>
                    <button onClick={()=>{setCommdity(!commodity)
                                        props.ResetListItemNameCom()}}>關閉</button>
                </div>
              </div>
            ) : (
             ''
            )}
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
          actioncamera: store.getListitemName,
          ItemPrice: store.getListitemPrice,
          ItemPrice2:store.getListitemPrice2,
          compare:store.getItemscompare,
          mbLikeData:store.memberLikeData,
          rest:store.rest}
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      formServerItemsData,
      ResetListItemName,
      ResetListItemNameCom,
      ItemscompareNo,
      fromServerMbLikeData,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(Actioncamera)
)
