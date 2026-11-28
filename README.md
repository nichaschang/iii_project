# tripleC 3C 電商平台

tripleC 是一個專賣 **3C 運動與生活配件** 的電商網站，商品分成穿戴式裝置（智慧手錶、手環）、耳機／喇叭、運動攝影機與周邊四大類，共約 200 件商品。

網站除了一般的「瀏覽 → 加入購物車 → 結帳」流程，還結合了：

- **商品規格比較**：同類商品最多 4 件並排比較規格。
- **優惠券**：限時領取、限定分類或品牌、滿額或滿件折扣，結帳時自動核銷。
- **故事社群**：會員可以發表使用心得、按讚與留言，和商品互相導流。

這是 2020 年資策會（III）的 5 人團體專題（成果發表版本為 v1.0.0）。2026 年重新整理：改用 Docker 建置、逐模組修正錯誤、補上伺服器端驗證，並重構部分 API，詳見 [CHANGELOG.md](CHANGELOG.md)。

## 目前功能

### 逛商品

| 功能 | 說明 | 網址 |
|---|---|---|
| 首頁 | 主視覺、精選商品、廣告、商品搜尋 | `/`、`/search` |
| 分類列表 | 四大分類；品牌與價格篩選、排序（熱銷、最新、價格）、每頁 12 件分頁；篩選區捲動時固定 | `/watch`、`/headset`、`/actioncamera`、`/surrounding` |
| 商品頁 | 多張商品圖切換、依分類顯示技術規格、平均評分、收藏、加入比較、分享、加入購物車、立即購買 | `/commidty/:id` |
| 評論 | 查看評論；買過的會員可發表評分與心得（每件商品一次） | 商品頁下方 |
| 相關商品與瀏覽紀錄 | 同分類／同品牌推薦，記錄最近看過的 20 件商品，可清除 | 商品頁下方 |
| 規格比較 | 同分類最多 4 件並排比較（周邊除外） | `/Comparepageswatch` 等 |

### 購物與結帳

| 功能 | 說明 | 網址 |
|---|---|---|
| 購物車 | 調整數量（不超過庫存）、刪除、移到收藏，顯示品項小計。未登入時存在瀏覽器；登入後存在伺服器並綁定會員，換電腦或換瀏覽器都看得到，登入時會合併未登入時加入的商品 | `/member/ShopCartList` |
| 推薦產品 | 購物車與收藏頁下方，依購物車裡最多的分類推薦熱門商品，排除已在購物車的商品（購物車是空的就推薦全站熱門） | 購物車頁下方 |
| 折價券 | 購物車頁與結帳頁都能選；每張券顯示可折金額或不能使用的原因，金額由伺服器試算 | 金額框「選擇折價券」 |
| 結帳 | 訂購人資料、運送方式（7-11 地圖選門市、萊爾富、宅配）、付款方式（貨到付款、信用卡、ATM）、發票（個人、捐贈、公司戶統編檢查） | `/OrderInfo` |
| 建立訂單 | 伺服器在同一個交易中重算金額、檢查並扣庫存、核銷優惠券、產生訂單編號 | — |
| 訂單明細 | 結帳完成後顯示，重新整理也能查看（只能看自己的訂單）；含狀態歷程，出貨前可取消 | `/Orderbill/:訂單編號` |
| 訂單狀態 | 訂單處理中 → 已出貨 → 已送達（7 天後顯示已完成）；出貨前可取消（退回庫存與優惠券），送達後 7 天內可申請退貨（填原因，申請即完成並退回庫存） | 見下方「訂單狀態流程」 |

### 會員

| 功能 | 說明 | 網址 |
|---|---|---|
| 註冊、登入、登出 | 伺服器驗證帳密並以 session 記住登入；停用帳號不能登入 | `/memberlogin` |
| 會員資料 | 修改 email、密碼、姓名、性別、生日、電話、地址（含格式檢查） | `/memberedit` |
| 交易紀錄 | 一張訂單一張卡片；篩選：訂單編號搜尋、期間（全部／1 個月內／1 年內／自訂日期）、狀態分頁籤（含筆數）。卡片固定兩個按鈕「查看明細」「⋯ 更多」，取消訂單、申請退貨放在「更多」選單最下方；明細含狀態歷程 | `/memberedit/memberorder/:帳號` |
| 我的收藏 | 商品卡片格狀排列並分頁（桌機在會員頁固定高度內完整呈現）；移到購物車、移除收藏 | `/memberedit/ShopCartLike` |
| 我的優惠券 | 分成可使用／已使用／已過期 | `/memberedit/memberCoupon` |

