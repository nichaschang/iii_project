# 版本紀錄（CHANGELOG）

本專案依照 [語意化版本](https://semver.org/lang/zh-TW/)（`主版.次版.修補`）編號，每個版本在 git 上都有對應的 tag（例如 `v2.0.0`）。

| 位數 | 何時加 1 | 例子 |
|---|---|---|
| 主版 | 有**不相容**的改動：舊 API 被移除、資料庫需要手動調整、其他程式要配合修改 | 刪掉舊的商品分類路由 → `2.0.0` |
| 次版 | 新增功能或一批修正，舊用法照樣能用 | 全模組 bug 修正 → `1.3.0` |
| 修補 | 只修正錯誤，沒有新功能 | 註冊卡住 → `1.2.1` |

每次發版的流程見 [README 的「版本管理」](README.md#版本管理)。

分類標籤：**新增**、**變更**、**修正**、**移除**、**⚠ 不相容**（升級時需要注意或配合修改）。

---

## [未發布]

### ⚠ 不相容
- 已存在的資料庫要手動執行一次 `docker/db-init/03-member-cart.sql`（全新建立的資料庫會自動執行）。
- 結帳（`POST /shopCart/checkout`）與查詢訂單（`GET /shopCart/order/:orderId`）改用伺服器 session 判斷會員，不再接受前端傳來的 `mId`；沒有登入 session 時回 401。在這次更新前登入的會員，結帳時會被要求重新登入一次（購物車內容保留）。
- 移除舊結帳流程的 API：`GET /shopCart/shopCart`、`GET /shopCart/orderbuyerInfo`、`POST /shopCart/orderBuyerInfo`、`POST /shopCart/orderproductInfo`、`POST /shopCart/orderBuyerInfoReturn`。
- 會員訂單列表從 `GET /member/searchorder/:account` 改為 `GET /member/orders`，會員由登入 session 決定，沒有登入時回 401；舊路徑移除。

### 新增
- 會員購物車：登入後購物車存在伺服器（新資料表 `cart_items`，由 `docker/db-init/03-member-cart.sql` 建立），換電腦或換瀏覽器都看得到；登入時把未登入時加入的商品合併進來（同一商品取較大數量）；切回分頁時讀取其他裝置的變動；結帳成功後已購買的商品自動從購物車移除。新增 `GET /shopCart/cart`、`PUT /shopCart/cart`、`POST /shopCart/cart/merge`（需登入）。
- `POST /shopCart/quote` 金額試算：回傳小計、運費、折扣、總金額，每張優惠券能折多少或不能用的原因，以及超過庫存的商品；與結帳共用同一套價格與優惠券規則，不寫入任何資料。
- 折價券清單顯示每張券「可折 $X」或不能使用的原因（例如「這張優惠券需要適用商品滿 2 件」）；購物車數量超過庫存時，金額框直接提示。
- 登入、註冊成功時由伺服器記住會員（express-session）；新增 `POST /member/logout`，登出時一併清除。session 7 天沒有使用才過期，secret 可用環境變數 `SESSION_SECRET` 設定。
- 購物車頁也能選折價券（原本只有結帳頁）；選好的折價券會記住，在購物車頁與結帳頁之間切換或重新整理都不會不見，結帳完成或登出時清除。
- 金額框顯示目前選用的折價券；限定品牌的券會註明「限 ○○ 商品」，未達條件時提示「目前未達使用條件」。

### 變更
- 結帳頁只保留右側金額框的「確認結帳」一顆按鈕（原本表單下方另有一顆功能相同的「結帳」）；表單下方改為「上一步：回購物車」。
- 右側金額框捲動時固定在畫面上，高度依內容調整（原本固定 1120px）。
- 結帳頁版面重新整理：表單分成「訂購人資料、運送方式、付款方式、發票」四個編號區塊；運送、付款、發票改成整張可點的選項卡片並附說明；輸入框加上「必填」標示，錯誤時外框變紅，按「確認結帳」若有漏填會捲到第一個有錯的區塊；7-11 地圖改成與表單同寬，選到的門市以框線顯示。
- 結帳頁支援平板與手機：原本固定 1300px 寬，手機上需要橫向捲動；現在平板以下金額框移到表單下方，手機上各區塊改成單欄。
- 購物流程步驟條改寫，寬度隨畫面縮放，已完成的步驟以黑色顯示。
- 金額框的明細順序改為小計、運費、折扣；結帳頁的商品清單高度依內容調整（原本固定 650px）。
- 窄螢幕時折價券視窗改為畫面寬度，不再超出畫面。
- 結帳時登入已過期，改用與交易紀錄相同的「重新登入」提示，登入後回到結帳頁。
- 交易紀錄與訂單明細遇到登入已過期時，改成只有「重新登入」一顆按鈕的提示，按下後帶到登入頁，登入成功後回到原本的頁面（原本只顯示提示，看不出要重新登入）。

### 移除
- 前端自行計算折扣的程式（約 200 行，與後端規則重複），購物車與結帳頁的金額改由 `/shopCart/quote` 計算。
- 前端舊結帳流程的 action（`getShopCart`、`fromServerorderBuyerInfo`、`returnTheOrder`、`forServerorderProductInfo`、`getOrderFromServer` 等）與沒有使用的檔案：`OrderInfo copy.js`、`backupOrderInfo.js`、`OrderSend.js`、`MaoCartShopTotal copy.js`、`DataCard.js`、`MaoCard.js`。

### 修正
- 舊 API 不需登入就能寫入訂單、把任何訂單改成「申請退貨中」、用訂單編號查到買家個資（已移除）。
- 結帳可冒用別人的會員編號與優惠券（改由 session 判斷）。
- 關閉的折價券視窗雖然看不見，仍會擋住結帳表單中間欄位的點擊。
- 信用卡有效期限的年份從三年前開始，預設選到已過期的年份；改成從今年開始。
- 會員中心點開訂單明細一律顯示「登入已過期」：明細請求沒有帶登入 cookie（購物車改用 session 後出現的問題）。
- 改掉網址裡的會員編號就能看到別人的訂單列表（改由 session 判斷）。
- 7-11 門市地圖往下捲時會蓋住導覽列。
- 捲動時畫面頂端出現的重複金額列會疊在導覽列上，已移除。
- 運費、小計、折扣、總金額加上千分位與 `$`（原本顯示 23400，商品卻是 $23,400）。
- 修改商品數量後，已選折價券的折扣會重新計算（原本維持舊的折扣）。

---

## [2.1.0] - 2026-11-28　Docker 正式版（本機部署）

### 新增
- `docker-compose.prod.yml`：正式版一次啟動資料庫、API、前端；網站在 http://localhost:8080，容器當掉或重開機後自動重新啟動，資料庫使用獨立的 volume。
- `docker/prod.Dockerfile`：`web`（React 打包後由 nginx 提供）與 `api`（只含後端）兩個映像；`docker/prod.Dockerfile.dockerignore` 控制送進建置的檔案。
- `docker/nginx.conf`：提供打包後的檔案；圖片直接讀取掛載的 `ccc/public`（不放進映像，上傳後立即看得到）；其他網址交給 React Router。

### 變更
- 登入、註冊後與登出的跳轉改用相對路徑（原本寫死 `http://localhost:3000`），開發版與正式版都適用。
- API 的 CORS 白名單加入 `http://localhost:8080`。
- README 的啟動說明改寫為開發版／正式版對照；`ccc/README.md` 改為指向根目錄 README。

---

## [2.0.0] - 2026-11-28　商品分類 API 重構

### ⚠ 不相容
- 移除 `/items/watch`、`/items/headset`、`/items/actioncamera`、`/items/surrounding`、`/items/itemhis/:name`、`/items/itemCategoryId/:id`，改用 `GET /api/products`。
- 資料庫需要執行 `docker/db-init/02-products-schema.sql`：全新建立的資料庫會自動執行，已存在的資料庫要手動執行一次（指令見 README）。

### 新增
- `GET /api/categories`：分類清單與各分類商品數。
- `GET /api/products`：分類、品牌、價格區間、排序、分頁都在資料庫完成，回傳 `{ data, meta }`；錯誤回傳 `{ error: { code, message } }`。
- 資料表 `categories`（id 與優惠券的分類編號 1～4 相同）；`items` 新增由 MySQL 自動計算的 `categoryId` 與整數 `price` 欄位，並建立索引。舊欄位保留不動。
- 前端共用 API 入口 `src/api/client.js`，伺服器位址可用 `REACT_APP_API_URL` 設定。

### 變更
- 四個分類頁（Watch、Headset、Actioncamera、Surrounding）合併為共用的 `CategoryPage`，網址不變。
- 品牌清單、排序、分頁改由伺服器提供；換頁時品牌清單仍列出整個分類的品牌。
- 商品頁的「相關商品」改用新 API，並排除目前這件商品。

### 修正
- 初始化腳本加上 `SET NAMES utf8mb4`，全新建立資料庫時中文分類名稱才對得上（否則所有商品都沒有分類）。

### 移除
- 前端的排序 action（`PriceHightToLow` 等）與篩選函式 `filterItems`。

---

## [1.4.0] - 2026-11-28　商品頁與分類頁介面調整

### 新增
- 商品頁「發表評論」實際可用：伺服器檢查已登入、買過此商品、尚未評論過；評分星星可點選，送出後評論列表立即更新（`GET /items/comment-eligibility`、`POST /items/comment`）。
- 分類頁商品分頁（每頁 12 件）與篩選區固定在畫面上。

### 變更
- 商品頁：主圖縮小、左右版面平衡；收藏／比較／分享改為橫排並放在購物車按鈕上方。
- 選圖改由單一狀態控制主圖與縮圖，目前那張加黑框並顯示張數。
- 右側會員／購物車／收藏／登出 icon 收進白色卡片。
- 評論區：星星顏色加深、每則評論加分隔線、回覆／有幫助／檢舉改為按鈕並提示尚未開放。
- 分類頁：「重設篩選」移到篩選區標題列；「比較商品」與「排序方式」並排；比較模式改用「加入比較／移除比較」按鈕；下方比較列加高。

### 修正
- 商品頁選圖的左右鍵與點縮圖切換失效。
- 技術規格區文字超出白底、蓋到評論。

---

## [1.3.0] - 2026-11-28　全模組錯誤修正

### ⚠ 不相容（只影響另一個專案的後台前端）
- 後台回覆的修改／刪除改用 `replyId`，只帶 `commentId` 會回 400。
- 後台上傳 API 的回應從字串 `'done'` 改為 JSON（含新檔名）。
- 登入後瀏覽器只保存帳號，不再保存密碼。

### 新增
- 伺服器端登入 `POST /member/login`（支援舊資料的 SHA1 密碼、停用帳號）。
- 根目錄 README：功能、架構、Docker 啟動、測試帳號、分工、已知限制。

### 修正
- 會員：未登入進會員中心導向登入頁；資料編輯驗證；Header 登入狀態；交易紀錄一張訂單一列並可看明細。
- 商品：價格篩選與排序改用數字；首頁精選商品；規格與評分；比較清單；找不到商品顯示 404；搜尋改用參數化查詢。
- 優惠券：領券由伺服器檢查期間、張數與重複領取；會員優惠券分頁；後台列表。
- 故事社群：發表與刪除使用交易；按讚不重複；未登入回 401；搜尋改用參數化查詢。
- 後台 API：資料庫錯誤不再讓請求卡住；上傳改用 uuid 檔名；假訂單產生器預設停用。
- 購物車：推薦區收藏判斷；平台券的分類預覽。

---

## [1.2.1] - 2026-11-28　註冊修正

### 修正
- 註冊重複帳號時卡住，改為顯示明確訊息；註冊成功才寫入登入資料。
- 新會員進會員中心因缺少頭像而白屏，改用預設頭像。

---

## [1.2.0] - 2026-11-28　購物車與結帳

### 新增
- 伺服器端結帳 `POST /shopCart/checkout`：在交易中重算金額、扣庫存、核銷優惠券並產生訂單編號；`GET /shopCart/order/:orderId` 查詢訂單。

### 修正
- 重新整理後購物車消失、Header 數量不同步、優惠券可重複使用、超賣、門市與付款方式未儲存、空購物車可下單等問題。

---

## [1.1.0] - 2026-11-28　建置環境升級

### 新增
- Docker Compose（MySQL 8、Express API、React 開發伺服器），第一次啟動自動匯入初始資料。

### 變更
- 套件升級以支援 Node 20 以上與 MySQL 8（mysql2、sass、react-scripts 3.4.4）。

---

## [1.0.0] - 2020-04-15　成果發表原始版

- 資策會團體專題 tripleC 3C 電商平台：會員、商品與比較、購物車結帳、優惠券、故事社群、後台 API。

[2.1.0]: https://github.com/nichaschang/iii_project/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/nichaschang/iii_project/compare/v1.4.0...v2.0.0
[1.4.0]: https://github.com/nichaschang/iii_project/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/nichaschang/iii_project/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/nichaschang/iii_project/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/nichaschang/iii_project/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/nichaschang/iii_project/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/nichaschang/iii_project/releases/tag/v1.0.0
