import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'app/app.dart';
import 'app/providers.dart';
export 'app/app.dart';

void main() {
  runApp(MultiProvider(providers: customerProviders, child: const CustomerApp()));
}
