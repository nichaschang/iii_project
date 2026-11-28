import React, {useState, useEffect} from 'react'
import axios from 'axios'
import { Row, Col } from 'react-bootstrap'
// import { convertFromRaw } from 'draft-js'
// import {stateToHTML} from 'draft-js-export-html';
import {Link, withRouter} from 'react-router-dom'
// import Swal from 'sweetalert2/dist/sweetalert2'
import MemberStoryList from './components/MemberStoryList'
import MemberSidebar from '../Irene/components/MemberSidebar'
// 2026 修正：未登入處理與摘要截斷
import { isUnauthorized, goLogin, summary } from './utils/auth'


function MemberStories(props){

    const [data, setData] = useState([])
    const [usrId, setUsrId] = useState(localStorage.getItem('userId'))

    useEffect(()=>{
    
        axios({
            method: 'GET',
            url: `http://localhost:5500/stories/member/stories?usrId=${usrId}`
        })
        .then(r=>{
            // 2026 修正：原本 substring(1, 100) 會漏掉第一個字，且可能切壞 emoji；改用共用的 summary
            if(Array.isArray(r.data)){
                r.data.forEach(elm=>{
                    elm.contentStr = summary(elm.stryContent, 100)
                })
                setData(r.data)
            }
        })
        .catch(err=>{
            // 2026 修正：未登入導向登入頁
            if(isUnauthorized(err)) goLogin(props.history)
        })

    }, [])

    return(
        <>
            <Row>
                <MemberSidebar />
                <Col lg={9} className='bk-member-main-container'>
                    <div className='bk-story-top'>
                        <h3>我的故事</h3>
                        <Link to='/member/upload-stories'>
                            <button className='bk-hover'>去寫故事</button>
                        </Link>
                    </div>
                    <ul className='bk-story-list'>
                        {!data.length ? '沒有張貼故事' : data.map(elm=>{
                            return <MemberStoryList 
                            key={elm.stryId} // 2026 修正：補 key
                            data={elm} 
                             />
                        })}
                    </ul>
                </Col>
            </Row>
        </>
    )
}

// 2026 修正：需要 history 導向登入頁
export default withRouter(MemberStories)

