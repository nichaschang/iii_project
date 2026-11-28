import React, { useState, useEffect } from 'react'
import {
  BrowserRouter as Router,
  Route,
  Link,
  Switch,
  withRouter,
} from 'react-router-dom'
//classnames
import classNames from 'classnames'

//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import { ResetListItemNameCom } from '../actions/itemsActions'

function CompareProductSort(props) {
  const [featuredproducts, setFeaturedproducts] = useState(false)
  // 2026 商品 API 重構：排序改由伺服器處理，這裡只回報選了哪一種（onSort）
  const SORT_OPTIONS = [
    ['default', '全部商品'],
    ['hot', '熱銷商品'],
    ['newest', '最新商品'],
    ['price_desc', '價格:從高到低'],
    ['price_asc', '價格:從低到高'],
  ]
  const current = SORT_OPTIONS.find(o => o[0] === props.sort)
  const sortname = !current || current[0] === 'default' ? '排序方式' : current[1]
  const SortClassName = classNames('chin-sort-featuredproducts', {
    active: featuredproducts,
  })

    return(
      <>
    <div className="chin-title">
        <div className="chin-title-text">
            <span>{props.englishname}</span>
            <span>{props.categoryName}</span>
        </div>
        <div className="chin-rwd-sort-features">
            <button className="chin-rwd-features">功能</button>
            <button className="chin-rwd-sort">排序方式</button>
        </div>
        <div className="chin-comparegoods-sort">
        {/* 2026 商品 API 重構：是否可比較改由分類資料（hasCompare）決定 */}
        {!props.hasCompare?'':
            <button className="chin-comparegoods" onClick={()=>{props.sendText(!props.test)
                                                                props.ResetListItemNameCom()}}>
                <span>比較商品</span>
                <img src="./chin-img/align-justify.svg" alt=""/>
            </button>
          }
            <div className={SortClassName}>
                <label className="chin-sort" onClick={()=>{setFeaturedproducts(!featuredproducts)}}>
                        <span>{sortname}</span>
                        <img src="./chin-img/chevron-down-black.svg" alt=""/>
                </label>
                <ul className="chin-featuredproducts">
                    {SORT_OPTIONS.map(([key, label]) => (
                      <li key={key} onClick={()=>{
                                      setFeaturedproducts(false)
                                      props.onSort(key)}}>{label}</li>
                    ))}
                </ul>
            </div>
        </div>
      </div>
    </>
  )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return {}
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      ResetListItemNameCom,
    },
    dispatch
  )
}

export default withRouter(connect(mapStateToProps, mapDispatchToProps)(CompareProductSort))
