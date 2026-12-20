import 'package:flutter/material.dart';
import 'package:joufood_core/joufood_core.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool loading = true;
  List<MenuModel> menus = [];
  final search = TextEditingController();
  final debouncer = Debouncer(delay: const Duration(milliseconds: 350));

  @override
  void initState() {
    super.initState();
    Future<void>.delayed(Duration.zero, () {
      if (mounted) setState(() => loading = false);
    });
  }

  @override
  void dispose() {
    search.dispose();
    debouncer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text("Beranda")),
    body: StateView(
      isLoading: loading,
      isEmpty: !loading && menus.isEmpty,
      errorMessage: null,
      onRetry: () {},
      emptyTitle: "Menu belum tersedia",
      emptyMessage: "Data menu akan dimuat dari katalog toko terdekat.",
      emptyActionLabel: "Coba Lagi",
      onEmptyAction: () => setState(() => loading = true),
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          AppTextField(label: "Cari menu atau toko", controller: search, onChanged: (_) => debouncer.call(() => setState(() {}))),
        ],
      ),
    ),
  );
}