### 優惠券專區

| 功能 | 說明 | 網址 |
|---|---|---|
| 領取優惠券 | 一般券與每小時輪替的限時券；伺服器檢查期間、剩餘張數、是否已領過 | `/getCoupon` |

### 故事社群

| 功能 | 說明 | 網址 |
|---|---|---|
| 故事牆 | 瀏覽、依關鍵字或標籤搜尋、排序、分頁 | `/stories` |
| 故事內容 | 閱讀、按讚、留言、觀看數 | `/stories/story/:id` |
| 寫故事 | 獨立的編輯頁（不在會員中心內）：圖文編輯器、自動存草稿、發表；也用來編輯已發布故事與草稿 | `/story-editor/new`、`/story-editor/story/:id`、`/story-editor/draft/:id` |
| 我的故事 | 會員中心只列出故事與草稿（標題連到前台故事頁或編輯頁），可隱藏、刪除、看讀者留言與回覆 | `/member/stories`、`/member/stories/drafts` |

### 訂單管理（店家端）

| 功能 | 說明 | 網址 |
|---|---|---|
| 訂單管理 | 依狀態分頁籤（含筆數）、搜尋訂單編號／姓名／電話、分頁；標記已出貨、已送達，或取消處理中的訂單；明細含狀態歷程。只有 `ADMIN_ACCOUNTS` 列出的帳號能使用，管理員在會員選單會看到「訂單管理」 | `/admin/orders` |

### 後台 API

後台畫面是另一個專案，這裡只提供 API（`/backend/*`）：留言回覆管理、圖片上傳、商品資料匯入、優惠券與廣告管理等。

### 尚未提供的功能

- 訂單評價（交易紀錄中顯示「尚未開放」）。
- 實際的線上付款（信用卡、ATM 目前只記錄付款方式）。
- 故事留言的「有幫助」「檢舉」。

## 技術架構

| 層 | 技術 | 位置 |
|---|---|---|
| 前端 | React 16、Redux（thunk）、React Router、react-bootstrap、Sass | `ccc/src`，開發版 port 3000／正式版 port 8080（nginx） |
| 後端 | Express、mysql2（連線池）、multer、express-session | `ccc/db`，入口 `server.js`，port 5500 |
| 資料庫 | MySQL 8.0（Docker），初始資料 `ccc/db/報告版.sql` | port 3306 |

```
開發版：瀏覽器 ──► web（React 開發伺服器 :3000）
正式版：瀏覽器 ──► web（nginx :8080，靜態檔＋ccc/public 圖片）
           │
           └─ fetch ─► api（Express :5500）──► db（MySQL 8）
```

## 用 Docker 啟動

只需要安裝 Docker（Docker Desktop 或 OrbStack），不用再裝 XAMPP、MySQL 或 Node。

> 2020 年的原始版（v1.0.0）是用 XAMPP 的 MariaDB、手動 `node server.js` 與 `npm start` 啟動；從 v1.1.0 起改用 Docker。

專案提供兩套設定，用途不同、不能同時開（都使用 5500 port）：

| | 開發版 | 正式版 |
|---|---|---|
| 設定檔 | `docker-compose.yml` | `docker-compose.prod.yml` |
| 網站 | http://localhost:3000 | http://localhost:8080 |
| 前端 | React 開發伺服器，存檔自動更新 | 打包成靜態檔，由 nginx 提供 |
| 後端 | 程式碼掛載進容器，改完 `restart api` | 程式碼包進映像，改完要重新建置 |
| 資料庫 | `iii_project_triplec-db-data` | `triplec-prod_db-data`（與開發版分開） |
| 適合 | 寫程式、除錯 | 展示、確認打包後的效果 |

### 第一次準備

```bash
cp .env.example .env
```

打開 `.env` 填入資料庫密碼（`DB_PASSWORD`、`DB_ROOT_PASSWORD`）。兩套設定共用這個檔案。

訂單管理頁的管理員帳號用 `ADMIN_ACCOUNTS` 設定（逗號分隔）。開發版沒設定時預設是測試帳號 `test`；正式版沒設定時沒有人能進入訂單管理。

### 開發版

```bash
docker compose up -d --build
```

- 網站 http://localhost:3000、API http://localhost:5500、資料庫 localhost:3306。
- 第一次啟動時自動匯入初始資料（並把 2020 年 MariaDB 的語法轉成 MySQL 8 可用），接著建立商品分類欄位。
- 前端存檔會自動更新；改後端後執行 `docker compose restart api`。
- 停止：`docker compose down`；清空資料庫重新匯入：`docker compose down -v` 後再 `up`。

