#!/usr/bin/env sh
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: restore-mysql.sh <backup.sql.gz> <target_database>" >&2
  exit 1
fi

backup_file="$1"
target_database="$2"
config_file="${MYSQL_CONFIG_FILE:-$HOME/.my.cnf}"

gzip -cd "$backup_file" | mysql --defaults-extra-file="$config_file" "$target_database"
