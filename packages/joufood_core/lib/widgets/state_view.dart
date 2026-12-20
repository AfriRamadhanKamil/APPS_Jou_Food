import 'package:flutter/material.dart';
import '../config/app_spacing.dart';
import '../config/app_colors.dart';

class StateView extends StatelessWidget {
  final bool isLoading;
  final bool isEmpty;
  final String? errorMessage;
  final VoidCallback? onRetry;
  final Widget child;
  final String? emptyTitle;
  final String? emptyMessage;
  final String? emptyActionLabel;
  final VoidCallback? onEmptyAction;

  const StateView({
    super.key,
    required this.isLoading,
    required this.isEmpty,
    required this.errorMessage,
    required this.onRetry,
    required this.child,
    this.emptyTitle,
    this.emptyMessage,
    this.emptyActionLabel,
    this.onEmptyAction,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return ListView.separated(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.all(AppSpacing.md),
        itemCount: 5,
        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
        itemBuilder: (_, _) => const _SkeletonCard(),
      );
    }
    if (errorMessage != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(errorMessage!, textAlign: TextAlign.center),
            const SizedBox(height: AppSpacing.md),
            SizedBox(
              height: 44,
              child: ElevatedButton(onPressed: onRetry, child: const Text('Coba Lagi')),
            ),
          ],
        ),
      );
    }
    if (isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(emptyTitle ?? 'Belum ada data', textAlign: TextAlign.center),
            const SizedBox(height: AppSpacing.md),
            if (emptyMessage != null)
              Text(emptyMessage!, textAlign: TextAlign.center),
            if (onEmptyAction != null) ...[
              const SizedBox(height: AppSpacing.md),
              SizedBox(
                height: 44,
                child: ElevatedButton(
                  onPressed: onEmptyAction,
                  child: Text(emptyActionLabel ?? 'Coba Lagi'),
                ),
              ),
            ],
          ],
        ),
      );
    }

    return child;
  }
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 96,
      decoration: BoxDecoration(
        color: AppColors.muted.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
    );
  }
}
