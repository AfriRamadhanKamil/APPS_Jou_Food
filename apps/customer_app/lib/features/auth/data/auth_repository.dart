import 'package:dio/dio.dart';
import 'package:joufood_core/joufood_core.dart';

class AuthRepository {
  final DioClient client;
  AuthRepository({DioClient? client})
      : client = client ?? DioClient(tokenStorage: MobileTokenStorage());

  Future<Map<String, Object?>> login({
    required String email,
    required String password,
  }) async {
    final response = await client.dio.post<Map<String, Object?>>(
      "/auth/login",
      data: <String, Object?>{
        "actor_type": "USER",
        "email": email,
        "password": password,
      },
      options: Options(headers: const {"X-Client-Type": "mobile"}),
    );
    final data = response.data?["data"];
    if (data is! Map<String, Object?>) throw Exception("Respons login tidak valid");
    final accessToken = data["access_token"]?.toString();
    final refreshToken = data["refresh_token"]?.toString();
    if (accessToken == null || refreshToken == null) throw Exception("Token login tidak diterima");
    await client.tokenStorage.writeAccessToken(accessToken);
    await client.tokenStorage.writeRefreshToken(refreshToken);
    return data;
  }

  Future<void> logout() async {
    try {
      await client.dio.post<Map<String, Object?>>("/auth/logout");
    } finally {
      await client.tokenStorage.clear();
    }
  }
}
