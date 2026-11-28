import React, { useState } from 'react'
import logo from './logo.svg'
import './App.css'

//import from react-bootstrap
import 'bootstrap/dist/css/bootstrap.min.css'
import { Button, Container } from 'react-bootstrap'
import Toast from 'react-bootstrap/Toast'
import { BrowserRouter as Router, Route, Switch, Redirect } from 'react-router-dom'

//import Header Footer
import Footer from './components/common/Footer'
import Header from './components/common/Header'

//import scroll to top
import ScrollToTop from './components/ScrollToTop'

//import biki
import Home from './biki/Home'
import Stories from './biki/Stories'
import StoryEditorPage from './biki/StoryEditorPage'
import Story from './biki/Story'
import MemberStories from './biki/MemberStories'
import MemberDrafts from './biki/MemberDrafts'
import MemberStoryReplies from './biki/MemberStoryReplies'
import Search from './biki/Search'

//import chin
import Commidty from './chin/Commidty'
// 2026 商品 API 重構：四個分類共用同一個分類頁
import CategoryPage from './chin/CategoryPage'
import ComparepagesWatch from './chin/ComparepagesWatch/ComparepagesWatch'
import ComparepagesHeadset from './chin/ComparepagesHeadset/ComparepagesHeadset'
import ComparepagesActioncamera from './chin/ComparepagesActioncamera/ComparepagesActioncamera'
//import mao
import ShopCartList from './mao/ShopCartList'
import ShopCartLike from './mao/ShopCartLike'
import OrderInfo from './mao/OrderInfo'
import Orderbill from './mao/Orderbill'
import AdminOrders from './mao/AdminOrders'
//import Irene
import MemberLogin from './Irene/MemberLogin'
import MemberEdit from './Irene/MemberEdit'

//import stacey
import GetCoupon from './stacey/GetCoupon'



function App() {
  //測試 react-bootstrap 的 ExampleToast 功能是否正常
  
  const ExampleToast = ({ children }) => {
    const [show, toggleShow] = useState(false)
    return (
      <>
        {!show && <Button onClick={() => toggleShow(true)}>Show Toast</Button>}
        <Toast show={show} onClose={() => toggleShow(false)}>
          <Toast.Header>
            <strong className="mr-auto">歡迎光臨</strong>
          </Toast.Header>
          <Toast.Body>{children}</Toast.Body>
        </Toast>
      </>
    )
  }

  return (
    <Router>
    <ScrollToTop />
      <>
        <Header />
        {/* 2026 修正：首頁不輸出下面的 Container（原本是空的，但 margin-top 30px 會在首頁最後一區與頁尾之間留下一條灰縫） */}
        <Switch>
          <Route exact path="/">
            <Home />
          </Route>
          <Route>
        <Container style={{marginTop: '30px'}}>
          <Switch>
            {/*----------------------chin---------------------*/}
            <Route path="/headset">
              <CategoryPage key="headset" slug="headset" />
            </Route>
            <Route path="/watch">
              <CategoryPage key="watch" slug="watch" />
            </Route>
            <Route path="/actioncamera">
              <CategoryPage key="actioncamera" slug="actioncamera" />
            </Route>
            <Route path="/surrounding">
              <CategoryPage key="surrounding" slug="surrounding" />
            </Route>
            <Route path="/commidty/:itemId?">
              <Commidty />
            </Route>
            <Route path="/Comparepageswatch">
              <ComparepagesWatch />
            </Route>
            <Route path="/Comparepagesheadset">
              <ComparepagesHeadset />
            </Route>
            <Route path="/Comparepagesactioncamera">
              <ComparepagesActioncamera />
            </Route>
            {/*---------------------------------------------*/}
            <Route path="/member/ShopCartList">
              <ShopCartList />
            </Route>
            <Route path="/member/ShopCartLike">
              <ShopCartLike/>
            </Route>
            <Route path="/OrderInfo">
              <OrderInfo />
            </Route>
            {/* 2026 訂單狀態流程：訂單管理（店家端，需管理員帳號） */}
            <Route path="/admin/orders">
              <AdminOrders />
            </Route>
            <Route path="/Orderbill/:orderId?">
              <Orderbill />
            </Route>
            {/* ----------------------------------------- */}
            <Route path="/memberlogin">
              <MemberLogin />
            </Route>
            <Route path="/memberedit">
              <MemberEdit />
            </Route>
            {/* 連結優惠券專區 */}
            <Route path="/getCoupon">
              <GetCoupon />
            </Route>
            {/* 2026：故事的撰寫與編輯改到獨立的編輯頁，舊網址轉過去 */}
            <Route path="/story-editor/new">
              <StoryEditorPage mode="new" />
            </Route>
            <Route path="/story-editor/story/:id">
              <StoryEditorPage mode="story" />
            </Route>
            <Route path="/story-editor/draft/:id">
              <StoryEditorPage mode="draft" />
            </Route>
            <Redirect from="/member/upload-stories" to="/story-editor/new" />
            <Redirect from="/member/stories/story/:id" to="/story-editor/story/:id" />
            <Route path="/member/stories/:id/replies">
              <MemberStoryReplies />
            </Route>
            <Redirect from="/member/stories/draft/:id" to="/story-editor/draft/:id" />
            <Route path="/member/stories/drafts">
              <MemberDrafts />
            </Route>
            <Route path="/member/stories">
              <MemberStories />
            </Route>
            <Route path="/stories/story/:id">
              <Story />
            </Route>
            <Route path="/stories">
              <Stories />
            </Route>
            <Route path="/search"> {/**?key=asdf */}
              <Search />
            </Route>
          </Switch>
        </Container>
          </Route>
        </Switch>
        <Footer />
      </>
    </Router>
  )
}

export default App
