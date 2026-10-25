"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { PRESET_AVATAR_IDS, avatarEmoji } from "@/lib/avatar";
import PhotoPicker from "@/app/components/photo-picker";

/**
 * Class roster management (T2.3, PRD F9): student profiles are display name
 * + preset avatar only (data minimization). Teachers create/edit profiles and
 * soft-delete students — deletion unbinds the device but keeps history.
 */

interface StudentProfile {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  bound: boolean;
}

interface RosterData {
  className: string;
  students: StudentProfile[];
}

export default function ClassStudentsPage() {
  const router = useRouter();
  const params = useParams<{ classId: string }>();
  const classId = params?.classId;
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [newName, setNewName] = useState("");
  const [newAvatar, setNewAvatar] = useState<string>(PRESET_AVATAR_IDS[0]);
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editPhoto, setEditPhoto] = useState<string | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, [router]);

  const load = useCallback(
    async (token: string) => {
      const res = await fetch(`/api/teacher/students?classId=${classId}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearStaffSession();
        router.replace("/teacher/login");
        return;
      }
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) {
        setError("Could not load students. Please retry.");
        return;
      }
      setRoster((await res.json()) as RosterData);
    },
    [classId, router],
  );

  useEffect(() => {
    if (staff && classId) void load(staff.token);
  }, [staff, classId, load]);

  async function addStudent() {
    if (!staff) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/students", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({
          classId,
          displayName: newName,
          avatar: newAvatar,
          photoUrl: newPhoto,
        }),
      });
      const data = (await res.json()) as StudentProfile & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not add the student");
        return;
      }
      setNewName("");
      setNewPhoto(null);
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(student: StudentProfile) {
    setEditId(student.id);
    setEditName(student.displayName);
    setEditAvatar(student.avatar);
    setEditPhoto(student.photoUrl);
  }

  async function saveEdit() {
    if (!staff || !editId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/teacher/students/${editId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({
          displayName: editName,
          avatar: editAvatar,
          photoUrl: editPhoto,
        }),
      });
      const data = (await res.json()) as StudentProfile & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not update the student");
        return;
      }
      setEditId(null);
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function removeStudent(student: StudentProfile) {
    if (!staff) return;
    const confirmed = window.confirm(
      `Remove ${student.displayName} from this class? Their device will be unbound. Learning history is kept.`,
    );
    if (!confirmed) return;
    setError(null);
    try {
      const res = await fetch(`/api/teacher/students/${student.id}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${staff.token}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not remove the student");
        return;
      }
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    }
  }

  if (!staff) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="mx-auto flex max-w-2xl flex-col items-center gap-4 rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Class not found.</p>
        <Link href="/teacher/classes" className="font-bold text-sky-700 hover:underline">
          Back to classes
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-800">
          {roster?.className ?? "Students"}
        </h1>
        <Link
          href="/teacher/classes"
          className="text-sm font-semibold text-sky-700 hover:underline"
        >
          ← All classes
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-3xl bg-white p-6 shadow">
        <h2 className="text-lg font-bold text-slate-700">Add a student</h2>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Display name"
          maxLength={40}
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar">
          {PRESET_AVATAR_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={newAvatar === id}
              onClick={() => setNewAvatar(id)}
              className={`min-h-14 min-w-14 rounded-2xl text-3xl transition ${
                newAvatar === id
                  ? "bg-sky-100 ring-4 ring-sky-500"
                  : "bg-slate-100 hover:bg-slate-200"
              }`}
            >
              <span aria-hidden>{avatarEmoji(id)}</span>
            </button>
          ))}
        </div>
        <PhotoPicker
          token={staff.token}
          value={newPhoto}
          onChange={setNewPhoto}
          onBusyChange={setBusy}
          label="Student photo (optional)"
        />
        <button
          type="button"
          disabled={busy || newName.trim().length === 0}
          onClick={addStudent}
          className="min-h-14 rounded-xl bg-sky-700 text-lg font-bold text-white transition active:scale-95 disabled:opacity-40"
        >
          {busy ? "Saving…" : "Add student"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}

      {roster === null ? (
        <p className="text-slate-600">Loading students…</p>
      ) : roster.students.length === 0 ? (
        <p className="text-slate-600">No students yet. Add the first one above.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {roster.students.map((student) => (
            <li
              key={student.id}
              className="rounded-3xl bg-white p-5 shadow"
            >
              {editId === student.id ? (
                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={40}
                    className="rounded-xl border-2 border-slate-300 px-4 py-2 text-lg focus:border-sky-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar">
                    {PRESET_AVATAR_IDS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={editAvatar === id}
                        onClick={() => setEditAvatar(id)}
                        className={`min-h-12 min-w-12 rounded-xl text-2xl transition ${
                          editAvatar === id
                            ? "bg-sky-100 ring-4 ring-sky-500"
                            : "bg-slate-100 hover:bg-slate-200"
                        }`}
                      >
                        <span aria-hidden>{avatarEmoji(id)}</span>
                      </button>
                    ))}
                  </div>
                  <PhotoPicker
                    token={staff.token}
                    value={editPhoto}
                    onChange={setEditPhoto}
                    onBusyChange={setBusy}
                    label="Student photo"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={busy || editName.trim().length === 0}
                      onClick={saveEdit}
                      className="min-h-12 flex-1 rounded-xl bg-sky-700 font-bold text-white transition active:scale-95 disabled:opacity-40"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="min-h-12 flex-1 rounded-xl bg-slate-200 font-bold text-slate-700 transition active:scale-95"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-amber-50 text-3xl ring-2 ring-amber-200">
                      {student.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={student.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span aria-hidden>{avatarEmoji(student.avatar)}</span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold text-slate-800">
                        {student.displayName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {student.bound ? "Device bound" : "No device"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(student)}
                      className="min-h-12 rounded-xl bg-slate-200 px-4 text-sm font-bold text-slate-700 transition active:scale-95"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStudent(student)}
                      className="min-h-12 rounded-xl bg-rose-100 px-4 text-sm font-bold text-rose-700 transition active:scale-95"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
