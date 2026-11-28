import React, {useRef, useEffect, useState} from 'react'

import '../css/home.scss'
import { FiShoppingBag, FiHeart, FiStar } from "react-icons/fi";
import {Col} from 'react-bootstrap'
import {Link} from 'react-router-dom'
// 2026 修正：愛心／購物袋接上既有的收藏與購物車 action
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import { addMbLikeData, delMbLikeData } from '../../stacey/actions/couponAction'
import { AddCartNewItem_sendcal } from '../../mao/actions/ShopCartAction'
import Swal from 'sweetalert2'

function FeaturedProducts(props){

    // console.log(props)

    // 2026 修正：資料來自 items 表（itemId / name / itemName / itemImg / itemPrice）
    const item = props.item
    const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0
    const fav = props.mbLike
    const bag = props.AddItem.some(v => v.itemId == item.itemId)

    const toggleFav = (e)=>{
        e.preventDefault()
        if(!mb_id){
            alert('請先登入')
            return
        }
        fav ? props.delMbLikeData(mb_id, item) : props.addMbLikeData(mb_id, item)
        Swal.fire({ position:'center', icon: fav ? 'error' : 'success', title: fav ? '已取消我的最愛' : '已加入我的最愛', showConfirmButton:false, timer:1000 })
    }

    const toggleBag = (e)=>{
        e.preventDefault()
        props.AddCartNewItem_sendcal(item, props.AddItem)
        Swal.fire({ position:'center', icon:'success', title:'已加入購物車', showConfirmButton:false, timer:1000 })
    }

    // if(!props.data) return <div>nope</div>

    return(
    <>
        <Col>
            <Link to={`/commidty/${item.itemId}`}>
                <div className="bk-featured-product-item">
                    <div className="bk-featured-img">
                        <img src={`/chin-img/images/${item.itemName}/${item.itemImg}`} alt={item.itemName} />
                    </div>
                    <div className="bk-featured-hover">
                        <div className="bk-featured-icon-list bk-icon">
                            <div role="button" onClick={toggleFav}>
                                <FiHeart className={!fav ? '' : 'active'} />
                            </div>
                            <div role="button" onClick={toggleBag}>
                                <FiShoppingBag className={!bag ? '' : 'active'} />   
                            </div>
                        </div>
                        <div className="bk-featured-stars">
                            <FiStar />
                            <FiStar />
                            <FiStar />
                            <FiStar />
                            <FiStar />
                        </div>
                        <div className="bk-featured-info">
                            <div className="bk-featured-name">
                                <span className="bk-ftr-brand">{item.name}</span>
                                <span className="bk-ftr-product-name">{item.itemName}</span>
                            </div> 
                            <div className="bk-featured-price">NT{item.itemPrice}</div>
                        </div>
                    </div>
                </div>
            </Link>
        </Col>
    </>
    )
}

const mapStateToProps = store => {
    return { AddItem: store.AddItem }
}
const mapDispatchToProps = dispatch => {
    return bindActionCreators({ addMbLikeData, delMbLikeData, AddCartNewItem_sendcal }, dispatch)
}

export default connect(mapStateToProps, mapDispatchToProps)(FeaturedProducts)