### 正式版

```bash
docker compose down
```

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

- 網站 http://localhost:8080、API http://localhost:5500；資料庫不對外開 port。
- 第一次建置要安裝套件並打包前端，約需數分鐘；之後改了程式要再加 `--build` 重新建置。
- 商品與故事圖片不放進映像，nginx 直接讀 `ccc/public`；上傳的檔案也寫回這個資料夾。
- 容器當掉或電腦重開機後會自動重新啟動。
- 停止：`docker compose -f docker-compose.prod.yml down`；清空資料庫：加上 `-v`。

### 相關檔案

| 檔案 | 用途 |
|---|---|
| `docker-compose.yml` | 開發版：db、api、web（熱重載） |
| `docker-compose.prod.yml` | 正式版：db、api、web（nginx） |
| `docker/node.Dockerfile` | 開發版的 Node 環境 |
| `docker/prod.Dockerfile` | 正式版映像（`web`：打包＋nginx；`api`：Express） |
| `docker/nginx.conf` | 正式版前端：靜態檔、圖片、React Router 網址 |
| `docker/db-init/` | 第一次建立資料庫時依序執行：匯入資料（01）、商品分類欄位（02）、會員購物車資料表（03）、訂單狀態紀錄表（04） |
| `.env.example` | 環境變數範本 |

## 商品 API（2026 重構）

商品分類列表改由一條 REST API 提供，篩選、排序、分頁都在資料庫完成：

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/categories` | 分類清單（slug、中文名稱、英文標題、是否可比較、商品數） |
| GET | `/api/products` | 商品列表，參數見下 |

`/api/products` 參數：`category`（`watch`／`headset`／`actioncamera`／`surrounding`，也接受分類 id 或中文名稱）、`brand`（可重複）、`minPrice`、`maxPrice`、`sort`（`default`／`newest`／`price_asc`／`price_desc`／`hot`）、`page`、`pageSize`（最多 48）、`exclude`（排除商品，可重複或逗號分隔）。

回應格式：`{ data: [...], meta: { total, page, pageSize, totalPages, category, brands, priceRange } }`；錯誤為 `{ error: { code, message } }`。

資料庫由 `docker/db-init/02-products-schema.sql` 新增 `categories` 表，以及 `items.categoryId`、`items.price` 兩個由 MySQL 自動計算的欄位（舊欄位 `itemCategoryId`、`itemPrice` 保留不動）。已經建立過的資料庫可手動執行一次：

```bash
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD"' < docker/db-init/02-products-schema.sql
```

前端四個分類頁共用 `ccc/src/chin/CategoryPage.js`，透過 `ccc/src/api/client.js` 呼叫 API（伺服器位址可用 `REACT_APP_API_URL` 設定）。

## 訂單狀態流程

```
訂單處理中 ──店家：標記已出貨──▶ 已出貨 ──店家：標記已送達──▶ 已送達 ──超過 7 天──▶（顯示為）已完成
    │                                                          │
    └─會員或店家：取消──▶ 已取消（退回庫存與優惠券）            └─會員 7 天內申請退貨──▶ 退貨完成（退回庫存）
```

- 狀態存在 `orderdetail.outStatus`；每次變更另記一筆到 `order_status_log`（時間、操作者、原因），由 `docker/db-init/04-order-status.sql` 建立。已經建立過的資料庫可手動執行一次（可重複執行）：

  ```bash
  docker compose exec -T db sh -c 'mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD"' < docker/db-init/04-order-status.sql
  ```

- 會員 API（需登入）：`POST /shopCart/order/:orderId/cancel`、`POST /shopCart/order/:orderId/return`（`{ reason }`）。
- 管理員 API（需登入且帳號在 `ADMIN_ACCOUNTS`）：`GET /api/admin/me`、`GET /api/admin/orders?status=&q=&page=`、`GET /api/admin/orders/:orderId`、`POST /api/admin/orders/:orderId/status`（`{ to, note }`）。
- 程式：`ccc/db/orderStatus.js`（狀態與可做的變更）、`ccc/db/adminOrders.js`、`ccc/src/mao/AdminOrders.js`、`ccc/src/api/orderStatus.js`。

## 測試帳號

- 初始資料的會員 1～36 號密碼以 SHA1 儲存，登入時輸入明碼即可，例如帳號 `test`、密碼 `test`。
- 也可以在網站上自行註冊新會員。
- 開發版的 `test` 同時是訂單管理的管理員。

## 模組分工

| 成員 | 負責模組 | 主要檔案 |
|---|---|---|
| mao | 購物車、結帳、訂單、推薦商品 | `src/mao`、`db/shopCart.js`、`db/checkout.js` |
| Irene | 會員註冊登入、會員中心、交易紀錄 | `src/Irene`、`db/member.js` |
| chin | 商品列表、篩選排序、商品頁、比較 | `src/chin`、`db/items.js` |
| stacey | 優惠券、廣告、收藏 | `src/stacey`、`db/getCoupon.js` |
| biki | 首頁、故事社群、搜尋 | `src/biki`、`db/stories.js`、`db/home.js` |
| — | 後台 API（後台前端為另一專案） | `db/backend.js` |

## 2026 修正摘要

每處修改都標有 `// 2026 修正：` 註解，可用 `grep -rn "2026 修正" ccc/src ccc/db` 找到。

