-- 2026 訂單狀態流程：記錄每次狀態變更（時間、操作者、原因）
-- 狀態本身仍存在 orderdetail.outStatus（同一張訂單每列相同），這張表是歷程。
-- 第一次啟動 db 容器時自動執行；已存在的資料庫可手動執行一次（可重複執行）。

SET NAMES utf8mb4;
USE `triplec`;

CREATE TABLE IF NOT EXISTS `order_status_log` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `orderId` VARCHAR(20) NOT NULL,
  `status` VARCHAR(20) NOT NULL,                      -- 變更後的狀態
  `actor` VARCHAR(10) NOT NULL,                       -- member／admin／system
  `actorId` INT NULL,                                 -- 操作的會員 ID（system 為 NULL）
  `note` VARCHAR(200) NULL,                           -- 例如退貨原因、取消說明
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order_status_log_order` (`orderId`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;  -- 與 orderdetail／orderbuyer 相同，JOIN 時不會有定序衝突

-- 舊資料裡狀態是空白或字串 'undefined' 的訂單，視為處理中
UPDATE `orderdetail` SET `outStatus` = '訂單處理中'
WHERE `outStatus` IS NULL OR `outStatus` IN ('', 'undefined');

-- 已存在、還沒有歷程的訂單補一筆「訂單成立」
INSERT INTO `order_status_log` (`orderId`, `status`, `actor`, `note`, `created_at`)
SELECT b.`orderId`, '訂單處理中', 'system', '訂單成立', b.`created_at`
FROM `orderbuyer` b
WHERE NOT EXISTS (SELECT 1 FROM `order_status_log` l WHERE l.`orderId` = b.`orderId`);

-- 查訂單、改狀態都用 orderId 找明細
DROP PROCEDURE IF EXISTS `tc_order_status_index`;
DELIMITER //
CREATE PROCEDURE `tc_order_status_index`()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orderdetail' AND index_name = 'idx_orderdetail_order') THEN
    ALTER TABLE `orderdetail` ADD INDEX `idx_orderdetail_order` (`orderId`);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orderbuyer' AND index_name = 'idx_orderbuyer_order') THEN
    ALTER TABLE `orderbuyer` ADD INDEX `idx_orderbuyer_order` (`orderId`);
  END IF;
END //
DELIMITER ;
CALL `tc_order_status_index`();
DROP PROCEDURE `tc_order_status_index`;
