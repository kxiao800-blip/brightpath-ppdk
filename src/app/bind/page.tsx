"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import { getOrCreateDeviceToken } from "@/lib/offline/device-token";

/**
 * Binding flow (PRD F1, T3.4): class code -> avatar wall -> teacher
 * confirmation -> done. The teacher credential inputs appear ONLY here
 * (one-shot verification, nothing is stored on the device). Completing the
 * flow goes to the login page, not the home page.
 */

interface StudentInfo {
  id: string;
  displayName: string;
  avatar: string;
  bound: boolean;
}

type Step = "classCode" | "pickStudent" | "teacherConfirm" | "success";

export default function BindPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("classCode");
  const [classCode, setClassCode] = useState("");
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [selected, setSelected] = useState<StudentInfo | null>(null);
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitClassCode() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/binding/class-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ classCode }),
      });
      const data = (await res.json()) as { students?: StudentInfo[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Class code not found");
        return;
      }
      setStudents(data.students ?? []);
      setStep("pickStudent");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function submitConfirm() {
    if (!selected) return;
    setError(null);
    setBusy(true);
    try {
      const deviceToken = await getOrCreateDeviceToken();
      if (!deviceToken) {
        setError("This browser cannot store a device identity. Please try another browser.");
        return;
      }
      const res = await fetch("/api/binding/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          classCode,
          studentId: selected.id,
          deviceToken,
          teacherEmail,
          teacherPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Binding failed");
        return;
      }
      setStep("success");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sky-100 p-8">
      {step === "classCode" && (
        <div className="flex w-full max-w-md flex-col items-center gap-6">
          <h1 className="text-2xl font-bold text-slate-800">Set up this device</h1>
          <p className="text-center text-slate-600">Enter the class code from your teacher.</p>
          <input
            value={classCode}
            onChange={(e) => setClassCode(e.target.value.toUpperCase())}
            placeholder="SUN2026"
            autoCapitalize="characters"
            className="w-full rounded-2xl border-4 border-sky-300 bg-white px-6 py-5 text-center text-4xl font-bold tracking-widest text-slate-800 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || classCode.trim().length === 0}
            onClick={submitClassCode}
            className="min-h-24 w-full rounded-2xl bg-sky-600 text-2xl font-bold text-white shadow-lg transition active:scale-95 disabled:opacity-40"
          >
            {busy ? "Checking…" : "Next"}
          </button>
        </div>
      )}

      {step === "pickStudent" && (
        <div className="flex w-full max-w-2xl flex-col items-center gap-8">
          <h1 className="text-2xl font-bold text-slate-800">Who is using this tablet?</h1>
          <div className="grid w-full grid-cols-2 gap-6 md:grid-cols-4">
            {students.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={s.bound}
                onClick={() => {
                  setSelected(s);
                  setStep("teacherConfirm");
                }}
                aria-label={`Select ${s.displayName}${s.bound ? " (already bound)" : ""}`}
                className="relative flex min-h-36 flex-col items-center justify-center gap-2 rounded-3xl bg-white px-4 py-6 text-6xl shadow transition active:scale-95 disabled:opacity-40"
              >
                <span aria-hidden>{avatarEmoji(s.avatar)}</span>
                <span className="text-2xl font-bold text-slate-800">{s.displayName}</span>
                {s.bound && (
                  <span className="absolute right-2 top-2 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-white">
                    Bound
                  </span>
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStep("classCode")}
            className="min-h-16 rounded-2xl bg-white px-8 text-xl font-semibold text-slate-700 shadow transition active:scale-95"
          >
            Back
          </button>
        </div>
      )}

      {step === "teacherConfirm" && selected && (
        <div className="flex w-full max-w-md flex-col items-center gap-6">
          <div className="flex items-center gap-4 rounded-3xl bg-white px-8 py-4 shadow">
            <span className="text-6xl" aria-hidden>
              {avatarEmoji(selected.avatar)}
            </span>
            <span className="text-3xl font-bold text-slate-800">{selected.displayName}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-800">Teacher confirmation</h2>
          <p className="text-center text-sm text-slate-600">
            The teacher must be present. These credentials are used only once
            and are never saved on this device.
          </p>
          <input
            type="email"
            value={teacherEmail}
            onChange={(e) => setTeacherEmail(e.target.value)}
            placeholder="teacher@school.test"
            autoComplete="off"
            className="w-full rounded-2xl border-4 border-sky-300 bg-white px-6 py-4 text-xl text-slate-800 focus:border-sky-500 focus:outline-none"
          />
          <input
            type="password"
            value={teacherPassword}
            onChange={(e) => setTeacherPassword(e.target.value)}
            placeholder="Password"
            autoComplete="off"
            className="w-full rounded-2xl border-4 border-sky-300 bg-white px-6 py-4 text-xl text-slate-800 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !teacherEmail || !teacherPassword}
            onClick={submitConfirm}
            className="min-h-24 w-full rounded-2xl bg-emerald-600 text-2xl font-bold text-white shadow-lg transition active:scale-95 disabled:opacity-40"
          >
            {busy ? "Confirming…" : "Confirm"}
          </button>
          <button
            type="button"
            onClick={() => setStep("pickStudent")}
            className="min-h-16 rounded-2xl bg-white px-8 text-xl font-semibold text-slate-700 shadow transition active:scale-95"
          >
            Back
          </button>
        </div>
      )}

      {step === "success" && selected && (
        <div className="flex flex-col items-center gap-8">
          <span className="text-8xl" aria-hidden>
            {avatarEmoji(selected.avatar)}
          </span>
          <h1 className="text-3xl font-bold text-slate-800">Ready! 🎉</h1>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="min-h-24 rounded-2xl bg-sky-600 px-12 text-2xl font-bold text-white shadow-lg transition active:scale-95"
          >
            Start learning
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-6 max-w-md rounded-2xl bg-rose-100 px-6 py-4 text-center font-semibold text-rose-700"
        >
          {error}
        </p>
      )}
    </main>
  );
}
