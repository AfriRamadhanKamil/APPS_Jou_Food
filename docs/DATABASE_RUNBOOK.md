# JouFood Database Runbook

## Backup

Linux:

```sh
chmod 600 ~/.my.cnf
backend/scripts/backup-mysql.sh
```

Jadwal harian pukul 02:00 WIB (19:00 UTC):

```cron
0 19 * * * cd /path/to/APPS_Jou_Food/backend && MYSQL_DATABASE=joufood_v1_prod ./scripts/backup-mysql.sh
```

Kredensial tidak boleh diberikan lewat argumen `mysqldump -pPASSWORD`. Simpan konfigurasi di `~/.my.cnf` dengan mode `600`.

## Restore ke staging/test

```sh
backend/scripts/restore-mysql.sh /var/backups/joufood/joufood-v1.sql.gz joufood_v1_test
```

Verifikasi tabel dan data setelah restore dengan Prisma Studio atau query `information_schema`.

## Migrasi produksi

1. Jalankan backup database produksi.
2. Tetapkan `DATABASE_URL` produksi.
3. Jalankan `npx prisma migrate deploy`.
4. Jalankan `NODE_ENV=production npx prisma db seed`.
5. Verifikasi aplikasi, `/api/v1/health`, jumlah tabel, dan audit migrasi.

Dilarang menjalankan `prisma migrate dev`, `prisma migrate reset`, atau mengubah DDL melalui GUI pada produksi.
