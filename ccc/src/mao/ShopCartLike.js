import React, { useState, useEffect } from 'react'
import './css/mao.scss'
import './css/ShopCartLike.scss'
import ProductSlide from './ProductSlide'
import { withRouter, Link, Redirect } from 'react-router-dom'
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {
  AddCart,
  AddCartItem,
  DelCartItem,
  CalShopCart,
  Handle_AddMyFavorite,
  ControlDataOne,
  AddCartNewItem_sendcal,
} from './actions/ShopCartAction'

import {
  fromServerMbLikeData,
  addMbLikeData,
  delMbLikeData,
} from '../stacey/actions/couponAction'

import './css/MaoAD.scss'
import MemberSidebar from '../Irene/components/MemberSidebar'
import { FaRegTrashAlt } from 'react-icons/fa'
import { FiShoppingBag, FiHeart, FiChevronLeft, FiChevronRight } from 'react-icons/fi'
import Swal from 'sweetalert2'

// 每頁件數：桌機（992px 以上）內容區固定 640px 高，依欄數決定一頁放幾件剛好不捲動；
// 窄螢幕不固定高度，每頁 6 件
const pageSizeFor = w => (w >= 1200 ? 6 : w >= 992 ? 4 : 6)
function usePageSize() {
  const [size, setSize] = useState(() => pageSizeFor(window.innerWidth))
  useEffect(() => {
    const onResize = () => setSize(pageSizeFor(window.innerWidth))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

// 我的收藏（2026 改寫）
// 原本：沒有標題與件數、按鈕很重且「加入購物車」斷成兩行、商品不能點回商品頁、
// 資料載入前先閃一下「趕快去尋找最愛的商品吧！」、加入購物車失敗（超過庫存）仍會從收藏移除。
// 現在：商品卡片格狀排列（圖片、品牌、名稱、價格可點回商品頁），「移到購物車」成功才從收藏移除並提示，
// 「移除」改成次要按鈕；載入中與沒有收藏分別顯示。
function ShopCartLike(props) {
  const [newItem, setNewItem] = useState(false)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const pageSize = usePageSize()

  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

  useEffect(() => {
    if (!mb_id) return
    Promise.resolve(props.fromServerMbLikeData(mb_id)).finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb_id])

  const productOf = v => ({
    itemId: v.itemId,
    name: v.name,
    itemName: v.itemName,
    itemImg: v.itemImg,
    itemPrice: v.itemPrice,
    itemCategoryId: v.itemCategoryId,
    itemQty: v.itemQty,
  })

  const moveToCart = v => {
    const added = props.AddCartNewItem_sendcal(productOf(v), props.AddItem)
    if (added === false) {
      Swal.fire({ icon: 'info', title: '無法加入購物車', text: '購物車裡的數量已達庫存上限' })
      return
    }
    props.delMbLikeData(mb_id, v)
    Swal.fire({ icon: 'success', title: '已移到購物車', showConfirmButton: false, timer: 1200 })
  }

  const removeFavorite = v => {
    Swal.fire({
      icon: 'question',
      text: `要把「${v.itemName}」從收藏移除嗎？`,
      showCancelButton: true,
      confirmButtonText: '移除',
      cancelButtonText: '取消',
    }).then(r => {
      if (r.value) props.delMbLikeData(mb_id, v)
    })
  }

  // 2026 修正：未登入時導向登入頁（原本會因側欄讀不到登入資料而整站白屏）
  if (!mb_id || !localStorage.getItem('userdata')) {
    return <Redirect to="/memberlogin" />
  }

  const favorites = Array.isArray(props.MyFavorite) ? props.MyFavorite : []
  // 2026：多的收藏用分頁，不在固定高度的區塊裡捲動；刪除或換畫面寬度後頁碼超出範圍時退回最後一頁
  const totalPages = Math.max(1, Math.ceil(favorites.length / pageSize))
  const current = Math.min(page, totalPages)
  const pageItems = favorites.slice((current - 1) * pageSize, current * pageSize)

  return (
    <>
      <div className="d-flex flex-wrap">
        <MemberSidebar />
        <div className="Mao-Like-box">
          <div className="Mao-fav-head">
            <h3>我的收藏</h3>
            {!loading ? <span>共 {favorites.length} 件商品{totalPages > 1 ? `・第 ${current} / ${totalPages} 頁` : ''}</span> : ''}
          </div>
          {loading ? (
            <div className="Mao-fav-empty">收藏載入中…</div>
          ) : favorites.length === 0 ? (
            <div className="Mao-fav-empty">
              <FiHeart className="Mao-fav-empty-icon" />
              <p>還沒有收藏的商品</p>
              <small>在商品頁按「加入我的最愛」，商品就會出現在這裡</small>
              <Link to="/watch" className="Mao-fav-btn is-primary">
                去逛逛
              </Link>
            </div>
          ) : (
            <>
            <ul className="Mao-fav-grid">
              {pageItems.map(v => (
                <li key={v.itemId} className="Mao-fav-card">
                  <Link to={`/commidty/${v.itemId}`} className="Mao-fav-img">
                    <img src={`/chin-img/images/${v.itemName}/${v.itemImg}`} alt={v.itemName} />
                  </Link>
                  <div className="Mao-fav-info">
                    <small>{v.name}</small>
                    <Link to={`/commidty/${v.itemId}`} className="Mao-fav-name">
                      {v.itemName}
                    </Link>
                  </div>
                  {/* 價格與按鈕同一列；桌機按鈕只顯示圖示（滑過顯示說明），手機顯示文字 */}
                  <div className="Mao-fav-bottom">
                    <b className="Mao-fav-price">{v.itemPrice}</b>
                    <div className="Mao-fav-actions">
                      <button
                        type="button"
                        className="Mao-fav-btn is-primary"
                        aria-label={`把 ${v.itemName} 移到購物車`}
                        title="移到購物車"
                        onClick={() => moveToCart(v)}
                      >
                        <FiShoppingBag />
                        <span className="Mao-fav-btn-text">移到購物車</span>
                      </button>
                      <button
                        type="button"
                        className="Mao-fav-btn Mao-fav-remove"
                        aria-label={`從收藏移除 ${v.itemName}`}
                        title="從收藏移除"
                        onClick={() => removeFavorite(v)}
                      >
                        <FaRegTrashAlt />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {totalPages > 1 ? (
              <nav className="Mao-fav-pager" aria-label="收藏分頁">
                <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="上一頁">
                  <FiChevronLeft />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
                  <button
                    key={n}
                    type="button"
                    className={n === current ? 'is-active' : ''}
                    aria-current={n === current ? 'page' : undefined}
                    onClick={() => setPage(n)}
                  >
                    {n}
                  </button>
                ))}
                <button type="button" disabled={current === totalPages} onClick={() => setPage(current + 1)} aria-label="下一頁">
                  <FiChevronRight />
                </button>
              </nav>
            ) : (
              ''
            )}
            </>
          )}
        </div>
      </div>
      <ProductSlide
        getdata={newItem} //hook
        sendData={items => {
          //func
          setNewItem(items)
        }}
      />
    </>
  )
}

// 告訴redux該怎麼對應它的store中的state到這個元件的props的哪裡
const mapStateToProps = store => {
  return {
    //購物車內容
    AddItem: store.AddItem,
    Cart: store.displayShopCart,
    calculator: store.calculator,
    // MyFavorite: store.MyFavorite,
    MyFavorite: store.memberLikeData,
  }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      ControlDataOne,
      AddCart,
      AddCartItem,
      DelCartItem,
      CalShopCart,
      Handle_AddMyFavorite,
      AddCartNewItem_sendcal,
      fromServerMbLikeData,
      addMbLikeData,
      delMbLikeData,
    },
    dispatch
  )
}
export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(ShopCartLike)
)
