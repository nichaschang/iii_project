import React, { useEffect, useState } from 'react'
import { withRouter } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import './css/mao.scss'
import '../chin/chin-css/items.scss'
import { fromServerMbLikeData } from '../stacey/actions/couponAction'
import { fetchProducts } from '../api/products'
import Slider from 'react-slick'
import MaoItemList from './component/MaoItemList'

// 推薦產品輪播（購物車頁、我的收藏頁下方）
// 2026 改寫：
// - 原本從 /items/allitems 隨機抽 24 件，會推薦購物車裡已有的商品，也和購物車內容無關；
//   改成依購物車裡最多的分類推薦熱門商品，並排除購物車裡的商品（購物車是空的就推薦全站熱門）。
// - 原本桌機（4 張）與手機（1 張）兩組輪播同時存在、商品渲染兩次；改成一組輪播，依寬度調整張數。
// - autoplay 原本是無效的字串 'auto'，改成不自動輪播（使用者自己左右切換）。
const SIZE = 12

function SlideArrow({ onClick, dir }) {
  return (
    <img
      src={dir === 'prev' ? '/chin-img/chevron-left.svg' : '/chin-img/chevron-right.svg'}
      className={dir === 'prev' ? 'chin-arr' : 'chin-arr2'}
      onClick={onClick}
      alt={dir === 'prev' ? '上一組' : '下一組'}
      role="button"
    />
  )
}

const settings = {
  swipeToSlide: true,
  infinite: false,
  slidesToShow: 4,
  slidesToScroll: 4,
  prevArrow: <SlideArrow dir="prev" />,
  nextArrow: <SlideArrow dir="next" />,
  responsive: [
    { breakpoint: 1200, settings: { slidesToShow: 3, slidesToScroll: 3 } },
    { breakpoint: 900, settings: { slidesToShow: 2, slidesToScroll: 2 } },
    { breakpoint: 560, settings: { slidesToShow: 1, slidesToScroll: 1 } },
  ],
}

// 購物車裡數量最多的分類
function mainCategory(cart) {
  const count = {}
  cart.forEach(v => {
    if (v.itemCategoryId) count[v.itemCategoryId] = (count[v.itemCategoryId] || 0) + (Number(v.count) || 1)
  })
  const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0]
  return top || ''
}

function ProductSlide(props) {
  const [items, setItems] = useState([])
  const [category, setCategory] = useState('')

  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

  useEffect(() => {
    if (mb_id) props.fromServerMbLikeData(mb_id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 購物車商品組成改變時才重新推薦（數量改變不影響）
  const cart = Array.isArray(props.AddItem) ? props.AddItem : []
  const cartKey = cart
    .map(v => v.itemId)
    .sort((a, b) => a - b)
    .join(',')

  useEffect(() => {
    let alive = true
    const exclude = cart.map(v => v.itemId)
    const main = mainCategory(cart)
    async function load() {
      let list = []
      if (main) {
        const r = await fetchProducts({ category: main, exclude, sort: 'hot', pageSize: SIZE }).catch(() => null)
        list = r ? r.data : []
      }
      // 同分類不夠時用全站熱門補滿
      if (list.length < SIZE) {
        const r = await fetchProducts({ exclude: [...exclude, ...list.map(v => v.itemId)], sort: 'hot', pageSize: SIZE - list.length }).catch(() => null)
        list = list.concat(r ? r.data : [])
      }
      if (alive) {
        setItems(list)
        setCategory(main)
      }
    }
    load()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey])

  const favorites = Array.isArray(props.MyFavorite) ? props.MyFavorite : []

  if (!items.length) return null

  return (
    <div className="Mao-productSlide-box">
      <h2 className="Mao-productSlide-title">推薦產品</h2>
      <p className="Mao-productSlide-note">
        {category ? `依購物車裡的「${category}」推薦熱門商品` : '全站熱門商品'}
      </p>
      <div className="Mao-slide">
        <Slider {...settings}>
          {items.map(v => (
            <MaoItemList
              key={v.itemId}
              data={v}
              sendFunc={value => props.sendData && props.sendData(value)}
              forChange={props.getdata}
              mbLike={favorites.some(f => f.itemId === v.itemId)}
            />
          ))}
        </Slider>
      </div>
    </div>
  )
}

const mapStateToProps = store => {
  return {
    AddItem: store.AddItem,
    MyFavorite: store.memberLikeData,
  }
}

const mapDispatchToProps = dispatch => {
  return bindActionCreators({ fromServerMbLikeData }, dispatch)
}

export default withRouter(connect(mapStateToProps, mapDispatchToProps)(ProductSlide))
