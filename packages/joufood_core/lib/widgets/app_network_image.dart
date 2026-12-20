import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

class AppNetworkImage extends StatelessWidget {
  final String url;
  final double? width;
  final double? height;
  final BoxFit fit;
  final Map<String, String>? headers;
  final int memCacheWidth;

  const AppNetworkImage({
    super.key,
    required this.url,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.headers,
    this.memCacheWidth = 600,
  });

  @override
  Widget build(BuildContext context) {
    return CachedNetworkImage(
      imageUrl: url,
      httpHeaders: headers,
      width: width,
      height: height,
      fit: fit,
      memCacheWidth: memCacheWidth,
      placeholder: (_, _) => Container(color: Theme.of(context).colorScheme.surfaceContainerHighest),
      errorWidget: (_, _, _) => const Icon(Icons.broken_image),
    );
  }
}
