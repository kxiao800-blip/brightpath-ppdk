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
import AvatarPhoto from "@/app/components/avatar-photo";
import { Icon } from "@/app/components/icons";
import PhotoPicker from "@/app/components/photo-picker";
import StaffLoading from "@/app/components/staff-loading";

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
    return <StaffLoading />;
  }

  if (notFound) {
    return (
      <section className="bp-panel flex flex-col items-center gap-4 p-10 text-center">
        <p className="text-lg font-semibold text-ink">Class not found.</p>
        <Link href="/teacher/classes" className="font-bold text-lake hover:underline">
          Back to classes
        </Link>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">
          {roster?.className ?? "Students"}
        </h1>
        <Link
          href="/teacher/classes"
          className="bp-btn bp-btn-quiet"
        >
          <Icon name="back" className="h-5 w-5" /> All classes
        </Link>
      </div>

      <div className="flex flex-col gap-3 bp-panel p-6">
        <h2 className="text-xl font-semibold">Add a child</h2>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          aria-label="Display name"
          placeholder="Display name"
          maxLength={40}
          className="bp-field"
        />
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar">
          {PRESET_AVATAR_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-label={id}
              aria-checked={newAvatar === id}
              onClick={() => setNewAvatar(id)}
              className={`min-h-14 min-w-14 rounded-2xl text-3xl transition ${
                newAvatar === id
                  ? "bg-lake-wash ring-4 ring-lake"
                  : "bg-mist hover:bg-line"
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
          label="Photo (optional)"
        />
        <button
          type="button"
          disabled={busy || newName.trim().length === 0}
          onClick={addStudent}
          className="bp-btn bp-btn-primary"
        >
          {busy ? "Saving…" : "Add child"}
        </button>
      </div>

      {error && (
        <p role="alert" className="bp-note bp-note-error">
          {error}
        </p>
      )}

      {roster === null ? (
        <p className="text-soft">Loading children…</p>
      ) : roster.students.length === 0 ? (
        <p className="text-soft">No children yet. Add the first one above.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {roster.students.map((student) => (
            <li
              key={student.id}
              className="bp-panel p-5"
            >
              {editId === student.id ? (
                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    aria-label="Display name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={40}
                    className="bp-field"
                  />
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar">
                    {PRESET_AVATAR_IDS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-label={id}
                        aria-checked={editAvatar === id}
                        onClick={() => setEditAvatar(id)}
                        className={`min-h-12 min-w-12 rounded-xl text-2xl transition ${
                          editAvatar === id
                            ? "bg-lake-wash ring-4 ring-lake"
                            : "bg-mist hover:bg-line"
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
                    label="Photo"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={busy || editName.trim().length === 0}
                      onClick={saveEdit}
                      className="bp-btn bp-btn-primary flex-1"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="bp-btn flex-1"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-sun-wash text-3xl">
                      <AvatarPhoto avatar={student.avatar} photoUrl={student.photoUrl} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold text-ink">
                        {student.displayName}
                      </p>
                      <p className="text-sm text-soft">
                        {student.bound ? "Has a tablet" : "No tablet yet"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(student)}
                      className="bp-btn"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStudent(student)}
                      className="bp-btn bp-btn-danger"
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
