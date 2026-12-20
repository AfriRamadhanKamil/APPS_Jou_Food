import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../storage/token_storage.dart';
import 'dio_web_config_stub.dart'
    if (dart.library.js_interop) 'dio_web_config_web.dart';
import 'base_url_stub.dart'
    if (dart.library.io) 'base_url_io.dart';

class DioClient {
  final Dio dio;
  final TokenStorage tokenStorage;
  final String clientType;
  VoidCallback? onSessionExpired;

  DioClient({
    String? baseUrl,
    TokenStorage? tokenStorage,
    String? clientType,
    this.onSessionExpired,
  })  : tokenStorage = tokenStorage ?? WebTokenStorage(),
        clientType = clientType ?? (kIsWeb ? 'web' : 'mobile'),
        dio = Dio(BaseOptions(
          baseUrl: baseUrl ??
              (const String.fromEnvironment('API_BASE_URL').isNotEmpty
                  ? const String.fromEnvironment('API_BASE_URL')
                  : defaultApiBaseUrl()),
          connectTimeout: const Duration(seconds: 15),
          receiveTimeout: const Duration(seconds: 15),
          headers: const {'Accept': 'application/json'},
        )) {
    if (kIsWeb) {
      configureWebAdapter(dio);
    }
    dio.interceptors.add(InterceptorsWrapper(
      onError: (error, handler) async {
        final extra = error.requestOptions.extra;
        final attempts = extra['retry_attempt'] is int
            ? extra['retry_attempt'] as int
            : 0;
        final retryable = error.requestOptions.method.toUpperCase() == 'GET' &&
            (error.type == DioExceptionType.connectionError ||
             error.type == DioExceptionType.receiveTimeout);
        if (!retryable || attempts >= 2) {
          handler.next(error);
          return;
        }
        final delay = attempts == 0
            ? const Duration(milliseconds: 500)
            : const Duration(milliseconds: 1500);
        await Future<void>.delayed(delay);
        error.requestOptions.extra['retry_attempt'] = attempts + 1;
        try {
          final response = await dio.fetch<Object?>(error.requestOptions);
          handler.resolve(response);
        } catch (_) {
          handler.next(error);
        }
      },
    ));
    dio.interceptors.add(QueuedInterceptorsWrapper(
      onRequest: (options, handler) async {
        options.headers['X-Client-Type'] = this.clientType;
        final accessToken = await this.tokenStorage.readAccessToken();
        if (accessToken != null && accessToken.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $accessToken';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final path = error.requestOptions.path;
        final isAuthEndpoint = path.contains('/auth/login') ||
            path.contains('/auth/register') ||
            path.contains('/auth/refresh');
        if (error.response?.statusCode != 401 || isAuthEndpoint) {
          handler.next(error);
          return;
        }
        try {
          final refreshResponse = await dio.post<Map<String, Object?>>(
            '/auth/refresh',
            data: this.clientType == 'mobile'
                ? {'refresh_token': await this.tokenStorage.readRefreshToken()}
                : null,
            options: Options(headers: {'X-Client-Type': this.clientType}),
          );
          final data = refreshResponse.data?['data'];
          if (data is Map<String, Object?>) {
            final accessToken = data['access_token']?.toString();
            if (accessToken != null) {
              await this.tokenStorage.writeAccessToken(accessToken);
              final refreshToken = data['refresh_token']?.toString();
              if (refreshToken != null) {
                await this.tokenStorage.writeRefreshToken(refreshToken);
              }
            }
          }
          final retry = await dio.fetch<Object?>(error.requestOptions
            ..headers['Authorization'] =
                'Bearer ${await this.tokenStorage.readAccessToken()}');
          handler.resolve(retry);
        } catch (_) {
          await this.tokenStorage.clear();
          onSessionExpired?.call();
          handler.next(error);
        }
      },
    ));
  }

  void setAccessToken(String? token) {
    dio.options.headers['Authorization'] =
        token == null ? null : 'Bearer $token';
  }
}
