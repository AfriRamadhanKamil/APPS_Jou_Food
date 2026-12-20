#!/usr/bin/env sh
set -eu

DATABASE="${MYSQL_DATABASE:-joufood_v1_dev}"
BACKUP_DIR="${MYSQL_BACKUP_DIR:-/var/backups/joufood}"
CONFIG_FILE="${MYSQL_CONFIG_FILE:-$HOME/.my.cnf}"

mkdir -p "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%d-%H%M%S)"
file="$BACKUP_DIR/${DATABASE}-${timestamp}.sql.gz"

mysqldump --defaults-extra-file="$CONFIG_FILE" \
  --single-transaction --routines --triggers --set-gtid-purged=OFF \
  "$DATABASE" | gzip -c > "$file"

find "$BACKUP_DIR" -type f -name "${DATABASE}-*.sql.gz" -mtime +7 -delete
echo "$file"
