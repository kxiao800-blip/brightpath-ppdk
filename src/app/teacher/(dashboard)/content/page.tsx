"use client";
 
import type { ContentLibraryItem as LibraryItem } from "@/lib/services/assignments";
import { useLibraryFilter } from "@/app/components/library-filter";
 
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import type { EngineType, LearningCategory } from "@/lib/entities";
import { COLORS } from "@/engines/color-match";
import { categoryFor, LEARNING_CATEGORIES } from "@/lib/learning-category";
import ActivityPicture from "@/app/components/activity-picture";
import { areaOf, CategoryTag } from "@/app/components/category";
import { Icon } from "@/app/components/icons";
import Swatch from "@/app/components/swatch";
import PicturePicker from "./picture-picker";
import StaffLoading from "@/app/components/staff-loading";
 
/**
 * Teacher content CRUD (T8.4, PRD F10 P0).
 *
 * Authors pick one of the registered engines and a learning area, then add
 * question text, pictures from the self-drawn gallery and the correct answer. Saving an edit
 * increments the content revision; deleting is a soft delete, so children
 * lose the card while every past result keeps the revision it was answered at.
 */
 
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
 
const ENGINE_CHOICES: Record<EngineType, string> = {
  PAIRING: "Picture and word: read the word under a picture",
  LISTEN_PICK: "Listen and pick: hear a word, pick a picture",
  COUNTING: "Count and pick: count the objects, pick a number",
  PUZZLE: "Puzzle: drag the pieces back together",
  COLOR_MATCH: "Color Match: find the same colour",
};
 
const NUMBER_CHOICES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const COLOR_NAMES = Object.keys(COLORS);
const DEFAULT_IMAGES = ["/gallery/cat.jpg", "/gallery/dog.jpg", "/gallery/fish.jpg"];
 
function defaultOption(index: number, engineType: EngineType): EditorOption {
  return {
    textEn: "",
    textMs: "",
    imageUrl: DEFAULT_IMAGES[index % DEFAULT_IMAGES.length],
    value:
      engineType === "COLOR_MATCH"
        ? COLOR_NAMES[index % COLOR_NAMES.length]
        : String(index + 2),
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
          : engineType === "COLOR_MATCH"
            ? "Find the same colour"
            : "",
    promptMs: "",
    imageUrl: "/gallery/apple.jpg",
    count: 3,
    options: engineType === "PUZZLE" ? [] : [0, 1, 2].map((index) => defaultOption(index, engineType)),
  };
}
 
