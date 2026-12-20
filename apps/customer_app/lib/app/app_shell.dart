import 'package:flutter/material.dart';
import '../features/home/screens/home_screen.dart';

class CustomerAppShell extends StatefulWidget {
  const CustomerAppShell({super.key});

  @override
  State<CustomerAppShell> createState() => _CustomerAppShellState();
}

class _CustomerAppShellState extends State<CustomerAppShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      const HomeScreen(),
      const _SimplePage(title: "Pesanan Aktif"),
      const _SimplePage(title: "Riwayat"),
      const _SimplePage(title: "Pengaturan"),
    ];
    return Scaffold(
      body: SafeArea(child: IndexedStack(index: _index, children: pages)),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (value) => setState(() => _index = value),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: "Beranda"),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: "Pesanan"),
          NavigationDestination(icon: Icon(Icons.history), label: "Riwayat"),
          NavigationDestination(icon: Icon(Icons.settings_outlined), label: "Pengaturan"),
        ],
      ),
    );
  }
}

class _SimplePage extends StatelessWidget {
  final String title;
  const _SimplePage({required this.title});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: const Center(child: Text("Menunggu sinkronisasi endpoint")),
  );
}
