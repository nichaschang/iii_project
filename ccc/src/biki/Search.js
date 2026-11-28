import React, {useEffect, useState} from 'react'
import axios from 'axios'
import {withRouter} from 'react-router-dom'
// 2026 修正：我的最愛（mbLike）狀態存在 redux（memberLikeData），比照 chin/Watch.js 的寫法接上
import { connect } from 'react-redux'
import { bindActionCreators } from 'redux'
import {fromServerMbLikeData} from '../stacey/actions/couponAction'

import Commoditycomponents from '../chin/components/Commoditycomponents'

import './css/search.scss'

// 2026 修正：用 URLSearchParams 取出 key（原本 replace('?key=') 遇到其他參數或編碼字元會取錯）
const getKey = search => (new URLSearchParams(search).get('key') || '').trim()

function Search(props){

    const [data, setData] = useState([])
    const [searchKey, setSearchKey] = useState(getKey(props.location.search))

    // 2026 修正：登入時載入會員的我的最愛，商品卡片的愛心才會正確顯示／切換
    const mb_id = localStorage.getItem('userId') ? localStorage.getItem('userId') : 0
    useEffect(()=>{
        if(mb_id) props.fromServerMbLikeData(mb_id)
    }, [])

    useEffect(()=>{
        const key = getKey(props.location.search)
        setSearchKey(key)

        if(!key.length){
            //console.log("請填入搜尋資訊")
            // 2026 修正：清空關鍵字時清掉上一次的結果，筆數才不會殘留
            setData([])
            return;
        }

        // 2026 修正：關鍵字重新編碼後再送出
        axios.get(`http://localhost:5500/home/search?key=${encodeURIComponent(key)}`)
        .then(r=>{
            // 2026 修正：後端錯誤時回傳的不是陣列，筆數會顯示 undefined；只接受陣列
            setData(Array.isArray(r.data) ? r.data : [])
        })
        .catch(()=>{
            setData([])
        })
    }, [props.location.search])

    const mbLikeData = Array.isArray(props.mbLikeData) ? props.mbLikeData : []

    return(
        <>
        <div className='bk-page-top'>
            <div className='bk-page-title'>
                <span>SEARCH RESULTS</span>
                <span>搜尋結果</span>
                <span>{searchKey} 共找到 {data.length} 個商品</span>
            </div>
        </div>
            <div className='bk-search-results'>
                {!data.length ? '沒有類似的結果' : data.map((elm, idx)=>{
                    return(
                        <Commoditycomponents
                            key={elm.itemId}
                            data={elm}
                            // 2026 修正：傳入是否已加入我的最愛（原本沒傳，愛心永遠是未收藏、點了只會重複新增）
                            mbLike={mbLikeData.findIndex(v => v.itemId === elm.itemId) > -1}
                        />
                    )
                })}
            </div>
        </>
    )
}

// 2026 修正：接上 redux 取得 memberLikeData 與 fromServerMbLikeData
const mapStateToProps = store => {
    return { mbLikeData: store.memberLikeData }
}
const mapDispatchToProps = dispatch => {
    return bindActionCreators({ fromServerMbLikeData }, dispatch)
}

export default withRouter(connect(mapStateToProps, mapDispatchToProps)(Search))
