import React, {useState, useEffect} from 'react'
import axios from 'axios'
import { Row, Col } from 'react-bootstrap'
import {Link, withRouter} from 'react-router-dom'
import Swal from 'sweetalert2/dist/sweetalert2'

import MemberSidebar from '../Irene/components/MemberSidebar'
// 2026 修正：未登入處理與摘要截斷
import { isUnauthorized, goLogin, summary } from './utils/auth'


function MemberDrafts(props){

    // const [user, setUser] = useState(localStorage.getItem('userId'))
    const user = localStorage.getItem('userId')
    const [data, setData] = useState([])

    useEffect(()=>{
        axios({
            method: 'GET',
            url: `http://localhost:5500/stories/member/drafts?usrId=${user}`
        })
        .then(r=>{
            // console.log(r.data)
            // 2026 修正：原本 substring(1, 50) 會漏掉第一個字，且可能切壞 emoji；改用共用的 summary
            r.data.forEach(elm=>{
                elm.contentStr = summary(elm.drftContent, 50)
            })
            setData(r.data)
        })
        .catch(err=>{
            // 2026 修正：未登入導向登入頁
            if(isUnauthorized(err)) goLogin(props.history)
        })
    }, [])

    const handleDelete = (id)=>{
        Swal.fire({
            position: 'top-end',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: '確定',
            cancelButtonText: '取消',
            text: '確定要刪除？',
            position:'center',
            buttonsStyling: false,
            customClass: {
                popup: 'bk-swl-popup',
                icon: 'bk-swl-icon',
                content: 'bk-swl-content',
                confirmButton: 'bk-swl-confirm-button',
                cancelButton: 'bk-swl-cancel-button',
              }
          }) 
          .then(result=>{
              if(result.value){
                axios({
                    method: 'DELETE',
                    url: `http://localhost:5500/stories/member/draft/${id}?usrId=${user}`
                })
                .then(r=>{
                    // 2026 修正：刪除成功後從清單移除（原本要重新整理才會消失）
                    setData(list => list.filter(d => d.drftId !== id))
                    Swal.fire({
                        text: '刪除成功！',
                        icon: 'success',
                        buttonsStyling: false,
                        confirmButtonText: '確定',
                        customClass: {
                            popup: 'bk-swl-popup',
                            icon: 'bk-swl-icon',
                            content: 'bk-swl-content',
                            confirmButton: 'bk-swl-confirm-button',
                            cancelButton: 'bk-swl-cancel-button',
                          }
                    })
                })
              }
          })
    }

    // 草稿的標籤存成 JSON 字串
    const tagsOf = d => {
        try { return JSON.parse(d.drftTags) || [] } catch (e) { return [] }
    }
    // 最後編輯時間：YYYY-MM-DD HH:mm
    const editedAt = d => {
        const t = new Date(String(d.updated_at).replace(' ', 'T')) // Safari 不認得中間是空白的日期字串
        if (isNaN(t)) return d.time || ''
        const p = n => String(n).padStart(2, '0')
        return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`
    }

    // 2026 改寫：草稿改成卡片（標題、最後編輯時間、標籤、兩行摘要、「繼續編輯」「刪除」按鈕）
    return(
        <>
            <Row>
                <MemberSidebar />
                <Col lg={9} className='bk-member-main-container'>
                    <div className='bk-list-head'>
                        <div>
                            <h3>我的草稿</h3>
                            <span>共 {data.length} 篇</span>
                        </div>
                        <Link to='/story-editor/new' className='bk-list-new'>寫新故事</Link>
                    </div>
                    {!data.length ? (
                        <div className='bk-list-empty'>
                            <p>目前沒有草稿</p>
                            <small>在編輯頁輸入內容時會自動存成草稿</small>
                        </div>
                    ) : (
                        <ul className='bk-draft-cards'>
                            {data.map(elm => (
                                <li key={elm.drftId} className='bk-draft-card'>
                                    <Link to={`/story-editor/draft/${elm.drftId}`} className='bk-draft-card-title'>
                                        {elm.drftTitle || '（未命名草稿）'}
                                    </Link>
                                    <div className='bk-draft-card-meta'>
                                        <span>最後編輯 {editedAt(elm)}</span>
                                        {tagsOf(elm).map(t => <span key={t} className='bk-draft-tag'>#{t}</span>)}
                                    </div>
                                    <p className='bk-draft-card-text'>{elm.contentStr || '（沒有內文）'}</p>
                                    <div className='bk-draft-card-actions'>
                                        <Link to={`/story-editor/draft/${elm.drftId}`} className='is-primary'>繼續編輯</Link>
                                        <button type='button' onClick={()=>{ handleDelete(elm.drftId) }}>刪除</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Col>
            </Row>
        </>
    )
}

// 2026 修正：需要 history 導向登入頁
export default withRouter(MemberDrafts)
