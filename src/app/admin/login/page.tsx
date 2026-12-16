import type { Metadata } from "next";

import { AdminLoginForm } from "./admin-login-form";

export const metadata: Metadata = { title: "Admin" };

export default function AdminLoginPage() {
  return (
    <main className="bg-sidebar flex min-h-dvh items-center justify-center px-4">
      <div className="bg-background w-full max-w-[360px] rounded-md border p-8 shadow-(--panel-shadow)">
        <h1 className="kit-h1 mb-6">Admin</h1>
        <AdminLoginForm />
      </div>
    </main>
  );
}
