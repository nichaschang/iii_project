-- 2026 商品 API 重構：分類表與數字價格
-- 只新增、不修改舊欄位：items.itemCategoryId（中文分類）與 items.itemPrice（"$25,495" 字串）照舊保留，
-- 舊程式（購物車、訂單、後台）不受影響。新欄位由 MySQL 自動從舊欄位計算，寫入時不必另外處理。
-- 第一次啟動 db 容器時會在 01-import-triplec.sh 之後自動執行；已存在的資料庫可手動執行一次。

-- 初始化時 mysql 用戶端預設不是 UTF-8，不設定的話中文分類名稱會對不上，所有商品的 categoryId 都會是 NULL
SET NAMES utf8mb4;
USE `triplec`;

-- 分類表：id 與優惠券 coupon_rule.cpr_object 的 1～4 相同，slug 用於網址與 API
CREATE TABLE IF NOT EXISTS `categories` (
  `id` TINYINT UNSIGNED NOT NULL,
  `slug` VARCHAR(30) NOT NULL,
  `name` VARCHAR(50) NOT NULL,
  `englishName` VARCHAR(50) NOT NULL,
  `hasCompare` TINYINT(1) NOT NULL DEFAULT 1,
  `sortOrder` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_categories_slug` (`slug`),
  UNIQUE KEY `uk_categories_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `categories` (`id`, `slug`, `name`, `englishName`, `hasCompare`, `sortOrder`) VALUES
  (1, 'watch',        '穿戴式裝置', 'WEARABLE DEVICES',  1, 1),
  (2, 'headset',      '耳機/喇叭',  'HEADPHONE/SPEAKER', 1, 2),
  (3, 'actioncamera', '運動攝影機', 'ACTION CAMERA',     1, 3),
  (4, 'surrounding',  '周邊',       'SURROUNDING',       0, 4)
ON DUPLICATE KEY UPDATE `slug` = VALUES(`slug`), `name` = VALUES(`name`),
  `englishName` = VALUES(`englishName`), `hasCompare` = VALUES(`hasCompare`), `sortOrder` = VALUES(`sortOrder`);

-- items.categoryId：由中文分類換算（新增分類時要一併更新這個對照）
-- items.price：由 "$25,495" 轉成整數 25495，可建索引、可直接篩選排序
-- 用 procedure 包起來，重複執行時已存在的欄位會略過
DROP PROCEDURE IF EXISTS `tc_add_product_columns`;
DELIMITER //
CREATE PROCEDURE `tc_add_product_columns`()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'triplec' AND table_name = 'items' AND column_name = 'categoryId') THEN
    ALTER TABLE `items`
      ADD COLUMN `categoryId` TINYINT UNSIGNED
        GENERATED ALWAYS AS (CASE `itemCategoryId`
          WHEN '穿戴式裝置' THEN 1
          WHEN '耳機/喇叭' THEN 2
          WHEN '運動攝影機' THEN 3
          WHEN '周邊' THEN 4
        END) STORED AFTER `itemCategoryId`;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'triplec' AND table_name = 'items' AND column_name = 'price') THEN
    ALTER TABLE `items`
      ADD COLUMN `price` INT UNSIGNED
        GENERATED ALWAYS AS (CAST(REPLACE(REPLACE(`itemPrice`, '$', ''), ',', '') AS UNSIGNED)) STORED AFTER `itemPrice`;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics
                 WHERE table_schema = 'triplec' AND table_name = 'items' AND index_name = 'idx_items_category_price') THEN
    ALTER TABLE `items` ADD INDEX `idx_items_category_price` (`categoryId`, `price`);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics
                 WHERE table_schema = 'triplec' AND table_name = 'items' AND index_name = 'idx_items_category_brand') THEN
    ALTER TABLE `items` ADD INDEX `idx_items_category_brand` (`categoryId`, `name`(50));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints
                 WHERE table_schema = 'triplec' AND table_name = 'items' AND constraint_name = 'fk_items_category') THEN
    ALTER TABLE `items` ADD CONSTRAINT `fk_items_category`
      FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`);
  END IF;
END //
DELIMITER ;

CALL `tc_add_product_columns`();
DROP PROCEDURE `tc_add_product_columns`;
