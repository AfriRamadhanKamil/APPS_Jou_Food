import 'package:provider/provider.dart';
import 'package:provider/single_child_widget.dart';
import '../features/auth/data/auth_repository.dart';
import '../features/auth/providers/auth_provider.dart';

final List<SingleChildWidget> customerProviders = [
  Provider<AuthRepository>(create: (_) => AuthRepository()),
  ChangeNotifierProxyProvider<AuthRepository, AuthProvider>(
    create: (context) => AuthProvider(context.read<AuthRepository>()),
    update: (_, repository, previous) => previous ?? AuthProvider(repository),
  ),
];
