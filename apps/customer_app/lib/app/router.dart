import 'package:go_router/go_router.dart';
import '../features/auth/screens/login_screen.dart';
import 'app_shell.dart';

final customerRouter = GoRouter(
  initialLocation: "/",
  routes: [
    GoRoute(path: "/", builder: (_, _) => const LoginScreen()),
    GoRoute(path: "/home", builder: (_, _) => const CustomerAppShell()),
  ],
);
