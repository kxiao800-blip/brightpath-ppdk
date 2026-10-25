"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import PhotoPicker from "@/app/components/photo-picker";

/**
 * Teacher account management (T2.4, PRD F11) — admin only page. Staff can
 * create teacher accounts, reset passwords and set each person's portrait
 * photo; a reset invalidates the old password immediately.
 */

interface TeacherAccount {
  id: string;
  name: string;
  email: string;
  photoUrl: string | null;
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
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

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
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          photoUrl: newPhoto,
        }),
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
      setNewPhoto(null);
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

  async function savePhoto(account: TeacherAccount, photoUrl: string | null) {
    if (!staff) return;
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
        body: JSON.stringify({ photoUrl }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save the photo");
        return;
      }
      setAccounts((previous) =>
        previous?.map((item) =>
          item.id === account.id ? { ...item, photoUrl } : item,
        ) ?? previous,
      );
      setNotice(photoUrl ? `Photo saved for ${account.name}.` : `Photo removed for ${account.name}.`);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function saveInfo(account: TeacherAccount) {
    if (!staff) return;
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
        body: JSON.stringify({ name: editName, email: editEmail }),
      });
      const data = (await res.json()) as TeacherAccount & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save the details");
        return;
      }
      setAccounts((previous) =>
        previous?.map((item) =>
          item.id === account.id
            ? { ...item, name: data.name, email: data.email }
            : item,
        ) ?? previous,
      );
      setEditId(null);
      setNotice(`Details updated for ${data.name}.`);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  function initialsFor(name: string): string {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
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
        <PhotoPicker
          token={staff.token}
          value={newPhoto}
          onChange={setNewPhoto}
          onBusyChange={setBusy}
          label="Teacher photo (optional)"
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
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-sm font-extrabold text-sky-800">
                    {account.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={account.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initialsFor(account.name) || "T"
                    )}
                  </span>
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
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (editId === account.id) {
                        setEditId(null);
                        return;
                      }
                      setEditId(account.id);
                      setEditName(account.name);
                      setEditEmail(account.email);
                      setPhotoId(null);
                      setResetId(null);
                    }}
                    className="min-h-12 rounded-xl bg-slate-200 px-4 text-sm font-bold text-slate-700 transition active:scale-95"
                  >
                    Edit details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoId(photoId === account.id ? null : account.id);
                      setResetId(null);
                      setEditId(null);
                    }}
                    className="min-h-12 rounded-xl bg-sky-100 px-4 text-sm font-bold text-sky-800 transition active:scale-95"
                  >
                    {account.photoUrl ? "Change photo" : "Add photo"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetId(resetId === account.id ? null : account.id);
                      setResetPasswordValue("");
                      setPhotoId(null);
                      setEditId(null);
                    }}
                    className="min-h-12 rounded-xl bg-slate-200 px-4 text-sm font-bold text-slate-700 transition active:scale-95"
                  >
                    Reset password
                  </button>
                </div>
              </div>
              {editId === account.id && (
                <div className="mt-4 flex flex-col gap-2 rounded-2xl bg-slate-50 p-4">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Full name"
                    maxLength={60}
                    className="rounded-xl border-2 border-slate-300 px-4 py-2 text-lg focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email (used to sign in)"
                    autoComplete="off"
                    className="rounded-xl border-2 border-slate-300 px-4 py-2 text-lg focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !editName.trim() || !editEmail.trim()}
                    onClick={() => saveInfo(account)}
                    className="min-h-12 rounded-xl bg-sky-700 px-5 font-bold text-white transition active:scale-95 disabled:opacity-40"
                  >
                    Save details
                  </button>
                </div>
              )}
              {photoId === account.id && (
                <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                  <PhotoPicker
                    token={staff.token}
                    value={account.photoUrl}
                    onChange={(url) => void savePhoto(account, url)}
                    onBusyChange={setBusy}
                    label={`${account.name}'s photo`}
                  />
                </div>
              )}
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
