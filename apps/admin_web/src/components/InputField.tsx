import type { InputHTMLAttributes } from "react";
interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function InputField({ label, error, id, ...props }: InputFieldProps) {
  const inputId = id ?? label.toLowerCase().replaceAll(" ", "-");
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">{label}</label>
      <input
        {...props}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
      />
      {error ? <p id={`${inputId}-error`} className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
