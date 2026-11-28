import React, {useEffect, useState} from 'react'
import DraftEditorEdit from './components/DraftEditorEdit'
import { Row, Col } from 'react-bootstrap'
import { withRouter } from 'react-router-dom'
import {EditorState, convertFromRaw} from 'draft-js';
import axios from 'axios'

import MemberSidebar from '../Irene/components/MemberSidebar'
// 2026 修正：未登入處理
import { isUnauthorized, goLogin } from './utils/auth'


function MemberStory(props){

    const [c, setC] = useState(null)
    const [t, setT] = useState('')
    const [tgs, setTgs] = useState([])
    const [notFound, setNotFound] = useState(false) // 2026 修正：查無資料

    useEffect(()=>{
        // console.log(props.location.search)
        if(!props.location) return;
        let url = `http://localhost:5500/stories/member/draft/${props.match.params.id}?usrId=${localStorage.getItem('userId')}`

        axios.get(url)
        .then(r=>{
            setT(r.data.drftTitle)
            setTgs(JSON.parse(r.data.drftTags))
            return convertFromRaw(JSON.parse(r.data.drftContent))
        })
        .then(content=>{
            setC(content);    
        })
        .catch(err=>{
            // 2026 修正：未登入導向登入頁；找不到資料時提示（原本錯誤沒處理）
            if(isUnauthorized(err)) return goLogin(props.history)
            setNotFound(true)
        })
    }, [])

    return(
        <Row>
            <MemberSidebar />
            <Col lg={9} className='bk-member-main-container'>
                <h3>編輯草稿</h3>
                {/* 2026 修正：查無資料時顯示提示 */}
                {notFound ? <div>此草稿已隱藏/不存在</div> :
                <DraftEditorEdit
                    type='draft'
                    content = {c}
                    tags = {tgs}
                    title = {t}
                />}
            </Col>
        </Row>
    )
}

export default withRouter(MemberStory)