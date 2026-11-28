import React,{useState,useEffect} from 'react'
import classNames from 'classnames'
import { withRouter } from 'react-router-dom';



//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import {goShopping,showDiscountAction} from '../actions/couponAction'


function MemberCouponItem(props){


  //設定優惠券的外觀
  // 2026 修正：已過期的券沿用「已使用」的灰色、不可點樣式（原本的 dueEnd 分頁已移除）
  const disabled = props.state==='use' || props.state==='expired'
  const stateText = props.state==='expired' ? '已過期' : '已使用'
  let couponClassName = classNames('col','col-sm-6','sty-memberCoupon',{
    used:disabled,
  })




//設定優惠字樣
 //連結
 let path = ''
 //目標
 let object = ""
 switch(props.item.cpr_object){
   case 0:
    object = "全部商品"
    path = '/watch'
    break
   case 1:
     object = "穿戴式裝置分類"
     path = '/watch'
    break
   case 2:
     object = "耳機/喇叭分類"
     path = '/headset'
     break
     case 3:
    object = "運動攝影機分類"
    path = '/actioncamera'
    break
    case 4:
     object = "周邊商品分類"
     path = '/surrounding'
    break
    case 5:
     object = "指定商品"
    break
 }
  //條件
  let rule = ""
  switch(props.item.cpr_rule){
    case 0:
      rule = "一律"
     break
    case 1:
      rule = `滿${props.item.cpr_ruleNum}件`
     break
    case 2:
      rule = `滿${props.item.cpr_ruleNum}元`
      break
  }
  //金額
  let discount = ""
  switch(props.item.cpr_discount){
    case 0:
      if(props.item.cpr_discountNum%10===0) props.item.cpr_discountNum /=10
      discount = `打${props.item.cpr_discountNum}折`
     break
    case 1:
      discount = `折扣${props.item.cpr_discountNum}元`
     break
  }

  // 設定按鈕種類
  let buttonType = (<button><span className="">去逛逛</span></button>)

  if(disabled){
    buttonType = (<button><span>{stateText}</span></button>)
  }

  function shopAction (){
    props.showDiscountAction(true,props.item)
    props.goShopping(props.item.cp_vendor) 
    props.history.push(path)
    window.scrollTo({ top: 0 });
  }
 
    return (
        <>
        <div className={couponClassName}>
              <div className="item" onClick={()=>{
                !disabled && shopAction()
              }}>
                <div className="wrapForImg">
                  <img src={`/img/vendors/${props.item.cp_img}`} alt="" />

                  <div className="alreadyGet">
                  </div>
                  <div className="sty-getImg">
                      <img src="/sty-img/get_o.png"/>
                      <p>{stateText}</p>
                  </div>

                <div className="sty-dashed"></div>
                </div>
                <div className="text">
                  <ul>
                  <h3>{props.item.cpr_discount?props.item.cpr_discountNum+'元':props.item.cpr_discountNum+'折'}</h3>
                  <li className="vendorName">[ {props.item.cp_vendor} ]</li>
                    <li>{object}{rule}{discount}</li>
                    {/* 2026 修正：尚未開始的券標示開始日期 */}
                    <li>{props.item.cpi_status==='notStarted' ? `${props.item.cp_start} 起可使用，` : ''}有效至 {props.item.cp_due}</li>
                  </ul>
                </div>
                <div className="button">
                  {buttonType}
                </div>
              </div>
            </div>
        </>
    )
}


//action
const mapDispatchToProps = dispatch =>{
  return bindActionCreators({
    goShopping,showDiscountAction
  },dispatch)
}


export default withRouter(connect(null,mapDispatchToProps)(MemberCouponItem))