- **購物車與結帳**：購物車存在瀏覽器、重整不消失；結帳改由伺服器在交易中重算金額、扣庫存、核銷優惠券並產生訂單編號。
- **會員**：註冊重複帳號有提示；伺服器端驗證登入、停用帳號不能登入；未登入進會員中心導向登入頁；資料編輯有驗證；會員中心選單改寫（桌機左側卡片、窄螢幕改為分頁標籤），各頁內容區高度統一；交易紀錄改為訂單卡片、狀態篩選與操作選單。
- **商品**：價格篩選與排序改用數字；首頁精選商品改讀資料庫；規格與評分依實際資料；比較清單不重複；找不到商品顯示 404。
- **優惠券**：領券由伺服器檢查期間、張數與重複領取；會員優惠券分成可使用／已使用／已過期。
- **故事社群**：發表與刪除使用交易；按讚不重複；未登入時回 401；搜尋改用參數化查詢。
- **後台 API**：所有資料庫錯誤都會回應、不再卡住；上傳改用 uuid 檔名；假訂單產生器預設停用。

## 版本管理

目前版本：**v3.0.0**。每個版本改了什麼寫在 [CHANGELOG.md](CHANGELOG.md)，git 上也有同名 tag。

| 版本 | 內容 |
|---|---|
| v3.0.0 | 會員購物車、訂單狀態流程與訂單管理頁、購物流程與會員中心介面改版（已建立的資料庫需執行 `03`、`04` 兩支 SQL） |
| v2.1.0 | Docker 正式版（nginx，http://localhost:8080） |
| v2.0.0 | 商品分類 API 重構（`/api/products`），舊分類路由移除 |
| v1.4.0 | 商品頁與分類頁介面調整、發表評論 |
| v1.3.0 | 全模組錯誤修正、README |
| v1.2.1 | 註冊卡住與新會員白屏 |
| v1.2.0 | 購物車與伺服器端結帳 |
| v1.1.0 | Docker 與 MySQL 8 建置環境 |
| v1.0.0 | 2020 成果發表原始版 |

版本號採 `主版.次版.修補`：有不相容改動（移除 API、資料庫要手動調整）加主版；新增功能或一批修正加次版；只修錯誤加修補。

查看某個版本：

```bash
git tag -n
```

```bash
git show v2.0.0 --stat
```

比較兩個版本之間的改動：

```bash
git log --oneline v1.4.0..v2.0.0
```

發布新版本時：

1. 在 `CHANGELOG.md` 最上方新增一段，列出新增／變更／修正／移除與不相容的地方。
2. 修改 `ccc/package.json` 的 `version`（例如 `npm version 3.0.0 --no-git-tag-version`，會一併更新 package-lock）。
3. commit 後打 tag：`git tag -a v3.0.0 -m "v3.0.0 版本說明"`。
4. 推上 GitHub 時連 tag 一起推：`git push origin <分支> --tags`。

## 已知限制

- 結帳與查詢訂單已改用伺服器 session 判斷會員；但會員資料、優惠券、收藏、故事等其他功能仍由前端傳 `userId`／`mb_id`／`usrId`，可以被偽造。
- 後台 API 沒有登入驗證（可設定 `BACKEND_ADMIN_TOKEN` 開啟簡易 token 檢查），`/backend/db/:table` 可讀取任意資料表。
- 收藏與按讚在極端同時送出時仍可能重複，徹底解決需要在資料表加唯一索引。
- 初始資料的廣告方案日期都在 2020 年。
