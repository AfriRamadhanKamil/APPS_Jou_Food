import 'package:flutter_test/flutter_test.dart';
import 'package:customer_app/main.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/app/providers.dart';

void main() {
  testWidgets('Customer app loads login screen', (tester) async {
    await tester.pumpWidget(
      MultiProvider(
        providers: customerProviders,
        child: const CustomerApp(),
      ),
    );
    expect(find.text('JouFood'), findsOneWidget);
  });
}
