import React, { useEffect, useState } from 'react'
import { Link, withRouter } from 'react-router-dom'
import { convertFromRaw } from 'draft-js'
import axios from 'axios'
import { FiArrowLeft } from 'react-icons/fi'
import DraftEditor from './components/DraftEditor'
import DraftEditorEdit from './components/DraftEditorEdit'
// 2026 修正：未登入處理
import { isUnauthorized, goLogin } from './utils/auth'
import './css/storyEditor.scss'

// 故事編輯頁（2026 新增）
// 原本寫故事、編輯故事、編輯草稿都塞在會員中心裡（左側選單＋固定高度的內容區），
// 編輯器空間不足、只能在小框裡捲動。現在會員中心只列出故事並提供連結，
// 編輯改在這個獨立頁面進行：不放會員選單、不限制高度。
//   mode="new"   寫新故事        /story-editor/new
//   mode="story" 編輯已發布故事  /story-editor/story/:id
//   mode="draft" 編輯草稿        /story-editor/draft/:id
const MODES = {
  new: { title: '寫新故事', back: '/member/stories', backText: '回我的故事' },
  story: {
    title: '編輯故事',
    back: '/member/stories',
    backText: '回我的故事',
    api: id => `http://localhost:5500/stories/member/story/${id}`,
    fields: { title: 'stryTitle', tags: 'stryTags', content: 'stryContent' },
    missing: '此故事已隱藏或不存在',
  },
  draft: {
    title: '編輯草稿',
    back: '/member/stories/drafts',
    backText: '回我的草稿',
    api: id => `http://localhost:5500/stories/member/draft/${id}`,
    fields: { title: 'drftTitle', tags: 'drftTags', content: 'drftContent' },
    missing: '此草稿已刪除或不存在',
  },
}

function StoryEditorPage(props) {
  const mode = MODES[props.mode] || MODES.new
  const id = props.match && props.match.params.id
  const [content, setContent] = useState(null)
  const [title, setTitle] = useState('')
  const [tags, setTags] = useState([])
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
    if (!mode.api || !id) return
    axios
      .get(`${mode.api(id)}?usrId=${localStorage.getItem('userId')}`)
      .then(r => {
        setTitle(r.data[mode.fields.title])
        setTags(JSON.parse(r.data[mode.fields.tags]))
        setContent(convertFromRaw(JSON.parse(r.data[mode.fields.content])))
      })
      .catch(err => {
        // 未登入導向登入頁；找不到資料時提示
        if (isUnauthorized(err)) return goLogin(props.history)
        setNotFound(true)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.mode, id])

  return (
    <div className="bk-editor-page">
      <div className="bk-editor-page-head">
        <Link to={mode.back} className="bk-editor-page-back">
          <FiArrowLeft />
          {mode.backText}
        </Link>
        <h2>{mode.title}</h2>
      </div>
      <div className="bk-editor-page-body">
        {props.mode === 'new' ? (
          <DraftEditor />
        ) : notFound ? (
          <div className="bk-editor-page-missing">
            <p>{mode.missing}</p>
            <Link to={mode.back}>{mode.backText}</Link>
          </div>
        ) : (
          <DraftEditorEdit type={props.mode} content={content} tags={tags} title={title} />
        )}
      </div>
    </div>
  )
}

export default withRouter(StoryEditorPage)
