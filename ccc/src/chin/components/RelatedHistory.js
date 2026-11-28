import React,{useState,useEffect} from 'react'
import Slider from "react-slick"
//classnames
import classNames from 'classnames'
import {BrowserRouter as Router,Route,Link,Switch,withRouter} from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'

import { FiHeart ,FiShoppingBag} from 'react-icons/fi'
import {
  IoIosStarOutline,
  IoIosStar,
} from 'react-icons/io'
//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import {fromServerMbLikeData,addMbLikeData,delMbLikeData} from '../../stacey/actions/couponAction'
// 2026 修正：卡片上的愛心／購物袋接上既有的收藏與購物車 action；瀏覽紀錄改用共用工具
import {AddCartNewItem_sendcal} from '../../mao/actions/ShopCartAction'
import {recordHistory,clearHistory} from '../utils/chinUtils'
import { fetchProducts } from '../../api/products' // 2026 商品 API 重構
import Swal from 'sweetalert2'

function RelatedHistory(props){
const [newHisitem,setNewHisitem]=useState([])
const [hisrelitem,setHisrelitem]=useState(false)
const Itemhis = useSelector(state => state.getItemNamehis)
const itemsCategoryId = useSelector(state => state.getitemCategoryId)
const dispatch = useDispatch()
const dataname = props.data[0]?props.data[0].name:''
let dataitemCategoryId = props.data[0]?props.data[0].itemCategoryId:''
const currentId = props.data[0]?props.data[0].itemId:''

const itemClassName = classNames('chin-historicalrecord', {
  active:hisrelitem 
})

//會員id
const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

async function ItemToLocalStorage(value) {

  const currentHisitem = JSON.parse(localStorage.getItem('hisitem')) || []
  if(currentHisitem.length===0){
    const newHisitem = [...currentHisitem, value]
    localStorage.setItem('hisitem', JSON.stringify(newHisitem))
  }

  let box=[]
  currentHisitem.map((val,ind)=>{
    box.push(val.itemId)
  })
    let index = box.findIndex(e=>e==value.itemId)
    if(index === -1){
      const newHisitem = [...currentHisitem, value]
      localStorage.setItem('hisitem', JSON.stringify(newHisitem))
    }else{console.log('asdsadasdsd')}
  // 設定資料
  setNewHisitem(newHisitem)
}
async function getItemToLocalStorage() {

  const currentHisitem = localStorage.getItem('hisitem') || []

  // 設定資料
  if(currentHisitem.length > 0){
    setNewHisitem(JSON.parse(currentHisitem))
  }else{
    setNewHisitem([])
  }

}
  function SamplePrevArrow(props) {
    const { className, style, onClick } = props;
    return (
        <img src="/chin-img/chevron-left.svg"
          className="chin-hiarr" onClick={onClick}/>
    );
  }
  function SampleNextArrow(props) {

    const { className, style, onClick } = props;
    return (
        <img src="/chin-img/chevron-right.svg"
          className="chin-hiarr2" onClick={onClick}/>
    );
  }

  const settings = {
    infinite: false,
    speed: 500,
    slidesToShow: 4,
    slidesToScroll: 4,
    initialSlide: 0,
    nextArrow: <SampleNextArrow />,
    prevArrow: <SamplePrevArrow />,
    responsive: [
      {
        breakpoint: 1024,
        settings: {
          slidesToShow: 3,
          slidesToScroll: 3,
          infinite: true,
          dots: true
        }
      },
      {
        breakpoint: 600,
        settings: {
          slidesToShow: 2,
          slidesToScroll: 2,
          initialSlide: 2
        }
      },
      {
        breakpoint: 480,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1
        }
      }
    ]
  };
  const showItemshis = val => {
    return { type: 'SHOW_ITEMSHIS', value: val }
  }
  // 2026 商品 API 重構：同品牌商品改用 GET /api/products?brand=（排除目前這件）
  async function formServerItemshis(val) {
    if(!val) return // 商品還沒載入時不查（避免查回全部商品）
    try {
      const res = await fetchProducts({ brand: val, exclude: currentId, pageSize: 24 })
      dispatch(showItemshis(res.data))
    } catch (e) {
      dispatch(showItemshis([]))
    }
  }
  const showitemCategoryId = val => {
    return { type: 'SHOW_ITEMSCATEGORY', value: val }
  }
  // 2026 商品 API 重構：同分類商品改用 GET /api/products?category=（排除目前這件）
  async function formServeritemCategoryId(val) {
    if(!val) return
    try {
      const res = await fetchProducts({ category: val, exclude: currentId, pageSize: 24 })
      dispatch(showitemCategoryId(res.data))
    } catch (e) {
      dispatch(showitemCategoryId([]))
    }
  }
  useEffect(() => {
    formServeritemCategoryId(dataitemCategoryId)
    formServerItemshis(dataname)
    // 2026 修正：進入商品頁就寫入瀏覽紀錄（原本只有從「相關商品」點進來才記錄）
    if(props.data[0]) recordHistory(props.data[0])
    getItemToLocalStorage()
  }, [props.data])

  // 2026 修正：愛心＝加入／取消我的最愛（需登入），購物袋＝加入購物車
  const toggleLike = (val, mbLike) => {
    if(!mb_id){
      alert('請先登入')
      return
    }
    mbLike ? props.delMbLikeData(mb_id,val) : props.addMbLikeData(mb_id,val)
    Swal.fire({ position:'center', icon: mbLike ? 'error' : 'success', title: mbLike ? '已取消我的最愛' : '已加入我的最愛', showConfirmButton:false, timer:1000 })
  }
  const addCart = val => {
    props.AddCartNewItem_sendcal(val, props.AddItem)
    Swal.fire({ position:'center', icon:'success', title:'已加入購物車', showConfirmButton:false, timer:1000 })
  }
  // 2026 修正：清除瀏覽紀錄
  const clearHis = () => {
    clearHistory()
    setNewHisitem([])
  }

  
    return(
        <>
        <div className={itemClassName}>
          <button className="chin-hisrel1" onClick={()=>{setHisrelitem(false)}}>相關商品</button>
          <button className="chin-hisrel2" onClick={()=>{setHisrelitem(true)}}>歷史紀錄</button>
          {hisrelitem && newHisitem.length ? <button className="chin-hisrel2" onClick={clearHis}>清除紀錄</button> : ''}
          <div className="chin-borderbottom"></div>
        </div>
      <div className="chin-relatedproducts">
      {hisrelitem?
      <>
        {newHisitem.length<5?
        <img src="/chin-img/chevron-left.svg"
          className="chin-hiarr"/>:''}
        <Slider {...settings}>
            {newHisitem.map((val,ind)=>{
              //判斷是否我的最愛
              let mbLike = false
              if(props.mbLikeData.findIndex((v)=>v.itemId === val.itemId) > -1 ){
                mbLike = true
              }
              return(<div className="chin-commodity2">
                            <div className="chin-commodity-item2">
                              <ul className="chin-star-heart-bag2">
                                <li>
                                  <IoIosStar className="chin-star2"/>
                                </li>
                                <li>
                                  <IoIosStar className="chin-star2"/>
                                </li>
                                <li>
                                  <IoIosStar className="chin-star2" />
                                </li>
                                <li>
                                  <IoIosStar className="chin-star2" />
                                </li>
                                <li>
                                  <IoIosStar className="chin-star2" />
                                </li>
                                <li className="chin-heart-bag2">
                                  <FiHeart className={`chin-heart2 ${mbLike ? 'Mao-like-red':''}`} onClick={()=>toggleLike(val, mbLike)} />
                                  <img className="chin-bag2" src="/chin-img/shopping-bag.svg"  alt="" onClick={()=>addCart(val)} />
                                </li>
                              </ul>
                              <Link to={'/commidty/'+ val.itemId}>
                                <img className="chin-watch2"  src={`/chin-img/images/${val.itemName}/${val.itemImg}`}  alt="" />
                                <h6>{val.name}</h6>
                                <p>{val.itemName}</p>
                                <h5>NT{val.itemPrice}</h5>
                              </Link>
                            </div>
                          </div>)
            })}
      </Slider>
      {newHisitem.length<5?
      <img src="/chin-img/chevron-right.svg"
          className="chin-hiarr2"/>:''}
            </>
        :
        <Slider {...settings}>
          {Itemhis.length < 5 ?
            itemsCategoryId.map((val,ind)=>{
              //判斷是否我的最愛
              let mbLike = false
              if(props.mbLikeData.findIndex((v)=>v.itemId === val.itemId) > -1 ){
                mbLike = true
              }
            return(<div className="chin-commodity2">
                      <div className="chin-commodity-item2">
                        <ul className="chin-star-heart-bag2">
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li>
                            <IoIosStar className="chin-star2" />
                          </li>
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li>
                            <IoIosStar className="chin-star2" />
                          </li>
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li className="chin-heart-bag2">
                            <FiHeart className={`chin-heart2 ${mbLike ? 'Mao-like-red':''}`} onClick={()=>toggleLike(val, mbLike)} />
                            <img className="chin-bag2" src="/chin-img/shopping-bag.svg"  alt="" onClick={()=>addCart(val)} />
                          </li>
                        </ul>
                        <Link to={'/commidty/'+ val.itemId} onClick={()=>{ItemToLocalStorage(val)}}>
                          <img className="chin-watch2"  src={`/chin-img/images/${val.itemName}/${val.itemImg}`}  alt="" />
                          <h6>{val.name}</h6>
                          <p>{val.itemName}</p>
                          <h5>NT{val.itemPrice}</h5>
                        </Link>
                      </div>
                    </div>)
          })
          :
          Itemhis.map((val,ind)=>{
            // 2026 修正：這組卡片也判斷是否已收藏
            let mbLike = props.mbLikeData.findIndex((v)=>v.itemId === val.itemId) > -1
            return(<div className="chin-commodity2">
                      <div className="chin-commodity-item2">
                        <ul className="chin-star-heart-bag2">
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li>
                            <IoIosStar className="chin-star2" />
                          </li>
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li>
                            <IoIosStar className="chin-star2" />
                          </li>
                          <li>
                            <IoIosStar className="chin-star2"/>
                          </li>
                          <li className="chin-heart-bag2">
                            <FiHeart className={`chin-heart2 ${mbLike ? 'Mao-like-red':''}`} onClick={()=>toggleLike(val, mbLike)} />
                            <img className="chin-bag2" src="/chin-img/shopping-bag.svg"  alt="" onClick={()=>addCart(val)} />
                          </li>
                        </ul>
                        <Link to={'/commidty/'+ val.itemId} onClick={()=>{ItemToLocalStorage(val)}}>
                          <img className="chin-watch2"  src={`/chin-img/images/${val.itemName}/${val.itemImg}`}  alt="" />
                          <h6>{val.name}</h6>
                          <p>{val.itemName}</p>
                          <h5>NT{val.itemPrice}</h5>
                        </Link>
                      </div>
                    </div>)
          })
        }
        </Slider>
      }
      </div>
      </>
    )
}


// 選擇對應的reducer
const mapStateToProps = store => {
  return { mbLikeData:store.memberLikeData,
           AddItem: store.AddItem,
         }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      fromServerMbLikeData,
      addMbLikeData,
      delMbLikeData,
      AddCartNewItem_sendcal,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(RelatedHistory)
)