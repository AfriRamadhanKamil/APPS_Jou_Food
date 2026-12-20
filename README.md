# JouFood

MVP JouFood untuk Kecamatan Sijunjung, Kabupaten Sijunjung.

## Backend

1. Buat database MySQL `joufood`.
2. Salin `backend/.env.example` menjadi `backend/.env`.
3. Jalankan:
   ```bash
   cd backend
   npm.cmd install
   npm.cmd run prisma:generate
   npm.cmd run prisma:migrate
   npm.cmd run seed
   npm.cmd run dev
   ```

Health check: `GET http://localhost:3000/api/v1/health`

## Flutter

```bash
cd packages/joufood_core && flutter pub get
cd ../../apps/customer_app && flutter pub get && flutter run
cd ../merchant_app && flutter pub get && flutter run
cd ../admin_web
npm.cmd install
npm.cmd run dev
```
