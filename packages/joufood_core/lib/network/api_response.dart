class PaginationMeta {
  final int page;
  final int limit;
  final int total;
  final int totalPages;

  const PaginationMeta({
    required this.page,
    required this.limit,
    required this.total,
    required this.totalPages,
  });

  factory PaginationMeta.fromJson(Map<String, Object?> json) {
    int readInt(Object? value) => int.tryParse(value?.toString() ?? "") ?? 0;
    return PaginationMeta(
      page: readInt(json["page"]),
      limit: readInt(json["limit"]),
      total: readInt(json["total"]),
      totalPages: readInt(json["total_pages"]),
    );
  }
}

class ApiResponse<T> {
  final bool success;
  final String message;
  final T data;

  const ApiResponse({required this.success, required this.message, required this.data});
}
