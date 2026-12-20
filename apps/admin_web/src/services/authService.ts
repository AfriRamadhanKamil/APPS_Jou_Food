import { apiClient, setAccessToken } from "./apiClient";
import type { AdminUser, ApiEnvelope } from "../types/admin";

export async function login(email: string, password: string): Promise<AdminUser> {
  const response = await apiClient.post<ApiEnvelope<{ access_token: string; user: AdminUser }>>(
    "/auth/login",
    { actor_type: "ADMIN", email, password }
  );
  setAccessToken(response.data.data.access_token);
  return response.data.data.user;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
  setAccessToken(null);
}
