"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";

/**
 * Teacher account management (T2.4, PRD F11) — admin only page. Staff can
 * create teacher accounts and reset passwords; a reset invalidates the old
 * password immediately.
 */

interface TeacherAccount {
  id: string;
  name: string;
  email: string;
  role: "teacher" | "admin";
}

export default function TeachersPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [accounts, setAccounts] = useState<TeacherAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    if (session.user.role !== "admin") {
      router.replace("/teacher"); // admin-only page (server also returns 403)
      return;
    }
    setStaff(session);
  }, [router]);

  const load = useCallback(
    async (token: string) => {
      const res = await fetch("/api/teacher/teachers", {
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearStaffSession();
        router.replace("/teacher/login");
        return;
      }
      if (!res.ok) {
        setError("Could not load accounts. Please retry.");
        return;
      }
      setAccounts((await res.json()) as TeacherAccount[]);
    },
    [router],
  );

  useEffect(() => {
    if (staff) void load(staff.token);
  }, [staff, load]);

  async function createTeacher() {
    if (!staff) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/teachers", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({ name: newName, email: newEmail, password: newPassword }),
      });
      const data = (await res.json()) as TeacherAccount & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create the account");
        return;
      }
      setNotice(`Account created for ${data.name}. They can sign in now.`);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(account: TeacherAccount) {
    if (!staff || !resetPasswordValue) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/teacher/teachers/${account.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not reset the password");
        return;
      }
      setNotice(`Password reset for ${account.name}. The old password no longer works.`);
      setResetId(null);
      setResetPasswordValue("");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  if (!staff) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-800">Teacher accounts</h1>

      <div className="flex flex-col gap-3 rounded-3xl bg-white p-6 shadow">
        <h2 className="text-lg font-bold text-slate-700">Add a teacher</h2>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Full name"
          maxLength={60}
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="Email"
          autoComplete="off"
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Temporary password (min 8 characters)"
          autoComplete="new-password"
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <button
          type="button"
          disabled={busy || !newName.trim() || !newEmail.trim() || newPassword.length < 8}
          onClick={createTeacher}
          className="min-h-14 rounded-xl bg-sky-700 text-lg font-bold text-white transition active:scale-95 disabled:opacity-40"
        >
          {busy ? "Saving…" : "Create account"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-100 px-4 py-3 text-emerald-700">
          {notice}
        </p>
      )}

      {accounts === null ? (
        <p className="text-slate-600">Loading accounts…</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {accounts.map((account) => (
            <li
              key={account.id}
              className="rounded-3xl bg-white p-5 shadow"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-slate-800">
                    {account.name}
                    {account.role === "admin" && (
                      <span className="ml-2 rounded-lg bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-700">
                        admin
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm text-slate-500">{account.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetId(resetId === account.id ? null : account.id);
                    setResetPasswordValue("");
                  }}
                  className="min-h-12 shrink-0 rounded-xl bg-slate-200 px-4 text-sm font-bold text-slate-700 transition active:scale-95"
                >
                  Reset password
                </button>
              </div>
              {resetId === account.id && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={resetPasswordValue}
                    onChange={(e) => setResetPasswordValue(e.target.value)}
                    placeholder="New password (min 8 characters)"
                    autoComplete="new-password"
                    className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-2 text-lg focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || resetPasswordValue.length < 8}
                    onClick={() => resetPassword(account)}
                    className="min-h-12 rounded-xl bg-sky-700 px-5 font-bold text-white transition active:scale-95 disabled:opacity-40"
                  >
                    Save new password
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
