import 'package:flutter_test/flutter_test.dart';
import 'package:merchant_app/main.dart';

void main() {
  testWidgets('Merchant app loads auth screen', (tester) async {
    await tester.pumpWidget(const MerchantApp());
    expect(find.text('JouFood Merchant'), findsOneWidget);
  });
}
