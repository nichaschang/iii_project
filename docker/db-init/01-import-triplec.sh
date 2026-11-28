#!/bin/bash
# 匯入 ccc/db/報告版.sql（不修改原檔）。
# 原檔是 MariaDB 10.4 匯出的，以下為 MySQL 8 不接受的語法，匯入時即時轉換：
#   varchar 欄位 DEFAULT current_timestamp()（platformadmins.aVerify、vendoradmins.vaVerify、vendors.vVerify，皆未被程式使用）
#   → 可為 NULL 的改成 DEFAULT NULL；NOT NULL 的改成 DEFAULT ''
set -euo pipefail
sed -E \
  -e 's/(varchar\([0-9]+\)[^,]*NOT NULL) DEFAULT current_timestamp\(\)/\1 DEFAULT '"''"'/' \
  -e 's/(varchar\([0-9]+\)[^,]*) DEFAULT current_timestamp\(\)/\1 DEFAULT NULL/' \
  /seed/triplec.sql \
  | mysql -uroot -p"$MYSQL_ROOT_PASSWORD"
echo "triplec import done"
