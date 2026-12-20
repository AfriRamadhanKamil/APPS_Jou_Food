$ErrorActionPreference = "Stop"
$database = if ($env:MYSQL_DATABASE) { $env:MYSQL_DATABASE } else { "joufood_v1_dev" }
$backupDir = if ($env:MYSQL_BACKUP_DIR) { $env:MYSQL_BACKUP_DIR } else { Join-Path $PSScriptRoot "..\backups" }
$configFile = if ($env:MYSQL_CONFIG_FILE) { $env:MYSQL_CONFIG_FILE } else { Join-Path $HOME ".my.cnf" }

New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$timestamp = [DateTime]::UtcNow.ToString("yyyyMMdd-HHmmss")
$file = Join-Path $backupDir "$database-$timestamp.sql.gz"

& mysqldump --defaults-extra-file="$configFile" --single-transaction --routines --triggers --set-gtid-purged=OFF $database |
  gzip -c | Set-Content -Path $file -Encoding Byte

Get-ChildItem -Path $backupDir -Filter "$database-*.sql.gz" |
  Where-Object { $_.LastWriteTimeUtc -lt (Get-Date).ToUniversalTime().AddDays(-7) } |
  Remove-Item -Force

Write-Output $file
