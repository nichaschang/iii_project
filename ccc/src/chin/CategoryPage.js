// 2026 商品 API 重構：取代原本內容幾乎相同的 Watch.js、Headset.js、Actioncamera.js、Surrounding.js。
// 分類由 slug 決定；篩選（品牌、價格）、排序、分頁都交給 GET /api/products，前端只顯示這一頁的結果。
import React, { useState, useEffect } from 'react'
import { Link, withRouter } from 'react-router-dom'
//scss
import './chin-css/items.scss'
import '../css/main.scss'
//components
import Commoditycomponents2 from './components/Commoditycomponents2'
import Commoditycomponents from './components/Commoditycomponents'
import Commoditylist from './components/Commoditylist'
import CompareProductSort from './components/CompareProductSort'
import Pagination from './components/Pagination'
//redux
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import { showItems, ResetListItemName, ResetListItemNameCom, ItemscompareNo } from './actions/itemsActions'
import { fromServerMbLikeData } from '../stacey/actions/couponAction'
import { fetchProducts } from '../api/products'
import { COMPARE_PATH } from './utils/chinUtils'

const PAGE_SIZE = 12

// 價格輸入框存在 redux 的格式是 { itemPrice: '...' } / { itemPrice2: '...' }，取出數字
const priceValue = (obj, key) => {
  const raw = obj && obj[key] !== undefined ? String(obj[key]).replace(/[^\d]/g, '') : ''
  return raw === '' ? undefined : Number(raw)
}

function CategoryPage(props) {
  const { slug } = props
  const [products, setProducts] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('default')
  const [delitems, setDelitems] = useState()
  const [commodity, setCommdity] = useState(false)
  const [commodityPrice, setCommdityPrice] = useState(false)

  //會員id
  const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0

  const brands = props.brandFilter || []
  const minPrice = priceValue(props.ItemPrice, 'itemPrice')
  const maxPrice = priceValue(props.ItemPrice2, 'itemPrice2')
  const brandKey = brands.join('|')

  useEffect(() => {
    if (mb_id) props.fromServerMbLikeData(mb_id)
    return () => props.ResetListItemName()
  }, [])

  // 篩選或排序改變時回到第一頁
  useEffect(() => {
    setPage(1)
  }, [slug, brandKey, minPrice, maxPrice, sort])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetchProducts(
      { category: slug, brand: brands, minPrice, maxPrice, sort, page, pageSize: PAGE_SIZE },
      { signal: controller.signal }
    )
      .then(res => {
        setProducts(res.data)
        setMeta(res.meta)
        // 其他元件（購物車推薦等）仍讀 store.getItems，這裡同步放入目前這一頁
        props.showItems(res.data)
        setLoading(false)
      })
      .catch(err => {
        if (err.name === 'AbortError') return
        setProducts([])
        setMeta(null)
        setError(err.message)
        setLoading(false)
      })
    return () => controller.abort()
  }, [slug, brandKey, minPrice, maxPrice, sort, page])

  const category = meta && meta.category
  const hasCompare = category ? category.hasCompare : slug !== 'surrounding'
  const comparePath = category ? COMPARE_PATH[category.name] : ''

  const itemlist = products.map((val, ind) => {
    //判斷是否我的最愛
    const mbLike = props.mbLikeData.findIndex(v => v.itemId === val.itemId) > -1
    return <Commoditycomponents key={val.itemId} data={val} arrIndex={ind} mbLike={mbLike} />
  })

  const commodityItems = products.map((val, ind) => {
    return <Commoditycomponents2 key={val.itemId} data={val} arrIndex={ind} delitems={delitems} sendx={v => setDelitems(v)} />
  })

  const pager = meta
    ? { page: meta.page, totalPages: meta.totalPages, total: meta.total, perPage: meta.pageSize, setPage }
    : null

  let listContent
  if (error) {
    listContent = <p className="chin-no-result">{error}</p>
  } else if (!meta && loading) {
    listContent = <p className="chin-no-result">載入中…</p>
  } else if (meta && meta.total === 0) {
    listContent = <p className="chin-no-result">沒有符合條件的商品</p>
  } else {
    listContent = commodity ? commodityItems : itemlist
  }

  return (
    <>
      <main className="chin-main">
        <section className="chin-section">
          <Commoditylist
            data={products}
            brands={meta ? meta.brands.map(b => b.name) : []}
            price={commodityPrice}
            sendprice={v => setCommdityPrice(v)}
          />
          <div className="chin-commodity-title">
            <CompareProductSort
              data={products}
              englishname={category ? category.englishName : ''}
              categoryName={category ? category.name : ''}
              hasCompare={hasCompare}
              sort={sort}
              onSort={setSort}
              test={commodity}
              sendText={text => setCommdity(text)}
            />
            <div className={`chin-commodity${loading && meta ? ' is-loading' : ''}`}>{listContent}</div>
            {pager ? <Pagination pager={pager} scrollTargetSelector=".chin-commodity-title" /> : ''}
            {commodity ? (
              <div className="chin-article">
                <div className="chin-itemcompares">
                  {props.compare.map(val => {
                    return (
                      <div className="chin-compares" key={val.itemId}>
                        <img
                          src="./chin-img/x.svg"
                          className="chin-x"
                          alt="移除"
                          onClick={() => {
                            props.ItemscompareNo(false, val, props.compare)
                            setDelitems(val.itemId)
                          }}
                        />
                        <div>
                          <img src={`/chin-img/images/${val.itemName}/${val.itemImg}`} className="chin-watch3" alt="" />
                        </div>
                        <span>{val.itemName}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="chin-button-compares">
                  {props.compare.length > 1 && comparePath ? (
                    <Link to={comparePath} className="chin-com-a">
                      <button>功能比較</button>
                    </Link>
                  ) : (
                    // 少於 2 件時不包 Link，避免點到仍跳到空的比較頁
                    <button disabled style={{ cursor: 'no-drop' }}>功能比較</button>
                  )}
                  <button onClick={() => props.ResetListItemNameCom()}>清空</button>
                  <button
                    onClick={() => {
                      setCommdity(!commodity)
                      props.ResetListItemNameCom()
                    }}
                  >
                    關閉
                  </button>
                </div>
              </div>
            ) : (
              ''
            )}
          </div>
        </section>
      </main>
    </>
  )
}

const mapStateToProps = store => {
  return {
    brandFilter: store.getListitemName,
    compare: store.getItemscompare,
    ItemPrice: store.getListitemPrice,
    ItemPrice2: store.getListitemPrice2,
    mbLikeData: store.memberLikeData,
  }
}

const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      showItems,
      ResetListItemName,
      ResetListItemNameCom,
      ItemscompareNo,
      fromServerMbLikeData,
    },
    dispatch
  )
}

export default withRouter(connect(mapStateToProps, mapDispatchToProps)(CategoryPage))
