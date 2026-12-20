# JouFood Customer

## Hubungkan ke backend

Untuk emulator Android:
```powershell
flutter run
```

Untuk HP fisik:
```powershell
flutter run --dart-define=API_BASE_URL=http://192.168.1.16:3000/api/v1
```

Ganti `192.168.1.16` dengan IPv4 laptop pada jaringan Wi-Fi yang sama. Pastikan backend berjalan dan port `3000` terbuka.
