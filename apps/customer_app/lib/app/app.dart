import 'package:flutter/material.dart';
import 'package:joufood_core/joufood_core.dart';
import 'router.dart';

class CustomerApp extends StatelessWidget {
  const CustomerApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: "JouFood Customer",
    theme: AppTheme.light,
    routerConfig: customerRouter,
  );
}
