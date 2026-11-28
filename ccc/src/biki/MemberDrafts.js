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
                    console.log(r)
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

    return(
        <>
            <Row>
                <MemberSidebar />
                <Col lg={9} className='bk-member-main-container'>
                <div className='bk-story-top'>
                        <h3>我的草稿</h3>
                        <Link to='/story-editor/new'>
                            <button>寫新故事</button>
                        </Link>
                    </div>
                    <ul className='bk-story-list'>
                        {!data.length ? '沒有草稿' : data.map(elm=>{
                            return (
                            <li key={elm.drftId}>
                                <div className='bk-story-li-content'>
                                    <h5>
                                        <Link to={`/story-editor/draft/${elm.drftId}`} className='bk-story-title-link'>{elm.drftTitle || '（未命名草稿）'}</Link>
                                    </h5>
                                    <div className='bk-txt-small'>{elm.time}</div>
                                    <div className='py-2'>{elm.contentStr}</div>
                                    <div className='bottom' style={{justifyContent: 'flex-end'}}>
                                        <div className='funcs'>
                                            <div role='button' onClick={()=>{ handleDelete(elm.drftId) }}>刪除</div>
                                            <div role='button'>
                                                <Link to={`/story-editor/draft/${elm.drftId}`}>
                                                    編輯
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </li>
                            )
                        })}
                    </ul>
                </Col>
            </Row>
        </>
    )
}

// 2026 修正：需要 history 導向登入頁
export default withRouter(MemberDrafts)
