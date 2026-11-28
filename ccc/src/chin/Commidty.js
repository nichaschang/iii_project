import React, { useState, useEffect } from 'react'
import {BrowserRouter as Router,Route,Link,Switch,withRouter} from 'react-router-dom'
import './chin-css/commidty.scss'
import '../css/main.scss'

//components
import ProductDescription from './components/ProductDescription'
import DescriptionTechnique from './components/DescriptionTechnique'
import UserComment from './components/UserComment'
import RelatedHistory from './components/RelatedHistory'
import Bigitem from './components/Bigitem'

//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import { commidtyItemId,multiple_imagesItemId } from './actions/itemsActions'
import {fromServerMbLikeData} from '../stacey/actions/couponAction'


function Commidty(props) {
  // console.log('back', props.data)

  const itemId = props.match.params.itemId ? props.match.params.itemId : ''

  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

  let mbLike = false
  // 2026 修正：記錄載入狀態，查無商品時顯示「找不到商品」而不是空白／錯誤
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    setStatus('loading')
    Promise.resolve(props.commidtyItemId(itemId))
      .then(() => setStatus('done'))
      .catch(() => setStatus('done'))

    props.multiple_imagesItemId(itemId)
    if(mb_id) {
      props.fromServerMbLikeData(mb_id)
    }

  }, [itemId])
 
  if(props.mbLikeData && props.data[0]){
    if(props.mbLikeData.findIndex((v)=>v.itemId === props.data[0].itemId) > -1 ){
      mbLike = true
    }
  }


  // 2026 修正：store 內可能還是上一個商品，確認 itemId 相符才算找到
  const found = props.data[0] && String(props.data[0].itemId) === String(itemId)
  if (status === 'loading' && !found) {
    return <main><div className="chin-productdetails"><p>載入中…</p></div></main>
  }
  if (!found) {
    return (
      <main>
        <div className="chin-productdetails" style={{flexDirection:'column',alignItems:'center',padding:'80px 0'}}>
          <h3>404 找不到商品</h3>
          <p>這個商品不存在或已下架。</p>
          <Link to="/">回首頁</Link>
        </div>
      </main>
    )
  }

  return (
    <>
      <main>
        <div>
          <div className="chin-productdetails">
            <Bigitem data={props}/>
            <ProductDescription data={props.data} mbLike={mbLike}/>
          </div>
        </div>
        <DescriptionTechnique data={props.data}/>
        <UserComment/>
        <RelatedHistory data={props.data}/>
      </main>
    </>
  )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { data: store.getItemId ,
           multiple: store.getMultipleItemId,
           AddItem: store.AddItem,
           mbLikeData:store.memberLikeData,
        }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      commidtyItemId,multiple_imagesItemId,fromServerMbLikeData,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(Commidty)
)
