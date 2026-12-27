"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { getOrCreateDeviceToken } from "@/lib/offline/device-token";
import AvatarPhoto from "../components/avatar-photo";
import { Icon } from "../components/icons";
import MorphButton from "../components/morph-button";
import Scenery from "../components/scenery";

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

const PRIMARY =
  "bp-press min-h-18 rounded-full bg-lake text-xl font-semibold text-white [--edge:var(--color-lake-deep)]";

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
        setTeacherPassword("");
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
    <main className="bp-page relative flex flex-col items-center gap-8 overflow-hidden px-5 py-6 sm:px-8">
      <Scenery />

      <header className="relative flex w-full max-w-4xl items-center justify-between gap-4">
        <button
          type="button"
          hidden={step === "success"}
          aria-label="Back"
          onClick={() => {
            setError(null);
            if (step === "teacherConfirm") setStep("pickStudent");
            else if (step === "pickStudent") setStep("classCode");
            else router.replace("/");
          }}
          className="bp-press flex h-16 w-16 items-center justify-center rounded-full bg-white text-lake [&[hidden]]:hidden"
        >
          <Icon name="back" className="h-8 w-8" />
        </button>

        {step !== "success" && (
          <ol className="bp-steps flex items-center" aria-label="Setup steps">
            {STEP_LABELS.map((item, index) => (
              <li
                key={item.key}
                aria-current={index === activeIndex ? "step" : undefined}
                className="flex items-center"
              >
                {index > 0 && <span aria-hidden className="h-2 w-6 bg-sand sm:w-14" />}
                <span
                  className={`flex min-h-12 items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors ${
                    index === activeIndex
                      ? "bg-lake text-white"
                      : index < activeIndex
                        ? "bg-sun"
                        : "bg-white text-soft"
                  }`}
                >
                  {index < activeIndex ? <Icon name="check" className="h-5 w-5" /> : index + 1}
                  <span className={index === activeIndex ? "" : "hidden sm:inline"}>
                    {item.label}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <span className="hidden w-16 sm:block" />
      </header>

      <div key={step} className="relative flex w-full flex-1 flex-col items-center justify-center gap-6 pb-10">
        {error && (
          <p role="alert" className="bp-note bp-note-error w-full max-w-md text-center">
            {error}
          </p>
        )}

        {step === "classCode" && (
          <form
            className="bp-card bp-rise flex w-full max-w-md flex-col gap-6 p-8 text-center"
            onSubmit={(event) => {
              event.preventDefault();
              void submitClassCode();
            }}
          >
            <h1 className="text-3xl font-bold">Set up this tablet</h1>
            <label>
              <span className="mb-3 block text-lg text-soft">Class code from the teacher</span>
              <input
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                autoComplete="off"
                className="bp-field min-h-20 text-center text-2xl sm:text-4xl font-bold tracking-[0.12em]"
              />
            </label>
            <button
              type="submit"
              disabled={busy || classCode.trim().length === 0}
              className={PRIMARY}
            >
              {busy ? "Checking…" : "Next"}
            </button>
          </form>
        )}

        {step === "pickStudent" && (
          <section className="flex w-full max-w-4xl flex-col items-center gap-7">
            <h1 className="text-3xl font-bold sm:text-4xl">Who will use this tablet?</h1>
            {students.length === 0 && (
              <p className="bp-card p-8 text-xl">This class has no children yet.</p>
            )}
            <div className="flex w-full flex-wrap justify-center gap-5">
              {students.map((student, index) => (
                <button
                  key={student.id}
                  type="button"
                  disabled={student.bound}
                  onClick={() => {
                    setSelected(student);
                    setStep("teacherConfirm");
                  }}
                  aria-label={`Select ${student.displayName}${student.bound ? " (already has a tablet)" : ""}`}
                  style={{ "--i": index } as CSSProperties}
                  className="bp-card bp-press bp-rise flex min-h-48 w-40 flex-col sm:w-48 items-center justify-center gap-3 p-5"
                >
                  <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-sun-wash text-6xl">
                    <AvatarPhoto avatar={student.avatar} photoUrl={student.photoUrl} />
                  </span>
                  <span className="text-xl font-semibold">{student.displayName}</span>
                  {student.bound && <span className="text-base text-soft">Has a tablet</span>}
                </button>
              ))}
            </div>
          </section>
        )}

        {step === "teacherConfirm" && selected && (
          <form
            className="bp-card bp-rise flex w-full max-w-md flex-col gap-5 p-8"
            onSubmit={(event) => {
              event.preventDefault();
              void submitConfirm();
            }}
          >
            <div className="flex items-center gap-4">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sun-wash text-5xl">
                <AvatarPhoto avatar={selected.avatar} photoUrl={selected.photoUrl} />
              </span>
              <h1 className="text-2xl font-bold">Teacher, is this {selected.displayName}?</h1>
            </div>
            <p className="text-base text-soft">
              Only the teacher assigned to this class or an administrator can confirm. Your sign-in is checked once.
            </p>
            <label>
              <span className="bp-label">Email or staff ID</span>
              <input
                value={teacherEmail}
                onChange={(e) => setTeacherEmail(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                className="bp-field"
              />
            </label>
            <label>
              <span className="bp-label">Password</span>
              <input
                type="password"
                value={teacherPassword}
                onChange={(e) => setTeacherPassword(e.target.value)}
                autoComplete="off"
                className="bp-field"
              />
            </label>
            <button
              type="submit"
              disabled={busy || !teacherEmail.trim() || !teacherPassword}
              className={PRIMARY}
            >
              {busy ? "Confirming…" : "Yes, confirm"}
            </button>
          </form>
        )}

        {step === "success" && selected && (
          <section className="bp-rise flex flex-col items-center gap-7 text-center">
            <span className="bp-pop flex h-52 w-52 items-center justify-center overflow-hidden rounded-full border-8 border-white bg-sun-wash text-[7rem] leading-none">
              <AvatarPhoto avatar={selected.avatar} photoUrl={selected.photoUrl} />
            </span>
            <h1 className="text-4xl font-bold">Ready, {selected.displayName}!</h1>
            <MorphButton variant="sun" onClick={() => router.replace("/")}>
              Start learning
            </MorphButton>
          </section>
        )}
      </div>
    </main>
  );
}
