import 'package:intl/intl.dart';
import 'dart:async';

class CurrencyFormatter {
  static String format(Object value) {
    final number = NumberFormat.decimalPattern('id');
    return 'Rp${number.format(num.tryParse(value.toString()) ?? 0)}';
  }
}

class Debouncer {
  final Duration delay;
  Timer? _timer;

  Debouncer({this.delay = const Duration(milliseconds: 350)});

  void call(void Function() action) {
    _timer?.cancel();
    _timer = Timer(delay, action);
  }

  void dispose() {
    _timer?.cancel();
  }
}

class Validators {
  static String? email(String? value) {
    if (value == null || value.trim().isEmpty) return 'Email wajib diisi';
    final regex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
    return regex.hasMatch(value.trim()) ? null : 'Format email tidak valid';
  }

  static String? phone(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final normalized = value.replaceAll(RegExp(r'\D'), '');
    return RegExp(r'^(\+?62|08)[0-9]{8,13}$').hasMatch(normalized)
        ? null
        : 'Nomor HP tidak valid';
  }

  static String? password(String? value) {
    if (value == null || value.length < 8) return 'Minimal 8 karakter';
    if (!RegExp(r'[A-Z]').hasMatch(value)) return 'Wajib ada huruf besar';
    if (!RegExp(r'[a-z]').hasMatch(value)) return 'Wajib ada huruf kecil';
    if (!RegExp(r'[0-9]|[^A-Za-z0-9]').hasMatch(value)) return 'Wajib ada angka atau simbol';
    return null;
  }
}
