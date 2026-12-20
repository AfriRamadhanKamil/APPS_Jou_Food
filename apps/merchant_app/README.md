# JouFood Merchant

## Login dari HP fisik

1. Pastikan HP dan komputer berada pada jaringan Wi-Fi yang sama.
2. Jalankan backend agar menerima koneksi jaringan:
   ```powershell
   cd backend
   npm.cmd run dev
   ```
3. Jalankan aplikasi dengan IPv4 komputer saat ini, misalnya `192.168.1.16`:
   ```powershell
   cd apps/merchant_app
   flutter run --dart-define=API_BASE_URL=http://192.168.1.16:3000/api/v1
   ```

Port default backend adalah `3000`. Jika alamat IP laptop berubah, jalankan `ipconfig` dan gunakan IPv4 aktif pada jaringan Wi-Fi.