export default function ContentPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const { controls, matches } = useLibraryFilter(library);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
 
  const [editingId, setEditingId] = useState<string | null>(null); // null = closed
  const [isNew, setIsNew] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [titleMs, setTitleMs] = useState("");
  const [engineType, setEngineType] = useState<EngineType>("PAIRING");
  const [category, setCategory] = useState<LearningCategory>("LITERACY");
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
    setCategory(categoryFor("PAIRING"));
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
      category: LearningCategory;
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
    setCategory(data.category);
    setGroups(
      data.groups.map((group) => ({
        promptEn: group.promptEn,
        promptMs: group.promptMs ?? "",
        imageUrl: group.imageUrl ?? "/gallery/apple.jpg",
        count: group.count ?? 3,
        options: group.options.map((option, index) => ({
          textEn: option.textEn ?? "",
          textMs: option.textMs ?? "",
          imageUrl: option.imageUrl ?? (data.engineType === "PAIRING" ? "" : DEFAULT_IMAGES[index % DEFAULT_IMAGES.length]),
          value: option.value ?? String(index + 2),
          correct: option.correct,
        })),
      })),
    );
  }
 
  function changeEngine(next: EngineType) {
    setEngineType(next);
    setCategory(categoryFor(next));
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
                {
                  ...defaultOption(group.options.length, engineType),
                  imageUrl: group.options[0].imageUrl ? DEFAULT_IMAGES[group.options.length % DEFAULT_IMAGES.length] : "",
                },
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
      const usesValue = engineType === "COUNTING" || engineType === "COLOR_MATCH";
      const payload = {
        titleEn,
        titleMs,
        engineType,
        category,
        groups: groups.map((group) => ({
          promptEn: group.promptEn,
          promptMs: group.promptMs,
          imageUrl: engineType === "COLOR_MATCH" ? null : group.imageUrl,
          count: engineType === "COUNTING" ? group.count : null,
          options:
            engineType === "PUZZLE"
              ? []
              : group.options.map((option) => ({
                  textEn: option.textEn,
                  textMs: option.textMs,
                  imageUrl: usesValue ? null : option.imageUrl,
                  value: usesValue ? option.value : null,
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
          : `Saved. The content version is now v${data.revision}. Past results keep their own version.`,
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
    return <StaffLoading />;
  }
 
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Activity content</h1>
          <p className="mt-1 text-soft">
            Use a ready-made pack or create an activity with your own pictures.
          </p>
        </div>
        <Link href="/teacher/assignments" className="bp-btn bp-btn-primary">
          Assign ready-made activities
        </Link>
        <button
          type="button"
          onClick={startNew}
          disabled={busy || uploading}
          className="bp-btn"
        >
          <Icon name="plus" className="h-5 w-5" /> New activity
        </button>
      </div>
 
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
 
      {editingId && (
        <fieldset disabled={busy || uploading} className="flex min-w-0 flex-col gap-5 bp-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">
              {isNew ? "New activity" : `Edit activity (v${editingRevision ?? "?"})`}
            </h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-sm font-semibold text-soft hover:underline"
            >
              Close
            </button>
          </div>
 
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
              Title (English)
              <input
                value={titleEn}
                onChange={(event) => setTitleEn(event.target.value)}
                maxLength={60}
                className="bp-field"
              />
            </label>
            <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
              Title (Bahasa Melayu, optional)
              <input
                value={titleMs}
                onChange={(event) => setTitleMs(event.target.value)}
                maxLength={60}
                className="bp-field"
              />
            </label>
            <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
              Activity type
              <select
                value={engineType}
                onChange={(event) => changeEngine(event.target.value as EngineType)}
                className="bp-field"
              >
                {(Object.keys(ENGINE_CHOICES) as EngineType[]).map((type) => (
                  <option key={type} value={type}>
                    {ENGINE_CHOICES[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
              Learning area
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as LearningCategory)}
                className="bp-field"
              >
                {(Object.keys(LEARNING_CATEGORIES) as LearningCategory[]).map((area) => (
                  <option key={area} value={area}>
                    {LEARNING_CATEGORIES[area].label}: {LEARNING_CATEGORIES[area].hint.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
          </div>
 
          {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="rounded-2xl bg-mist p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-ink">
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
                    className="text-sm font-semibold text-clay hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
 
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
                  {engineType === "COUNTING" || engineType === "COLOR_MATCH"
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
                    className="bp-field"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
                  Same text (Bahasa Melayu, optional)
                  <input
                    value={group.promptMs}
                    onChange={(event) =>
                      updateGroup(groupIndex, { promptMs: event.target.value })
                    }
                    maxLength={120}
                    className="bp-field"
                  />
                </label>
 
                {engineType !== "LISTEN_PICK" && engineType !== "COLOR_MATCH" && (
                  <PicturePicker
                    label={engineType === "COUNTING" ? "Picture to count" : engineType === "PUZZLE" ? "Picture to assemble" : "Target picture"}
                    value={group.imageUrl}
                    token={staff.token}
                    onChange={(imageUrl) => updateGroup(groupIndex, { imageUrl })}
                    onBusyChange={setUploading}
                  />
                )}
 
                {engineType === "COUNTING" && (
                  <label className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
                    How many to show
                    <select
                      value={String(group.count)}
                      onChange={(event) =>
                        updateGroup(groupIndex, { count: Number(event.target.value) })
                      }
                      className="bp-field"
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
 
              {(engineType === "PAIRING" || engineType === "PUZZLE") && group.imageUrl && (
                <div className="mt-3 flex items-center gap-2 text-sm text-soft">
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
                <p className="mt-3 rounded-xl bg-lake-wash p-3 text-sm text-soft">
                  Children rebuild this picture from its pieces, so no answers are needed.
                </p>
              ) : (
              <div className="mt-4 flex flex-col gap-2">
                <p className="text-sm font-semibold text-soft">
                  Answers (tap the circle to mark the correct one)
                </p>
                {engineType === "PAIRING" && (
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={!group.options[0]?.imageUrl}
                      onChange={(event) => {
                        const words = event.target.checked;
                        updateGroup(groupIndex, {
                          options: group.options.map((option, i) => ({
                            ...option, imageUrl: words ? "" : DEFAULT_IMAGES[i % DEFAULT_IMAGES.length],
                          })),
                        });
                      }} />
                    Use text answers
                  </label>
                )}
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
                      className="h-5 w-5 accent-lake"
                    />
                    {engineType === "COLOR_MATCH" ? (
                      <>
                        <Swatch swatch={COLORS[option.value] ?? COLORS.red} className="h-12 w-12" />
                        <select
                          value={option.value}
                          aria-label={`Answer ${optionIndex + 1} colour`}
                          onChange={(event) =>
                            updateOption(groupIndex, optionIndex, { value: event.target.value })
                          }
                          className="bp-field !w-44 capitalize"
                        >
                          {COLOR_NAMES.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </>
                    ) : engineType === "COUNTING" ? (
                      <select
                        value={option.value}
                        onChange={(event) =>
                          updateOption(groupIndex, optionIndex, {
                            value: event.target.value,
                          })
                        }
                        className="bp-field"
                      >
                        {NUMBER_CHOICES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    ) : engineType === "PAIRING" && !option.imageUrl ? (
                      <input aria-label={`Answer ${optionIndex + 1} text`} value={option.textEn}
                        onChange={(event) => updateOption(groupIndex, optionIndex, { textEn: event.target.value })}
                        className="bp-field min-w-0 flex-1" placeholder="Answer" maxLength={60} />
                    ) : (
                      <>
                        <PicturePicker
                          label={`Answer ${optionIndex + 1} picture`}
                          value={option.imageUrl}
                          token={staff.token}
                          onChange={(imageUrl) => updateOption(groupIndex, optionIndex, { imageUrl })}
                          onBusyChange={setUploading}
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={option.imageUrl}
                          alt=""
                          className="h-10 w-10 rounded-lg bg-mist object-contain p-1"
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
                          className="bp-field !w-40"
                        />
                      </>
                    )}
                    {group.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(groupIndex, optionIndex)}
                        className="ml-auto text-sm font-semibold text-clay hover:underline"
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
                    className="self-start text-sm font-semibold text-lake hover:underline"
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
                className="bp-btn"
              >
                + Add question
              </button>
            )}
            <button
              type="button"
              disabled={busy || uploading}
              onClick={save}
              className="bp-btn bp-btn-primary flex-1"
            >
              {busy ? "Saving…" : isNew ? "Create activity" : "Save changes"}
            </button>
          </div>
        </fieldset>
      )}
 
      {controls}
      <div className="bp-packs grid gap-4 md:grid-cols-2">
        {matches.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 bp-panel p-4"
          >
            <div className="flex items-center gap-3">
              <ActivityPicture src={item.coverImageUrl} engineType={item.engineType} area={areaOf(item)} className="h-16 w-16 !rounded-xl" />
              <div className="min-w-0">
                <p className="break-words font-bold text-ink">{item.titleEn}</p>
                <p className="text-sm text-soft">
                  {item.questionCount} questions, assigned to {item.assignedCount}
                </p>
                <span className="mt-1.5 flex flex-wrap items-center gap-2">
                  <CategoryTag area={areaOf(item)} />
                  {item.source !== "PRESET" && (
                    <span className="text-sm text-soft">Made by a teacher</span>
                  )}
                </span>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">
              {item.source === "PRESET" && !editingId && (
                <Link href={`/teacher/assignments?pack=${encodeURIComponent(item.id)}`} className="bp-btn bp-btn-primary">
                  Assign
                </Link>
              )}
              <button
                type="button"
                onClick={() => void startEdit(item.id)}
                disabled={busy || uploading}
                className="bp-btn flex-1"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void remove(item)}
                disabled={busy || uploading}
                className="bp-btn bp-btn-quiet text-clay"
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
