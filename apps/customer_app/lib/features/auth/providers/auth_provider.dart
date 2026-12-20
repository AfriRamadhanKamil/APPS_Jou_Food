import 'package:flutter/foundation.dart';
import '../data/auth_repository.dart';

class AuthProvider extends ChangeNotifier {
  final AuthRepository repository;
  bool isLoading = false;
  String? errorMessage;

  AuthProvider(this.repository);

  Future<bool> login(String email, String password) async {
    if (isLoading) return false;
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await repository.login(email: email, password: password);
      return true;
    } catch (_) {
      errorMessage = "Email atau password salah";
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await repository.logout();
    notifyListeners();
  }
}
