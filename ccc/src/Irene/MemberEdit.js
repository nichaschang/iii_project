import React, { useEffect, useState } from 'react'
import {
  BrowserRouter as Router,
  Route,
  Switch,
  withRouter,
  Redirect,
} from 'react-router-dom'
import Swal from 'sweetalert2'
import { Form, ListGroup, Button } from 'react-bootstrap'
// import MemberSidebar from './components/MemberSidebar'
import './I_css/MemberEdit.scss'
import MemberSidebar from './components/MemberSidebar'
import MemberOrder from './MemberOrder'
import MemberCollection from './MemberCollection'
import ShopCartLike from '../mao/ShopCartLike'
import MemberCoupon from '../stacey/MemberCoupon'
//redux
import { connect } from 'react-redux'
//action
import { bindActionCreators } from 'redux'
import {
  getserverMember,
  updateServerMember,
  getLoggedInMember,
} from './actions/memberAction'

function MemberEdit(props) {
  console.log(props)
  // console.log(props.data.Name)
  //固定帳號跟密碼傳自localstorage，剩下資料採用redux
  let memberaccount = {}
  memberaccount = JSON.parse(localStorage.getItem('userdata'))

  //設鉤子
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [birthday, setBirthday] = useState('')
  const [gender, setGender] = useState('')
  const [phonenumber, setPhonenumber] = useState('')
  const [address, setAddress] = useState('')

  //遇到資料undefined時解法，因為第1次先跑時抓到undefined，會擋住後面再跑。
  let emaildefault = props.data[0] ? props.data[0].Email : ''
  // 2026 修正：後端不再回傳密碼；密碼欄預設留空，留空代表不修改
  let namedefault = props.data[0] ? props.data[0].Name : ''
  let genderdefault = props.data[0] ? props.data[0].Gender : ''
  let birthdaydefault = props.data[0] ? props.data[0].Birthday : ''
  let phonenumberdefault = props.data[0] ? props.data[0].PhoneNumber : ''
  let addressdefault = props.data[0] ? props.data[0].Address : ''

  useEffect(() => {
    // const用props繫結值去抓account
    // 2026 修正：拿掉進頁面就呼叫 updateServerMember()（沒帶資料的空更新，改版後會跳出失敗訊息）
    props.getserverMember()
  }, [])

  useEffect(() => {
    setEmail(emaildefault)
  }, [emaildefault])

  useEffect(() => {
    setName(namedefault)
  }, [namedefault])

  useEffect(() => {
    setGender(genderdefault)
  }, [genderdefault])

  useEffect(() => {
    setBirthday(birthdaydefault)
  }, [birthdaydefault])

  useEffect(() => {
    setAddress(addressdefault)
  }, [addressdefault])

  useEffect(() => {
    setPhonenumber(phonenumberdefault)
  }, [phonenumberdefault])

  const account = memberaccount.username
  const handlesubmit = event => {
    // alert('有按到喔')
    //改用redux
    const updateData = {
      email,
      password,
      name,
      birthday,
      gender,
      phonenumber,
      address,
      account,
    }
    // 2026 修正：送出前先檢查 email 格式；密碼留空就不送，後端會保留舊密碼
    const email_pattern = /^([\w-]+(?:\.[\w-]+)*)@((?:[\w-]+\.)*\w[\w-]{0,66})\.([a-z]{2,6}(?:\.[a-z]{2})?)$/i
    if (!email_pattern.test(email || '')) {
      Swal.fire({ icon: 'error', title: '更新失敗', text: '請填寫正確的 email 格式' })
      return
    }
    if (!password) delete updateData.password
    // event.preventDefault()
    // setTest(true)
    props.updateServerMember(updateData).then(ok => {
      if (ok) setPassword('')
    })
    // console.log(updateData)
  }
  // if (memberaccount != false) {
  return (
    <>
      <Switch>
        {/* <Route path="/memberedit/:memberaccount">
          <memberedit />
        </Route> */}
        <Route path="/memberedit/memberorder">
          <MemberOrder />
        </Route>
        <Route path="/memberedit/membercollection">
          <MemberCollection />
        </Route>
        <Route path="/memberedit/ShopCartLike">
          <ShopCartLike />
        </Route>
        <Route path="/memberedit/memberCoupon">
          <MemberCoupon />
        </Route>
        {/* //最後要新增一頁，如果路由不對要顯示頁面錯誤然後跳轉。 
    <Route path="*">
          <PageNitFound />
        </Route> */}

        <div className="row d-flex justify-content-center">
          <MemberSidebar />
          {/* 會員資料編輯內容 */}
          <div className="memberedit col-12 col-lg-9">
            <h3>基本資料管理</h3>
            <hr />
            <Form encType="multipart/form-data" method="post">
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">帳號</label>
                <div className="col-sm-10">
                  <input
                    readOnly
                    type="text"
                    className="form-control-plaintext"
                    id="staticaccount"
                    name="account"
                    defaultValue={memberaccount.username}
                  />
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">電子信箱</label>
                <div className="col-sm-4">
                  <input
                    type="text"
                    className="form-control"
                    name="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">密碼</label>
                <div className="col-sm-4">
                  <input
                    type="password"
                    className="form-control"
                    placeholder="不修改請留空"
                    name="password"
                    // 2026 修正：不再顯示舊密碼；改成受控欄位，更新成功後可清空
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">姓名</label>
                <div className="col-sm-4">
                  <input
                    type="text"
                    className="form-control"
                    name="name"
                    value={name}
                    // placeholder={namedefault}
                    onChange={e => setName(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">性別</label>
                <div className="col-sm-10">
                  <select
                    className="custom-select col-sm-4"
                    required
                    name="gender"
                    // 2026 修正：改用 value 綁定目前性別；原本多放一個「目前值」選項，會出現重複的男／女
                    value={gender || ''}
                    onChange={e => setGender(e.target.value)}
                  >
                    <option value="">請選擇</option>
                    <option value="男">男</option>
                    <option value="女">女</option>
                    <option value="不便告知">不便告知</option>
                  </select>
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">生日</label>
                <div className="col-sm-4">
                  <input
                    // 2026 修正：改用日期選擇器，值為 YYYY-MM-DD，對應 MySQL date 欄位
                    type="date"
                    className="form-control"
                    name="birthday"
                    value={birthday || ''}
                    onChange={e => setBirthday(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">電話 </label>
                <div className="col-sm-10">
                  <div>
                    <input
                      type="text"
                      className="col-sm-8 form-control"
                      name="phonenumber"
                      value={phonenumber}
                      onChange={e => setPhonenumber(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="form-group row">
                <label className="col-sm-2 col-form-label">地址 </label>
                <div className="col-sm-10">
                  <div>
                    <input
                      type="text"
                      className="col-sm-8 form-control"
                      name="address"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="text-right">
                <Button
                  className="Irene_submit"
                  type="button"
                  onClick={event => handlesubmit(event)}
                >
                  更新
                </Button>
              </div>
            </Form>
          </div>
        </div>
      </Switch>
    </>
  )
  // }
}

// 選擇對應的reducer
const mapStateToProps = store => {
  return { data: store.updateMember, data: store.getMemberID }
}

//action
const mapDispatchToProps = dispatch => {
  return bindActionCreators(
    {
      getserverMember,
      updateServerMember,
    },
    dispatch
  )
}

const ConnectedMemberEdit = withRouter(
  connect(mapStateToProps, mapDispatchToProps)(MemberEdit)
)

// 2026 修正：會員中心（含交易紀錄、收藏、優惠券等子頁）未登入時導向登入頁，
// 原本 localStorage 沒有 userdata 時 JSON.parse(null).username 會讓整頁當掉
function MemberEditGuard(props) {
  if (!getLoggedInMember()) return <Redirect to="/memberlogin" />
  return <ConnectedMemberEdit {...props} />
}

export default MemberEditGuard
