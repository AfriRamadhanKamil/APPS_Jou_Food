class UserModel {
  final String id;
  final String nama;
  final String email;
  final String noWa;
  final bool isVerified;
  final String statusAkun;

  const UserModel({
    required this.id,
    required this.nama,
    required this.email,
    required this.noWa,
    required this.isVerified,
    required this.statusAkun,
  });

  factory UserModel.fromJson(Map<String, Object?> json) => UserModel(
    id: json["id"]?.toString() ?? "",
    nama: json["nama"]?.toString() ?? "",
    email: json["email"]?.toString() ?? "",
    noWa: json["noWa"]?.toString() ?? json["no_wa"]?.toString() ?? "",
    isVerified: json["isVerified"] == true || json["is_verified"] == true,
    statusAkun: json["statusAkun"]?.toString() ?? json["status_akun"]?.toString() ?? "AKTIF",
  );
}

class MenuModel {
  final String id;
  final String merchantId;
  final String name;
  final int price;
  final String? imageUrl;
  final bool isAvailable;
  final bool isSoldOut;
  final bool isShopOpen;

  const MenuModel({
    required this.id,
    required this.merchantId,
    required this.name,
    required this.price,
    required this.imageUrl,
    required this.isAvailable,
    required this.isSoldOut,
    required this.isShopOpen,
  });

  factory MenuModel.fromJson(Map<String, Object?> json) {
    int readInt(Object? value) => int.tryParse(value?.toString() ?? "") ?? 0;
    return MenuModel(
      id: json["id"]?.toString() ?? "",
      merchantId: json["merchantId"]?.toString() ??
          json["merchant_id"]?.toString() ?? "",
      name: json["nama"]?.toString() ?? json["name"]?.toString() ?? "",
      price: readInt(json["harga"] ?? json["price"]),
      imageUrl: json["fotoUrl"]?.toString() ?? json["foto_url"]?.toString(),
      isAvailable: json["is_active"] != false,
      isSoldOut: json["is_habis"] == true,
      isShopOpen: json["is_toko_buka"] != false,
    );
  }
}

class OrderModel {
  final String id;
  final String invoiceCode;
  final String status;
  final int totalBayar;
  final String? refundStatus;

  const OrderModel({
    required this.id,
    required this.invoiceCode,
    required this.status,
    required this.totalBayar,
    required this.refundStatus,
  });

  factory OrderModel.fromJson(Map<String, Object?> json) => OrderModel(
    id: json["id"]?.toString() ?? "",
    invoiceCode: json["fakturCode"]?.toString() ?? json["faktur_code"]?.toString() ?? "",
    status: json["status"]?.toString() ?? "",
    totalBayar: int.tryParse((json["totalBayar"] ?? json["total_bayar"])?.toString() ?? "") ?? 0,
    refundStatus: json["refundStatus"]?.toString() ?? json["refund_status"]?.toString(),
  );
}
