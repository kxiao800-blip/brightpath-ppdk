"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { GALLERY_IMAGES } from "@/lib/gallery";

/**
 * Teacher content CRUD (T8.4, PRD F10 P0).
 *
 * Authors pick one of the three registered engines, bilingual question text,
 * pictures from the self-drawn gallery and the correct answer. Saving an edit
 * increments the content revision; deleting is a soft delete, so children
 * lose the card while every past result keeps the revision it was answered at.
 */

interface LibraryItem {
  id: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  source: string;
  revision: number;
  questionCount: number;
  coverImageUrl: string | null;
  assignedCount: number;
}

interface EditorOption {
  textEn: string;
  textMs: string;
  imageUrl: string;
  value: string;
  correct: boolean;
}

interface EditorGroup {
  promptEn: string;
  promptMs: string;
  imageUrl: string;
  count: number;
  options: EditorOption[];
}

type EngineType = "PAIRING" | "LISTEN_PICK" | "COUNTING" | "PUZZLE";

const ENGINE_LABELS: Record<EngineType, string> = {
  PAIRING: "Pairing · match the picture",
  LISTEN_PICK: "Listen · hear a word, pick a picture",
  COUNTING: "Counting · count the objects, pick a number",
  PUZZLE: "Puzzle · drag the pieces back together",
};

const NUMBER_CHOICES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const DEFAULT_IMAGES = ["/gallery/cat.svg", "/gallery/dog.svg", "/gallery/fish.svg"];

function defaultOption(index: number): EditorOption {
  return {
    textEn: "",
    textMs: "",
    imageUrl: DEFAULT_IMAGES[index % DEFAULT_IMAGES.length],
    value: String(index + 2),
    correct: index === 0,
  };
}

function defaultGroup(engineType: EngineType): EditorGroup {
  return {
    promptEn:
      engineType === "COUNTING"
        ? "How many?"
        : engineType === "PUZZLE"
          ? "Assemble the picture"
          : "",
    promptMs: "",
    imageUrl: "/gallery/apple.svg",
    count: 3,
    options: engineType === "PUZZLE" ? [] : [0, 1, 2].map((index) => defaultOption(index)),
  };
}

