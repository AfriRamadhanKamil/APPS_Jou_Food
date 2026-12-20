import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:joufood_core/joufood_core.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  String? emailError;

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> login() async {
    setState(() => emailError = Validators.email(email.text));
    if (emailError != null) {
      return;
    }
    final auth = context.read<AuthProvider>();
    final success = await auth.login(email.text.trim(), password.text);
    if (!mounted) return;
    if (success) {
      context.go("/home");
    } else {
      AppSnackbar.show(context, auth.errorMessage ?? "Login gagal", isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthProvider>(
      builder: (context, auth, _) => Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(AppSpacing.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: 64),
                Text("JouFood", style: AppTypography.title.copyWith(fontSize: 28)),
                const SizedBox(height: AppSpacing.lg),
                AppTextField(label: "Email", controller: email, keyboardType: TextInputType.emailAddress, errorText: emailError, onChanged: (_) => setState(() => emailError = null)),
                const SizedBox(height: AppSpacing.md),
                AppTextField(label: "Password", controller: password, obscureText: true),
                const SizedBox(height: AppSpacing.lg),
                AppButton(label: "Masuk", isLoading: auth.isLoading, onPressed: login),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
