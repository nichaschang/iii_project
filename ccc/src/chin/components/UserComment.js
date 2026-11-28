import React,{useState,useEffect, useReducer} from 'react'
//classnames
import classNames from 'classnames'
import Swal from 'sweetalert2'
import {
  IoIosStarOutline,
  IoIosStar,
} from 'react-icons/io'
import {BrowserRouter as Router,Route,Link,Switch,withRouter} from 'react-router-dom'
import { FiMessageCircle, FiThumbsUp, FiFlag } from 'react-icons/fi'
//redux
import {connect} from 'react-redux'
//action
import {bindActionCreators} from 'redux'
import {formServerUsersData} from '../actions/itemsActions'

function UserComment(props){

  const [postacomment,setPostacomment]=useState(false)
  const [start,setStart] = useState([])
const PostacommentClassName= classNames('chin-usercomment-fractionalstars',{active:postacomment})
const itemId = props.match.params.itemId ? props.match.params.itemId : ''

let bigbox=[]
let starbox=[]
let starItem=(
  <IoIosStar style={{width:'20px',height:'20px',color:'#E0A100'}}/>
)
let starItem2=(
  <IoIosStarOutline style={{width:'20px',height:'20px'}}/>
)
const Rank = props.UserData.map((v,i)=>{
  for(let i=0;i<v.rank;i++) {
    starbox.push(starItem)
  }
  for(let k=v.rank;k<5;k++){
    starbox.push(starItem2)
  }
  bigbox.push(starbox)
  starbox=[]
 })
 // 2026 修正：「發表評論」先向伺服器確認是否登入、買過此商品、尚未評論過，通過才打開表單
 const mId = localStorage.getItem('userId') || ''
 const [form, setForm] = useState({ rank: 0, title: '', text: '' })
 const [sending, setSending] = useState(false)
 const resetForm = () => { setForm({ rank: 0, title: '', text: '' }); setPostacomment(false) }
 const pioaks = async () => {
  if(!mId){
    Swal.fire({ icon:'info', title:'請先登入才能發表評論' })
    return
  }
  try{
    const res = await fetch(`http://localhost:5500/items/comment-eligibility?mId=${encodeURIComponent(mId)}&itemId=${encodeURIComponent(itemId)}`)
    const data = await res.json()
    if(data.canReview){
      setPostacomment(true)
    }else{
      Swal.fire({ icon:'info', title: data.message || '目前無法發表評論' })
    }
  }catch(e){
    Swal.fire({ icon:'error', title:'無法連線到伺服器，請稍後再試' })
  }
 }
 const submitComment = async () => {
  if(form.rank < 1) return Swal.fire({ icon:'warning', title:'請選擇評分' })
  if(!form.title.trim()) return Swal.fire({ icon:'warning', title:'請填寫標題' })
  if(!form.text.trim()) return Swal.fire({ icon:'warning', title:'請填寫內容' })
  setSending(true)
  try{
    const res = await fetch('http://localhost:5500/items/comment', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ mId, itemId, rank: form.rank, title: form.title, text: form.text }),
    })
    const data = await res.json()
    if(data.success){
      resetForm()
      props.formServerUsersData(itemId)
      Swal.fire({ icon:'success', title:'評論已發表', showConfirmButton:false, timer:1200 })
    }else{
      Swal.fire({ icon:'error', title: data.error || '發表失敗' })
    }
  }catch(e){
    Swal.fire({ icon:'error', title:'無法連線到伺服器，請稍後再試' })
  }
  setSending(false)
 }

useEffect(()=>{
  props.formServerUsersData(itemId)
  // 2026 修正：切換到另一個商品（itemId 改變）時重新抓評論
  },[itemId])

