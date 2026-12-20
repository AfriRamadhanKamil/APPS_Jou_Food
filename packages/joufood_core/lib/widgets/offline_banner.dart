import 'package:flutter/material.dart';

class OfflineBanner extends StatelessWidget {
  final bool visible;
  final String message;

  const OfflineBanner({
    super.key,
    required this.visible,
    this.message = "Menampilkan data tersimpan (offline)",
  });

  @override
  Widget build(BuildContext context) {
    if (!visible) return const SizedBox.shrink();
    return MaterialBanner(
      content: Text(message),
      actions: const [SizedBox.shrink()],
    );
  }
}
