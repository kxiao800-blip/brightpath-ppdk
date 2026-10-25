"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import { getOrCreateDeviceToken } from "@/lib/offline/device-token";
import MorphButton from "../components/morph-button";
import { USMBrand, USMFooter } from "../components/usm-brand";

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
  photoUrl: string | null;
  bound: boolean;
}

type Step = "classCode" | "pickStudent" | "teacherConfirm" | "success";

const STEP_LABELS: Array<{ key: Step; label: string }> = [
  { key: "classCode", label: "Class" },
  { key: "pickStudent", label: "Child" },
  { key: "teacherConfirm", label: "Teacher" },
];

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

  const activeIndex = STEP_LABELS.findIndex((item) => item.key === step);

  return (
    <main className="bp-sky-page flex min-h-screen flex-col items-center px-5 py-8">
      <div className="flex w-full max-w-2xl flex-col items-center gap-6">
        <USMBrand compact />

        {step !== "success" && (
          <ol className="flex items-center gap-2" aria-label="Setup steps">
            {STEP_LABELS.map((item, index) => (
              <li key={item.key} className="flex items-center gap-2">
                <span
                  className={`flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm font-extrabold ${
                    index <= activeIndex
                      ? "bg-sky-600 text-white shadow"
                      : "bg-white/80 text-slate-400"
                  }`}
                >
                  {index < activeIndex ? "✓" : index + 1}
                </span>
                <span className="text-sm font-bold text-slate-600">{item.label}</span>
                {index < STEP_LABELS.length - 1 && (
                  <span aria-hidden className="mx-1 h-0.5 w-6 rounded bg-slate-300/70" />
                )}
              </li>
            ))}
          </ol>
        )}

        {step === "classCode" && (
          <section className="bp-card bp-rise flex w-full max-w-md flex-col items-center gap-5 p-7">
            <span className="text-6xl" aria-hidden>
              🏫
            </span>
            <h1 className="text-2xl font-extrabold text-slate-800">Set up this tablet</h1>
            <p className="text-center text-base font-medium text-slate-600">
              Enter the class code from your teacher.
            </p>
            <input
              value={classCode}
              onChange={(e) => setClassCode(e.target.value.toUpperCase())}
              placeholder="SUN2026"
              autoCapitalize="characters"
              aria-label="Class code"
              className="w-full rounded-2xl border-4 border-sky-200 bg-sky-50/60 px-6 py-5 text-center text-4xl font-extrabold tracking-[0.18em] text-slate-800 transition focus:border-sky-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || classCode.trim().length === 0}
              onClick={submitClassCode}
              className="min-h-16 w-full rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xl font-extrabold text-white shadow-lg shadow-indigo-900/20 transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
            >
              {busy ? "Checking…" : "Next"}
            </button>
          </section>
        )}

        {step === "pickStudent" && (
          <section className="flex w-full flex-col items-center gap-6">
            <h1 className="text-2xl font-extrabold text-slate-800">Who is using this tablet?</h1>
            <div className="bp-stagger grid w-full grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
              {students.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  disabled={student.bound}
                  onClick={() => {
                    setSelected(student);
                    setStep("teacherConfirm");
                  }}
                  aria-label={`Select ${student.displayName}${student.bound ? " (already bound)" : ""}`}
                  className="bp-card bp-card-hover relative flex min-h-40 flex-col items-center justify-center gap-2 px-4 py-6 text-6xl transition active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                >
                  {student.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={student.photoUrl}
                      alt=""
                      className="h-24 w-24 rounded-[1.75rem] object-cover ring-4 ring-amber-200"
                    />
                  ) : (
                    <span aria-hidden>{avatarEmoji(student.avatar)}</span>
                  )}
                  <span className="text-xl font-extrabold text-slate-800">
                    {student.displayName}
                  </span>
                  {student.bound && (
                    <span className="absolute right-2 top-2 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-white">
                      Bound
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep("classCode")}
              className="min-h-16 rounded-full bg-white/90 px-8 text-lg font-bold text-slate-700 shadow transition hover:bg-white active:scale-95"
            >
              ← Back
            </button>
          </section>
        )}

        {step === "teacherConfirm" && selected && (
          <section className="bp-card bp-rise flex w-full max-w-md flex-col items-center gap-4 p-7">
            <div className="flex items-center gap-3 rounded-full bg-amber-50 px-6 py-3 ring-2 ring-amber-200">
              {selected.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selected.photoUrl}
                  alt=""
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white"
                />
              ) : (
                <span className="text-5xl" aria-hidden>
                  {avatarEmoji(selected.avatar)}
                </span>
              )}
              <span className="text-2xl font-extrabold text-slate-800">{selected.displayName}</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-800">Teacher confirmation</h2>
            <p className="text-center text-sm font-medium text-slate-500">
              The teacher must be present. These details are used once and are never saved
              on this tablet.
            </p>
            <label className="w-full">
              <span className="bp-label">Teacher email</span>
              <input
                type="email"
                value={teacherEmail}
                onChange={(e) => setTeacherEmail(e.target.value)}
                placeholder="teacher@school.test"
                autoComplete="off"
                className="bp-input mt-1"
              />
            </label>
            <label className="w-full">
              <span className="bp-label">Password</span>
              <input
                type="password"
                value={teacherPassword}
                onChange={(e) => setTeacherPassword(e.target.value)}
                placeholder="Password"
                autoComplete="off"
                className="bp-input mt-1"
              />
            </label>
            <button
              type="button"
              disabled={busy || !teacherEmail || !teacherPassword}
              onClick={submitConfirm}
              className="min-h-16 w-full rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-xl font-extrabold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
            >
              {busy ? "Confirming…" : "Confirm"}
            </button>
            <button
              type="button"
              onClick={() => setStep("pickStudent")}
              className="min-h-12 rounded-full px-6 text-base font-bold text-slate-500 transition hover:text-slate-700"
            >
              ← Back
            </button>
          </section>
        )}

        {step === "success" && selected && (
          <section className="bp-card bp-rise flex w-full max-w-md flex-col items-center gap-6 p-8 text-center">
            <span className="animate-pop text-8xl" aria-hidden>
              {avatarEmoji(selected.avatar)}
            </span>
            <h1 className="text-3xl font-extrabold text-slate-800">Ready! 🎉</h1>
            <p className="text-base font-medium text-slate-600">
              This tablet now belongs to {selected.displayName}.
            </p>
            <MorphButton variant="primary" onClick={() => router.replace("/")}>
              Start learning
            </MorphButton>
          </section>
        )}

        {error && (
          <p
            role="alert"
            className="bp-banner w-full max-w-md rounded-2xl bg-rose-100 px-6 py-4 text-center font-bold text-rose-700"
          >
            {error}
          </p>
        )}

        <USMFooter className="pb-2 pt-2" />
      </div>
    </main>
  );
}
