-- 2026 會員購物車：購物車存在伺服器、綁定會員，換電腦或換瀏覽器登入後都看得到
-- 舊的 shopcart 表（複製商品名稱與價格字串、沒有會員關聯）沒有程式在用，保留不動。
-- 第一次啟動 db 容器時自動執行；已存在的資料庫可手動執行一次（可重複執行）。

SET NAMES utf8mb4;
USE `triplec`;

CREATE TABLE IF NOT EXISTS `cart_items` (
  `mId` INT NOT NULL,
  `itemId` INT NOT NULL,
  `count` INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- 加入購物車的時間（決定顯示順序）
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`mId`, `itemId`),
  CONSTRAINT `fk_cart_member` FOREIGN KEY (`mId`) REFERENCES `member` (`ID`) ON DELETE CASCADE,
  CONSTRAINT `fk_cart_item` FOREIGN KEY (`itemId`) REFERENCES `items` (`itemId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