// 2026 修正：平均分數由評論資料計算，不再寫死 5.0
const rankAvg = props.UserData.length
  ? props.UserData.reduce((sum, v) => sum + Number(v.rank || 0), 0) / props.UserData.length
  : 0


    return(
        <>
        <div className={PostacommentClassName}>
        <h3>用戶評論</h3>
        <div className="chin-usercomment">
          <div className="chin-fractionalstars">
            <div className="chin-fractional">
              {/* 2026 修正：顯示實際平均分數與對應星數 */}
              <p>{rankAvg.toFixed(1)}</p>
              {[1,2,3,4,5].map(n => n <= Math.round(rankAvg)
                ? <IoIosStar key={n} style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                : <IoIosStarOutline key={n} style={{width:'25px',height:'25px'}}/>)}
              <p>{props.UserData.length}則評論</p>
            </div>
            <div className="chin-commentstars">
              <div>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
              </div>
              <div>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
              </div>
              <div>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
              </div>
              <div>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
              </div>
              <div>
                <IoIosStar style={{width:'25px',height:'25px',color:'#E0A100'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
                <IoIosStarOutline style={{width:'25px',height:'25px'}}/>
              </div>
            </div>
          </div>
          <div className="chin-sort-discuss">
            <div className="chin-discuss">
              <button onClick={()=>{pioaks()}}>發表評論</button>
            </div>
          </div>
        </div>
        <div className="chin-discusspost">
            <h3>發表評論</h3>
            <div className="chin-disclopsaa">
              <div>
                <p>評分</p>
                {/* 2026 修正：星星可點選評分（原本只是圖示） */}
                <div className="chin-startsuser">
                  {[1,2,3,4,5].map(n => (
                    <button type="button" key={n} className="chin-rate-star" aria-label={`${n} 顆星`}
                      onClick={() => setForm({ ...form, rank: n })}>
                      {n <= form.rank
                        ? <IoIosStar style={{width:'24px',height:'24px',color:'#E0A100'}}/>
                        : <IoIosStarOutline style={{width:'24px',height:'24px'}}/>}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p>標題</p>
                <input type="text" maxLength={200} value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <p>內容</p>
                <textarea maxLength={300} value={form.text}
                  onChange={e => setForm({ ...form, text: e.target.value })} />
              </div>
            </div>
            <div className="chin-loopkpi">
              <button type="button" onClick={resetForm}>取消</button>
              <button type="button" disabled={sending} onClick={submitComment}>{sending ? '送出中…' : '發表評論'}</button>
            </div>
        </div>
        <div className="chin-sortspan">
            {/* <button>
              <span>排序</span>
              <img src="/chin-img/chevron-down-black.svg" alt="" />
            </button> */}
        </div>
      </div>
      {props.UserData.map((val,ind)=>{
        return(
      <div className="chin-avatar-name-p">
        <div className="chin-avatar-name">
          <div className="chin-avatar">
            {/* 2026 修正：新評論沒有頭像檔，改顯示預設圖 */}
            <img src={val.img ? `/chin-img/${val.img}` : '/img/header-footer/user.svg'} alt=""
              onError={e => { e.target.onerror = null; e.target.src = '/img/header-footer/user.svg' }} />
          </div>
          <div>
          {bigbox[ind]}
            <h6>{val.userName}</h6>
            {/* 2026 修正：顯示實際評論日期（原本寫死「1個月前」） */}
            <span>{val.created_at ? String(val.created_at).slice(0, 10) : ''}</span>
          </div>
          <div className="chin-rwd-avatar-circle-circle">
            <span className="chin-rwd-avatar-circle"></span>
            <span className="chin-rwd-avatar-circle"></span>
            <span className="chin-rwd-avatar-circle"></span>
          </div>
        </div>
        <div>
          <h1>{val.commentText2}</h1>
          <p>
          {val.commentText}
          </p>
          {/* 2026 修正：原本是 href="" 的連結，點了會重新整理頁面；改成有圖示的按鈕，功能尚未開放時給提示 */}
          <div className="chin-reply">
            {[['回覆', FiMessageCircle], ['有幫助', FiThumbsUp], ['檢舉', FiFlag]].map(([label, Icon]) => (
              <button type="button" key={label}
                onClick={() => Swal.fire({ icon: 'info', title: '此功能尚未開放', showConfirmButton: false, timer: 1200 })}>
                <Icon /><span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      )
    })}
      </>
    )
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { UserData:store.getUsersData,
         }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      formServerUsersData,
    },
    dispatch
  )
}

export default withRouter(
  connect(mapStateToProps, mapDispatchToProps)(UserComment)
)