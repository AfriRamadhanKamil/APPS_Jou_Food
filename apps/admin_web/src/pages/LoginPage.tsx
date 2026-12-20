import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { InputField } from "../components/InputField";
import { login } from "../services/authService";

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const nextEmailError = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? undefined : "Format email tidak valid";
    const nextPasswordError = password.length > 0 ? undefined : "Password wajib diisi";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextEmailError || nextPasswordError) return;
    setLoading(true);
    setError(undefined);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate("/");
    } catch {
      setError("Email atau password salah");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg" noValidate>
        <h1 className="text-2xl font-bold text-slate-900">JouFood Admin</h1>
        <p className="mt-1 text-sm text-slate-600">Masuk dengan akun administrator.</p>
        <div className="mt-6 space-y-4">
          <InputField label="Email" type="email" value={email} error={emailError} onChange={(event) => setEmail(event.target.value)} />
          <InputField label="Password" type="password" value={password} error={passwordError} onChange={(event) => setPassword(event.target.value)} />
        </div>
        {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error}</p> : null}
        <Button type="submit" isLoading={loading} className="mt-6 w-full">Masuk</Button>
      </form>
    </main>
  );
}
