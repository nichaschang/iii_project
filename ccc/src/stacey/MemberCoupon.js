import React ,{useEffect ,useState}from 'react'
import { BrowserRouter as Router, Route, Link, Switch ,withRouter } from 'react-router-dom'
import './css/MemberCoupon.scss'
import classNames from 'classnames'
import moment from 'moment'


import MemberSidebar from '../Irene/components/MemberSidebar'
import MemberCouponItem from './components/MemberCouponItem'


//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import {fromServerMemberCouponData} from './actions/couponAction'

function MemberCoupon(props) {

  const [state,setState] = useState('get')

  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0
  

  useEffect(()=>{
    props.fromServerMemberCouponData(mb_id)
  },[])

  // 2026 修正：分頁改成 可使用／已使用／已過期，依伺服器算好的 cpi_status 分類
  // （原本只用 cpi_use 與「到期日 <= 現在+3天」分類：已過期的券後端根本沒回傳、即將過期的券被移出可用清單）
  const buttonStyleForGet = classNames({active:state==='get'})
  const buttonStyleForUse = classNames({active:state==='use'})
  const buttonStyleForExpired = classNames({active:state==='expired'})


  let useList = []
  let expiredList = []
  let getList = []
  // 2026 修正：「即將過期」改成可使用分頁上的提醒數字（3 天內到期），券本身仍留在可使用清單
  const add3daysTime = moment().add(3,'days').valueOf()
  let dueSoonCount = 0

  const data = Array.isArray(props.data) ? props.data : []
  for(let i=0;i<data.length;i++){
    switch(data[i].cpi_status){
      case 'used':
        useList.push(data[i])
        break
      case 'expired':
        expiredList.push(data[i])
        break
      default: // usable、notStarted（尚未開始的券仍列在可使用，卡片上會標示開始日期）
        getList.push(data[i])
        if(data[i].cpi_status === 'usable' && moment(data[i].cp_due).endOf('day').valueOf() <= add3daysTime) dueSoonCount++
    }
  }
  
  // 2026 修正：key 改用 cpi_id（每張領取紀錄唯一），cpi_cp_id 在重複領取的舊資料會撞 key
  const getListData = getList.map((val,ind)=>{
    return <MemberCouponItem key={val.cpi_id} item={val} state={state} />
  })
  const useListData = useList.map((val,ind)=>{
    return <MemberCouponItem key={val.cpi_id} item={val} state={state} />
  })
  const expiredListData = expiredList.map((val,ind)=>{
    return <MemberCouponItem key={val.cpi_id} item={val} state={state} />
  })

  const emptyDiv = (<div className="col-12 text-center py-5">目前沒有優惠券</div>)


  return (
    <>
      <div className="row wrap">
       
     <MemberSidebar />
        {/* <!-- 右邊coupon --> */}
        <div className="col-12 col-lg-9">
        <div className="sty-memberTitle mb-3">
          <h3>我的優惠券</h3>
          <hr />
            <button className={buttonStyleForGet} onClick={()=>{setState('get')}}>可使用
                                {dueSoonCount > 0 && <span className="sty-alertNum" title="3 天內到期">{dueSoonCount}</span>}
                                </button>
                                
            <button className={buttonStyleForUse} onClick={()=>{setState('use')}}>已使用</button>                    
            <button className={buttonStyleForExpired} onClick={()=>{setState('expired')}}>已過期</button>
        </div>
          <div className="row">
            {state === 'get' ? (getListData.length ? getListData : emptyDiv) :''}
            {state === 'use' ? (useListData.length ? useListData : emptyDiv) :''}
            {state === 'expired' ? (expiredListData.length ? expiredListData : emptyDiv) :''}
          </div>
        </div>
      </div>
    </>
  )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { data: store.memberCouponData,
            }
}
//action
const mapDispatchToProps = dispatch =>{
  return bindActionCreators({
    fromServerMemberCouponData
  },dispatch)
}

export default withRouter(connect(mapStateToProps,mapDispatchToProps)(MemberCoupon))
