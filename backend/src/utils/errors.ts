export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public errors?: Array<{ field: string; message: string }>
  ) {
    super(message);
  }
}

export const badRequest = (message: string, errors?: Array<{ field: string; message: string }>) =>
  new AppError(400, message, errors);
export const unauthorized = (message = "Tidak dapat mengautentikasi") =>
  new AppError(401, message);
export const forbidden = (message = "Tidak memiliki izin") =>
  new AppError(403, message);
export const notFound = (message = "Data tidak ditemukan") =>
  new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);
export const tooManyRequests = (message = "Terlalu banyak percobaan") =>
  new AppError(429, message);
export const validationError = (errors: Array<{ field: string; message: string }>) =>
  new AppError(422, "Validasi gagal", errors);
