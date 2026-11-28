# tripleC 3C 電商平台（資策會團體專題，2020）

穿戴式裝置、耳機／喇叭、運動攝影機與周邊的電商網站，含會員、商品比較、購物車結帳、優惠券、故事社群與後台 API。
2026 年重新整理：升級建置環境（Node 20／MySQL 8／Docker Compose），並逐模組修正錯誤。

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
| `docker/db-init/` | 第一次建立資料庫時執行：匯入資料、建立商品分類欄位 |
| `.env.example` | 環境變數範本 |

## 商品 API（2026 重構）

商品分類列表改由一條 REST API 提供，篩選、排序、分頁都在資料庫完成：

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/categories` | 分類清單（slug、中文名稱、英文標題、是否可比較、商品數） |
| GET | `/api/products` | 商品列表，參數見下 |

`/api/products` 參數：`category`（`watch`／`headset`／`actioncamera`／`surrounding`，也接受分類 id 或中文名稱）、`brand`（可重複）、`minPrice`、`maxPrice`、`sort`（`default`／`newest`／`price_asc`／`price_desc`／`hot`）、`page`、`pageSize`（最多 48）、`exclude`（排除某個商品）。

回應格式：`{ data: [...], meta: { total, page, pageSize, totalPages, category, brands, priceRange } }`；錯誤為 `{ error: { code, message } }`。

資料庫由 `docker/db-init/02-products-schema.sql` 新增 `categories` 表，以及 `items.categoryId`、`items.price` 兩個由 MySQL 自動計算的欄位（舊欄位 `itemCategoryId`、`itemPrice` 保留不動）。已經建立過的資料庫可手動執行一次：

```bash
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD"' < docker/db-init/02-products-schema.sql
```

前端四個分類頁共用 `ccc/src/chin/CategoryPage.js`，透過 `ccc/src/api/client.js` 呼叫 API（伺服器位址可用 `REACT_APP_API_URL` 設定）。

## 測試帳號

- 初始資料的會員 1～36 號密碼以 SHA1 儲存，登入時輸入明碼即可，例如帳號 `test`、密碼 `test`。
- 也可以在網站上自行註冊新會員。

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
- **會員**：註冊重複帳號有提示；伺服器端驗證登入、停用帳號不能登入；未登入進會員中心導向登入頁；資料編輯有驗證；交易紀錄一張訂單一列並可看明細。
- **商品**：價格篩選與排序改用數字；首頁精選商品改讀資料庫；規格與評分依實際資料；比較清單不重複；找不到商品顯示 404。
- **優惠券**：領券由伺服器檢查期間、張數與重複領取；會員優惠券分成可使用／已使用／已過期。
- **故事社群**：發表與刪除使用交易；按讚不重複；未登入時回 401；搜尋改用參數化查詢。
- **後台 API**：所有資料庫錯誤都會回應、不再卡住；上傳改用 uuid 檔名；假訂單產生器預設停用。

## 版本管理

目前版本：**v2.1.0**。每個版本改了什麼寫在 [CHANGELOG.md](CHANGELOG.md)，git 上也有同名 tag。

| 版本 | 內容 |
|---|---|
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
2. 修改 `ccc/package.json` 的 `version`（例如 `npm version 2.1.0 --no-git-tag-version`，會一併更新 package-lock）。
3. commit 後打 tag：`git tag -a v2.1.0 -m "v2.1.0 版本說明"`。
4. 推上 GitHub 時連 tag 一起推：`git push origin <分支> --tags`。

## 已知限制

- 會員身分由前端傳 `userId`／`mb_id` 給後端，沒有 session 或 token 驗證，可以被偽造。
- 後台 API 沒有登入驗證（可設定 `BACKEND_ADMIN_TOKEN` 開啟簡易 token 檢查），`/backend/db/:table` 可讀取任意資料表。
- 收藏與按讚在極端同時送出時仍可能重複，徹底解決需要在資料表加唯一索引。
- 初始資料的廣告方案日期都在 2020 年。
