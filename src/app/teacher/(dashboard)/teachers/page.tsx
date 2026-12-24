"use client";

import type { TeacherAccount } from "@/lib/services/teachers";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { Icon } from "@/app/components/icons";
import PhotoPicker from "@/app/components/photo-picker";
import StaffLoading from "@/app/components/staff-loading";

/**
 * Teacher account management (T2.4, PRD F11) — admin only page. Staff can
 * create teacher accounts, reset passwords and set each person's portrait
 * photo; a reset invalidates the old password immediately.
 */

export default function TeachersPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [accounts, setAccounts] = useState<TeacherAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newStaffId, setNewStaffId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editStaffId, setEditStaffId] = useState("");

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
    async (token: string, signal?: AbortSignal) => {
      setLoadFailed(false);
      try {
        const res = await fetch("/api/teacher/teachers", {
          headers: { authorization: `Bearer ${token}` },
          signal,
        });
        if (res.status === 401) {
          clearStaffSession();
          router.replace("/teacher/login?next=/teacher/teachers");
          return;
        }
        if (!res.ok) {
          setLoadFailed(true);
          return;
        }
        setAccounts((await res.json()) as TeacherAccount[]);
      } catch {
        if (!signal?.aborted) setLoadFailed(true);
      }
    },
    [router],
  );

  useEffect(() => {
    if (!staff) return;
    const controller = new AbortController();
    void load(staff.token, controller.signal);
    return () => controller.abort();
  }, [staff, load]);

  async function createTeacher() {
    if (!staff || busy) return;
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
          staffId: newStaffId.trim() || null,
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
      setNewStaffId("");
      setNewPassword("");
      setNewPhoto(null);
      setAdding(false);
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function updateAccount(account: TeacherAccount, changes: Partial<Pick<TeacherAccount, "name" | "email" | "staffId" | "photoUrl">> | { newPassword: string }) {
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
        body: JSON.stringify(changes),
      });
      const data = (await res.json()) as Partial<TeacherAccount> & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not update the account");
        return;
      }
      setAccounts((previous) =>
        previous?.map((item) => item.id === account.id ? { ...item, ...data } : item) ?? previous,
      );
      return data;
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(account: TeacherAccount) {
    if (!resetPasswordValue || !await updateAccount(account, { newPassword: resetPasswordValue })) return;
    setNotice(`Password reset for ${account.name}. The old password no longer works.`);
    setResetId(null);
    setResetPasswordValue("");
  }

  async function savePhoto(account: TeacherAccount, photoUrl: string | null) {
    if (await updateAccount(account, { photoUrl })) {
      setNotice(photoUrl ? `Photo saved for ${account.name}.` : `Photo removed for ${account.name}.`);
    }
  }

  async function saveInfo(account: TeacherAccount) {
    const data = await updateAccount(account, {
      name: editName,
      email: editEmail,
      staffId: editStaffId.trim() || null,
    });
    if (data) {
      setEditId(null);
      setNotice(`Details updated for ${data.name}.`);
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
    return <StaffLoading />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Teacher accounts</h1>
        <button
          type="button"
          className={adding ? "bp-btn" : "bp-btn bp-btn-primary"}
          aria-expanded={adding}
          aria-controls="new-teacher"
          disabled={busy}
          onClick={() => {
            setAdding(!adding);
            setNewPassword("");
            setNotice(null);
            setError(null);
          }}
        >
          <Icon name={adding ? "close" : "plus"} className="h-5 w-5" />
          {adding ? "Cancel" : "Add a teacher"}
        </button>
      </div>

      {adding && (
        <form
          id="new-teacher"
          aria-label="Add a teacher"
          className="bp-panel bp-rise flex flex-col gap-5 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void createTeacher();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="bp-label">Full name</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={60}
                required
                className="bp-field"
              />
            </label>
            <label>
              <span className="bp-label">Email</span>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                autoComplete="off"
                required
                className="bp-field"
              />
            </label>
            <label>
              <span className="bp-label">Staff ID (optional)</span>
              <input
                type="text"
                value={newStaffId}
                onChange={(e) => setNewStaffId(e.target.value.toUpperCase())}
                maxLength={20}
                autoComplete="off"
                placeholder="For example, TCH003"
                className="bp-field"
              />
            </label>
            <label>
              <span className="bp-label">Temporary password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                required
                className="bp-field"
              />
            </label>
          </div>
          <PhotoPicker
            token={staff.token}
            value={newPhoto}
            onChange={setNewPhoto}
            onBusyChange={setBusy}
            label="Teacher photo (optional)"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim() || !newEmail.trim() || newPassword.length < 8}
            className="bp-btn bp-btn-primary sm:self-end"
          >
            {busy ? "Saving..." : "Create account"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="bp-note bp-note-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="bp-note bp-note-ok">
          {notice}
        </p>
      )}

      {loadFailed && (
        <div role="alert" className="bp-note bp-note-error flex flex-wrap items-center justify-between gap-3">
          Could not load accounts. Check your connection.
          <button type="button" className="bp-btn" onClick={() => void load(staff.token)}>
            Try again
          </button>
        </div>
      )}
      {accounts === null ? (
        !loadFailed && <p role="status" className="text-soft">Loading accounts...</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {accounts.map((account) => (
            <li
              key={account.id}
              className="bp-panel p-5"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lake-wash text-sm font-extrabold text-lake">
                    {account.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={account.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initialsFor(account.name) || "T"
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="[overflow-wrap:anywhere] text-lg font-bold text-ink">
                      {account.name}
                      {account.role === "admin" && (
                        <span className="ml-2 rounded-lg bg-lake-wash px-2 py-0.5 text-sm font-bold text-lake">
                          admin
                        </span>
                      )}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-soft">
                      <span className="[overflow-wrap:anywhere]">{account.email}</span>
                      {account.staffId && <span className="[overflow-wrap:anywhere]">ID {account.staffId}</span>}
                    </p>
                  </div>
                </div>
                <div className="bp-account-tools flex shrink-0 flex-wrap gap-2 xl:justify-end">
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
                      setEditStaffId(account.staffId ?? "");
                      setPhotoId(null);
                      setResetId(null);
                    }}
                    className="bp-btn"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoId(photoId === account.id ? null : account.id);
                      setResetId(null);
                      setEditId(null);
                    }}
                    className="bp-btn"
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
                    className="bp-btn"
                  >
                    Reset password
                  </button>
                </div>
              </div>
              {editId === account.id && (
                <div className="mt-4 flex flex-col gap-2 rounded-2xl bg-mist p-4">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Full name"
                    aria-label="Full name"
                    maxLength={60}
                    className="bp-field"
                  />
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email (used to sign in)"
                    aria-label="Email"
                    autoComplete="off"
                    className="bp-field"
                  />
                  <input
                    type="text"
                    value={editStaffId}
                    onChange={(e) => setEditStaffId(e.target.value.toUpperCase())}
                    placeholder="Staff ID, for example TCH003 (optional)"
                    aria-label="Staff ID"
                    maxLength={20}
                    autoComplete="off"
                    className="bp-field"
                  />
                  <button
                    type="button"
                    disabled={busy || !editName.trim() || !editEmail.trim()}
                    onClick={() => saveInfo(account)}
                    className="bp-btn bp-btn-primary"
                  >
                    Save details
                  </button>
                </div>
              )}
              {photoId === account.id && (
                <div className="mt-4 rounded-2xl bg-mist p-4">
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
                    aria-label="New password"
                    autoComplete="new-password"
                    className="bp-field flex-1"
                  />
                  <button
                    type="button"
                    disabled={busy || resetPasswordValue.length < 8}
                    onClick={() => resetPassword(account)}
                    className="bp-btn bp-btn-primary"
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
