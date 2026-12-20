import 'package:flutter/material.dart';
import 'package:joufood_core/joufood_core.dart';

void main() => runApp(const MerchantApp());

class MerchantApp extends StatelessWidget {
  const MerchantApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: "JouFood Merchant",
    theme: AppTheme.light,
    home: const MerchantLoginScreen(),
  );
}

class MerchantLoginScreen extends StatefulWidget {
  const MerchantLoginScreen({super.key});

  @override
  State<MerchantLoginScreen> createState() => _MerchantLoginScreenState();
}

class _MerchantLoginScreenState extends State<MerchantLoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool loading = false;

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> login() async {
    if (loading) return;
    setState(() => loading = true);
    await Future<void>.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() => loading = false);
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const MerchantShell()),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: 64),
            Text("JouFood Merchant", style: AppTypography.title.copyWith(fontSize: 28)),
            const SizedBox(height: AppSpacing.lg),
            AppTextField(label: "Email", controller: email, keyboardType: TextInputType.emailAddress),
            const SizedBox(height: AppSpacing.md),
            AppTextField(label: "Password", controller: password, obscureText: true),
            const SizedBox(height: AppSpacing.lg),
            AppButton(label: "Masuk", isLoading: loading, onPressed: login),
          ],
        ),
      ),
    ),
  );
}

class MerchantShell extends StatefulWidget {
  const MerchantShell({super.key});

  @override
  State<MerchantShell> createState() => _MerchantShellState();
}

class _MerchantShellState extends State<MerchantShell> {
  int index = 0;

  @override
  Widget build(BuildContext context) {
    final pages = const [
      _MerchantPage(title: "Beranda", message: "Ringkasan laporan penjualan"),
      _MerchantPage(title: "Pesanan", message: "Antrean pesanan toko"),
      _MerchantPage(title: "Kelola Menu", message: "Daftar menu dan stok"),
      _MerchantPage(title: "Pengaturan", message: "Profil, ongkir, jadwal, dan QRIS"),
    ];
    return Scaffold(
      body: SafeArea(child: IndexedStack(index: index, children: pages)),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (value) => setState(() => index = value),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: "Beranda"),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: "Pesanan"),
          NavigationDestination(icon: Icon(Icons.restaurant_menu_outlined), label: "Kelola Menu"),
          NavigationDestination(icon: Icon(Icons.settings_outlined), label: "Pengaturan"),
        ],
      ),
    );
  }
}

class _MerchantPage extends StatelessWidget {
  final String title;
  final String message;

  const _MerchantPage({required this.title, required this.message});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: Padding(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: StateView(
        isLoading: false,
        isEmpty: true,
        errorMessage: null,
        onRetry: null,
        emptyTitle: message,
        emptyMessage: "Data akan dimuat dari API setelah kontrak backend lengkap.",
        child: const SizedBox.shrink(),
      ),
    ),
  );
}
