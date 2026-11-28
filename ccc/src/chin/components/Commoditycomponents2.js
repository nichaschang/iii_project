import React,{useState, useEffect} from 'react'
import { Link} from 'react-router-dom'
//classnames
import classNames from 'classnames'
//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import { ItemscompareNo} from '../actions/itemsActions'
import Swal from 'sweetalert2'

function Commoditycomponents(props){

  // 2026 修正：是否已選取直接由比較清單（store）判斷，不再自己記狀態，避免與清單不同步造成重複／殘留
  const compatrtrue = props.compare.some(v => v.itemId === props.data.itemId)
  const CompareClassName = classNames('chin-commodity-item-compare', {
    active:compatrtrue 
  })
  // const course = document.querySelector('.chin-commodity-item-compare').classList.add('chin-zzzzzzzzzz')
  // props.compare.length>4?CompareClassName:'chin-commmmmm'
    return(
        <>
            {/* 2026 修正：原本右上角只有一個「＋」圖示，改成明確的「加入比較／移除比較」按鈕，用顏色區分狀態 */}
            <div className={CompareClassName} onClick={()=>{
                                                            // 已滿 4 件時提示，其餘交給 ItemscompareNo（去重、同分類）
                                                            if(!compatrtrue && props.compare.length >= 4){
                                                              Swal.fire({ icon:'info', title:'最多比較 4 件商品', showConfirmButton:false, timer:1200 })
                                                              return
                                                            }
                                                            props.ItemscompareNo(!compatrtrue,props.data,props.compare)
                                                           }}>
                <button type="button" className={`chin-compare-toggle${compatrtrue ? ' is-added' : ''}`} aria-pressed={compatrtrue}>
                    {compatrtrue ? '✓ 移除比較' : '＋ 加入比較'}
                </button>
                <ul className="chin-star-heart-bag">
                </ul>
                <img className="chin-watchs" src={`./chin-img/images/${props.data.itemName}/${props.data.itemImg}`} alt=""/>
                <h6>{props.data.name}</h6>
                <h4>{props.data.itemName}</h4>
                <h5>NT{props.data.itemPrice}</h5>
            </div>
        </>
    )
}
const mapStateToProps = store => {
    return { compare: store.getItemscompare}
  }
  
  //action
  const mapDispatchToProps = dispatch => {
    return bindActionCreators(
      {
        ItemscompareNo,
      },
      dispatch
    )
  }
  
  export default connect(mapStateToProps, mapDispatchToProps)(Commoditycomponents)
  