export default function ContentPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null); // null = closed
  const [isNew, setIsNew] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [titleMs, setTitleMs] = useState("");
  const [engineType, setEngineType] = useState<EngineType>("PAIRING");
  const [groups, setGroups] = useState<EditorGroup[]>([defaultGroup("PAIRING")]);
  const [editingRevision, setEditingRevision] = useState<number | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, []);

  const load = useCallback(async (token: string) => {
    const res = await fetch("/api/teacher/activities", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      clearStaffSession();
      window.location.replace("/teacher/login");
      return;
    }
    if (!res.ok) {
      setError("Could not load the activity library.");
      return;
    }
    setLibrary((await res.json()) as LibraryItem[]);
  }, []);

  useEffect(() => {
    if (staff) void load(staff.token);
  }, [staff, load]);

  function startNew() {
    setEditingId("new");
    setIsNew(true);
    setEditingRevision(null);
    setTitleEn("");
    setTitleMs("");
    setEngineType("PAIRING");
    setGroups([defaultGroup("PAIRING")]);
    setError(null);
    setNotice(null);
  }

  async function startEdit(id: string) {
    if (!staff) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/teacher/activities/${id}`, {
      headers: { authorization: `Bearer ${staff.token}` },
    });
    if (!res.ok) {
      setError("Could not open this activity for editing.");
      return;
    }
    const data = (await res.json()) as {
      id: string;
      titleEn: string;
      titleMs: string | null;
      engineType: EngineType;
      revision: number;
      groups: Array<{
        promptEn: string;
        promptMs: string | null;
        imageUrl: string | null;
        count: number | null;
        options: Array<{
          textEn: string | null;
          textMs: string | null;
          imageUrl: string | null;
          value: string | null;
          correct: boolean;
        }>;
      }>;
    };
    setEditingId(data.id);
    setIsNew(false);
    setEditingRevision(data.revision);
    setTitleEn(data.titleEn);
    setTitleMs(data.titleMs ?? "");
    setEngineType(data.engineType);
    setGroups(
      data.groups.map((group) => ({
        promptEn: group.promptEn,
        promptMs: group.promptMs ?? "",
        imageUrl: group.imageUrl ?? "/gallery/apple.svg",
        count: group.count ?? 3,
        options: group.options.map((option, index) => ({
          textEn: option.textEn ?? "",
          textMs: option.textMs ?? "",
          imageUrl: option.imageUrl ?? DEFAULT_IMAGES[index % DEFAULT_IMAGES.length],
          value: option.value ?? String(index + 2),
          correct: option.correct,
        })),
      })),
    );
  }

  function changeEngine(next: EngineType) {
    setEngineType(next);
    setGroups([defaultGroup(next)]);
  }

  function updateGroup(index: number, patch: Partial<EditorGroup>) {
    setGroups((current) =>
      current.map((group, position) =>
        position === index ? { ...group, ...patch } : group,
      ),
    );
  }

  function updateOption(groupIndex: number, optionIndex: number, patch: Partial<EditorOption>) {
    setGroups((current) =>
      current.map((group, position) =>
        position === groupIndex
          ? {
              ...group,
              options: group.options.map((option, index) =>
                index === optionIndex ? { ...option, ...patch } : option,
              ),
            }
          : group,
      ),
    );
  }

  function markCorrect(groupIndex: number, optionIndex: number) {
    setGroups((current) =>
      current.map((group, position) =>
        position === groupIndex
          ? {
              ...group,
              options: group.options.map((option, index) => ({
                ...option,
                correct: index === optionIndex,
              })),
            }
          : group,
      ),
    );
  }

  function addOption(groupIndex: number) {
    setGroups((current) =>
      current.map((group, position) =>
        position === groupIndex && group.options.length < 4
          ? {
              ...group,
              options: [
                ...group.options,
                defaultOption(group.options.length),
              ],
            }
          : group,
      ),
    );
  }

  function removeOption(groupIndex: number, optionIndex: number) {
    setGroups((current) =>
      current.map((group, position) => {
        if (position !== groupIndex || group.options.length <= 2) return group;
        const options = group.options.filter((_, index) => index !== optionIndex);
        if (!options.some((option) => option.correct)) options[0].correct = true;
        return { ...group, options };
      }),
    );
  }

  async function save() {
    if (!staff || !editingId) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const payload = {
        titleEn,
        titleMs,
        engineType,
        groups: groups.map((group) => ({
          promptEn: group.promptEn,
          promptMs: group.promptMs,
          imageUrl: group.imageUrl,
          count: engineType === "COUNTING" ? group.count : null,
          options:
            engineType === "PUZZLE"
              ? []
              : group.options.map((option) => ({
                  textEn: option.textEn,
                  textMs: option.textMs,
                  imageUrl: engineType === "COUNTING" ? null : option.imageUrl,
                  value: engineType === "COUNTING" ? option.value : null,
                  correct: option.correct,
                })),
        })),
      };
      const res = await fetch(
        isNew ? "/api/teacher/activities" : `/api/teacher/activities/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${staff.token}`,
          },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as { revision?: number; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save this activity");
        return;
      }
      setNotice(
        isNew
          ? "Activity created. Assign it from the Assign page."
          : `Saved — content version is now v${data.revision}. Past results keep their own version.`,
      );
      setEditingId(null);
      setIsNew(false);
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: LibraryItem) {
    if (!staff) return;
    const confirmed = window.confirm(
      `Delete “${item.titleEn}”? Children will no longer see it. All past stars and reports are kept.`,
    );
    if (!confirmed) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/teacher/activities/${item.id}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${staff.token}` },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not delete this activity");
        return;
      }
      setNotice(`“${item.titleEn}” deleted. History is untouched.`);
      if (editingId === item.id) setEditingId(null);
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

  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Activity content</h1>
          <p className="text-sm text-slate-600">
            Preset packs plus your own questions. Pictures come from the built-in
            library only.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="min-h-12 rounded-xl bg-sky-700 px-5 text-sm font-bold text-white transition active:scale-95"
        >
          + New activity
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-100 px-4 py-3 text-emerald-800">
          {notice}
        </p>
      )}

      {editingId && (
        <div className="flex flex-col gap-5 rounded-3xl bg-white p-6 shadow">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-700">
              {isNew ? "New activity" : `Edit activity (v${editingRevision ?? "?"})`}
            </h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-sm font-semibold text-slate-500 hover:underline"
            >
              Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700">
              Title (English)
              <input
                value={titleEn}
                onChange={(event) => setTitleEn(event.target.value)}
                maxLength={60}
                className="min-h-12 rounded-xl border-2 border-slate-300 px-3 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700">
              Title (Bahasa Melayu, optional)
              <input
                value={titleMs}
                onChange={(event) => setTitleMs(event.target.value)}
                maxLength={60}
                className="min-h-12 rounded-xl border-2 border-slate-300 px-3 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700 sm:col-span-2">
              Activity type
              <select
                value={engineType}
                onChange={(event) => changeEngine(event.target.value as EngineType)}
                className="min-h-12 rounded-xl border-2 border-slate-300 px-3 font-normal"
              >
                {(Object.keys(ENGINE_LABELS) as EngineType[]).map((type) => (
                  <option key={type} value={type}>
                    {ENGINE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="rounded-2xl bg-slate-50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-slate-700">
                  Question {groupIndex + 1}
                </p>
                {groups.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setGroups((current) =>
                        current.filter((_, position) => position !== groupIndex),
                      )
                    }
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                  {engineType === "COUNTING"
                    ? "Question text (English)"
                    : engineType === "LISTEN_PICK"
                      ? "Word to say (English)"
                      : engineType === "PUZZLE"
                        ? "Picture name (English)"
                        : "Target word (English)"}
                  <input
                    value={group.promptEn}
                    onChange={(event) =>
                      updateGroup(groupIndex, { promptEn: event.target.value })
                    }
                    maxLength={120}
                    className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                  Same text (Bahasa Melayu, optional)
                  <input
                    value={group.promptMs}
                    onChange={(event) =>
                      updateGroup(groupIndex, { promptMs: event.target.value })
                    }
                    maxLength={120}
                    className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 font-normal"
                  />
                </label>

                {engineType !== "LISTEN_PICK" && (
                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                    {engineType === "COUNTING"
                      ? "Picture to count"
                      : engineType === "PUZZLE"
                        ? "Picture to assemble"
                        : "Target picture"}
                    <select
                      value={group.imageUrl}
                      onChange={(event) =>
                        updateGroup(groupIndex, { imageUrl: event.target.value })
                      }
                      className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 font-normal"
                    >
                      {GALLERY_IMAGES.map((image) => (
                        <option key={image.url} value={image.url}>
                          {image.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {engineType === "COUNTING" && (
                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                    How many to show
                    <select
                      value={String(group.count)}
                      onChange={(event) =>
                        updateGroup(groupIndex, { count: Number(event.target.value) })
                      }
                      className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 font-normal"
                    >
                      {NUMBER_CHOICES.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {engineType !== "COUNTING" && group.imageUrl && (
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                  Target:
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={group.imageUrl}
                    alt=""
                    className="h-12 w-12 rounded-lg bg-white object-contain p-1"
                  />
                </div>
              )}

              {engineType === "PUZZLE" ? (
                <p className="mt-3 rounded-xl bg-sky-50 p-3 text-xs text-slate-600">
                  Children rebuild this picture from its pieces — no answers needed.
                </p>
              ) : (
              <div className="mt-4 flex flex-col gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Answers (tap the circle to mark the correct one)
                </p>
                {group.options.map((option, optionIndex) => (
                  <div
                    key={optionIndex}
                    className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3"
                  >
                    <input
                      type="radio"
                      name={`correct-${groupIndex}`}
                      checked={option.correct}
                      onChange={() => markCorrect(groupIndex, optionIndex)}
                      aria-label={`Mark answer ${optionIndex + 1} correct`}
                      className="h-5 w-5 accent-emerald-600"
                    />
                    {engineType === "COUNTING" ? (
                      <select
                        value={option.value}
                        onChange={(event) =>
                          updateOption(groupIndex, optionIndex, {
                            value: event.target.value,
                          })
                        }
                        className="min-h-11 rounded-lg border-2 border-slate-300 px-3 text-sm"
                      >
                        {NUMBER_CHOICES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <select
                          value={option.imageUrl}
                          onChange={(event) =>
                            updateOption(groupIndex, optionIndex, {
                              imageUrl: event.target.value,
                            })
                          }
                          aria-label={`Answer ${optionIndex + 1} picture`}
                          className="min-h-11 rounded-lg border-2 border-slate-300 px-2 text-sm"
                        >
                          {GALLERY_IMAGES.map((image) => (
                            <option key={image.url} value={image.url}>
                              {image.label}
                            </option>
                          ))}
                        </select>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={option.imageUrl}
                          alt=""
                          className="h-10 w-10 rounded-lg bg-slate-50 object-contain p-1"
                        />
                        <input
                          value={option.textEn}
                          onChange={(event) =>
                            updateOption(groupIndex, optionIndex, {
                              textEn: event.target.value,
                            })
                          }
                          placeholder="Word (optional)"
                          maxLength={60}
                          className="min-h-11 w-36 rounded-lg border-2 border-slate-300 px-2 text-sm"
                        />
                      </>
                    )}
                    {group.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(groupIndex, optionIndex)}
                        className="ml-auto text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {group.options.length < 4 && (
                  <button
                    type="button"
                    onClick={() => addOption(groupIndex)}
                    className="self-start text-xs font-semibold text-sky-700 hover:underline"
                  >
                    + Add answer
                  </button>
                )}
              </div>
              )}
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            {groups.length < 8 && (
              <button
                type="button"
                onClick={() =>
                  setGroups((current) => [...current, defaultGroup(engineType)])
                }
                className="min-h-12 rounded-xl bg-slate-200 px-5 text-sm font-bold text-slate-700"
              >
                + Add question
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="min-h-12 flex-1 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-40"
            >
              {busy ? "Saving…" : isNew ? "Create activity" : "Save changes"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {library.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow"
          >
            <div className="flex items-center gap-3">
              {item.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.coverImageUrl}
                  alt=""
                  className="h-14 w-14 rounded-xl bg-slate-50 object-contain p-1"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-50 text-2xl">
                  🎧
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-800">{item.titleEn}</p>
                <p className="truncate text-xs text-slate-500">
                  {item.questionCount} questions · v{item.revision} ·{" "}
                  {item.assignedCount} assigned
                </p>
                <span
                  className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    item.source === "PRESET"
                      ? "bg-slate-100 text-slate-600"
                      : "bg-sky-100 text-sky-700"
                  }`}
                >
                  {item.source === "PRESET" ? "Preset" : "Teacher-created"}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void startEdit(item.id)}
                className="min-h-11 flex-1 rounded-xl bg-slate-200 text-sm font-bold text-slate-700"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void remove(item)}
                className="min-h-11 flex-1 rounded-xl bg-rose-100 text-sm font-bold text-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
