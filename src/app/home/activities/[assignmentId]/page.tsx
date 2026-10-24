"use client";

import NextImage from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { registerBuiltInEngines } from "@/engines";
import { toEngineContent, type StudentActivityContent } from "@/engines/content";
import { startEngine, type EngineRunner } from "@/engines/dispatcher";
import type {
  EngineAnswer,
  EngineContent,
  EngineFeedback,
  EngineResult,
  EngineView,
} from "@/engines/types";
import { PuzzleBoard } from "./puzzle-board";
import { playCheer, playCorrect, playWrong, unlockAudio } from "@/lib/feedback-audio";
import { cacheActivityContent, getCachedActivityContent } from "@/lib/offline/cache";
import { queueResult, raiseLocalBest } from "@/lib/offline/queue";
import { syncPendingResults } from "@/lib/offline/sync";
import {
  buildSpeechPlan,
  missingMalayVoiceMessage,
  playPrerecorded,
  prepareSpeech,
  speakPlan,
  speechUnavailableMessage,
  stopSpeech,
  voiceAvailability,
  waitForVoices,
} from "@/lib/tts";
import {
  clearStoredSession,
  getStoredSession,
  studentFetch,
} from "@/lib/session/student-session";

registerBuiltInEngines();

const CONFETTI_COLORS = ["#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#a78bfa", "#f97316"];

/**
 * Activity player (T4.3): a generic shell driven entirely by the engine
 * contract. It never names an engine — the engine supplies the view model,
 * evaluates taps and scores the run, so new engines reuse this page as-is.
 */
export default function ActivityPlayerPage() {
  const router = useRouter();
  const params = useParams<{ assignmentId: string }>();
  const assignmentId = params.assignmentId;

  const [content, setContent] = useState<EngineContent | null>(null);
  const [runner, setRunner] = useState<EngineRunner | null>(null);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<EngineFeedback | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "queued" | "failed">(
    "idle",
  );
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  const timer = useRef<number | null>(null);
  const startedAt = useRef<number>(Date.now());
  const resultId = useRef<string | null>(null);
  const firstOptionRef = useRef<HTMLButtonElement | null>(null);
  const replayRef = useRef<HTMLButtonElement | null>(null);
  const hasInteracted = useRef(false);
  const spokenQuestion = useRef<string>("");

  useEffect(() => {
    const session = getStoredSession();
    if (!session) {
      router.replace("/");
      return;
    }

    let cancelled = false;
    void (async () => {
      let payload: StudentActivityContent | null = null;

      if (session.token) {
        try {
          const res = await studentFetch(`/api/student/activities/${assignmentId}`);
          if (res.status === 401 || res.status === 403) {
            clearStoredSession();
            router.replace("/");
            return;
          }
          if (res.ok) {
            payload = (await res.json()) as StudentActivityContent;
            // Cache with the revision the child actually answered (T7.5).
            await cacheActivityContent(payload);
          } else if (!cancelled) {
            setStatus("error");
            setMessage("We could not load this activity. Please ask your teacher.");
            return;
          }
        } catch {
          // Offline: play the downloaded copy below (T7.1/T7.5).
        }
      }

      if (!payload) payload = await getCachedActivityContent(assignmentId);
      if (cancelled) return;

      if (!payload) {
        setStatus("error");
        setMessage(
          session.token
            ? "This activity is not saved on this tablet yet."
            : "This activity is not saved on this tablet yet. Please connect once to download it.",
        );
        return;
      }

      const engineContent = toEngineContent(payload);
      if (engineContent.questions.length === 0) {
        setStatus("error");
        setMessage("This activity has no questions yet.");
        return;
      }
      // Warm the picture cache so every tap responds instantly (PRD F4).
      for (const question of engineContent.questions) {
        if (question.prompt.imageUrl) new window.Image().src = question.prompt.imageUrl;
        for (const option of question.options) {
          if (option.imageUrl) new window.Image().src = option.imageUrl;
        }
      }
      setContent(engineContent);
      setRunner(startEngine(engineContent));
      setStatus("ready");
    })();

    return () => {
      cancelled = true;
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [assignmentId, router]);

  const submitResult = useCallback(
    async (summary: EngineResult) => {
      if (!content) return;
      const session = getStoredSession();
      if (!session) {
        setSaveState("failed");
        return;
      }
      // One UUID per completion: retries reuse it, so the server dedupes and
      // the append-only log never grows a second row for the same run.
      if (!resultId.current) resultId.current = crypto.randomUUID();
      const queued = {
        id: resultId.current,
        assignmentId,
        activityRevision: content.revision,
        correctCount: summary.correctCount,
        totalItems: summary.totalItems,
        durationMs: Math.max(0, Date.now() - startedAt.current),
        completedAt: new Date().toISOString(),
      };

      setSaveState("saving");
      // Durable first: the run is stored locally even if the network dies
      // mid-upload, and a closed app keeps it for the next sync (T7.2/T7.3).
      try {
        await queueResult(queued);
        await raiseLocalBest(assignmentId, summary.stars);
      } catch {
        // IndexedDB blocked: fall back to the direct upload below.
      }

      if (!session.token) {
        setSaveState("queued");
        return;
      }

      try {
        const outcome = await syncPendingResults();
        if (outcome.status === "unbound") {
          clearStoredSession();
          router.replace("/");
          return;
        }
        if (outcome.synced > 0 || outcome.remaining === 0) setSaveState("saved");
        else setSaveState("queued");
      } catch {
        setSaveState("queued");
      }
    },
    [assignmentId, content, router],
  );

  /**
   * Read the current prompt aloud (PRD F4 engine ②). Uses a prerecorded clip
   * when the pack ships one, otherwise system TTS. Malay is never read with an
   * English voice: without the Malay pack we show install guidance instead.
   */
  const speakPrompt = useCallback(async (current: EngineView) => {
    if (current.promptMode !== "listen") return;
    hasInteracted.current = true;
    if (current.promptAudioUrl) {
      setSpeechNotice(null);
      playPrerecorded(current.promptAudioUrl);
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechNotice(speechUnavailableMessage());
      return;
    }
    // iPadOS exposes no voices until they finish loading; wait for the list
    // so the very first tap is not silent.
    const voices = await waitForVoices();
    const availability = voiceAvailability(voices);
    const plan = buildSpeechPlan(
      { textEn: current.promptEn, textMs: current.promptMs },
      {
        // English is always attempted: the browser can read it with its default
        // voice even when the voice list is still empty.
        english: availability.english || Boolean(current.promptEn?.trim()),
        malay: availability.malay,
      },
      { slow: true },
    );
    setSpeechNotice(plan.needsMalayInstall ? missingMalayVoiceMessage() : null);
    if (plan.steps.length === 0) {
      setSpeechNotice(speechUnavailableMessage());
      return;
    }
    speakPlan(plan.steps);
  }, []);

  /**
   * Speak one picture option's name without selecting it (the speaker badge
   * on every card). Uses the same voice pipeline as the prompt.
   */
  const speakOption = useCallback(async (text: string | null | undefined) => {
    if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    unlockAudio();
    stopSpeech();
    await waitForVoices();
    const plan = buildSpeechPlan(
      { textEn: text, textMs: null },
      { english: true, malay: false },
      {},
    );
    if (plan.steps.length > 0) speakPlan(plan.steps);
  }, []);

  const takeTurn = useCallback(
    (answer: EngineAnswer, chosen: string) => {
      if (!runner || result) return;
      unlockAudio();
      hasInteracted.current = true;
      stopSpeech();
      const turn = runner.answer(answer);
      setRunner(turn.runner);
      setChosenId(chosen);

      if (turn.finished) {
        setFeedback(null);
        const summary = turn.runner.summarize();
        setResult(summary);
        resultId.current = null;
        void submitResult(summary);
        if (turn.feedback.outcome === "correct") playCorrect();
        playCheer();
        return;
      }

      setFeedback(turn.feedback);
      if (turn.feedback.outcome === "correct") {
        playCorrect();
        setBurstKey((key) => key + 1);
      } else {
        playWrong();
      }

      if (timer.current !== null) window.clearTimeout(timer.current);
      // A correct answer keeps the star burst on screen a little longer so a
      // child actually notices the celebration before the next question.
      timer.current = window.setTimeout(
        () => {
          setFeedback(null);
          setChosenId(null);
        },
        turn.feedback.outcome === "correct" ? 1700 : 900,
      );
    },
    [result, runner, submitResult],
  );

  const choose = useCallback(
    (optionId: string) => takeTurn({ optionId }, optionId),
    [takeTurn],
  );

  const placePiece = useCallback(
    (pieceId: string, slotIndex: number) =>
      takeTurn({ optionId: pieceId, slotIndex }, pieceId),
    [takeTurn],
  );

  const replay = useCallback(() => {
    if (!content) return;
    stopSpeech();
    setResult(null);
    setFeedback(null);
    setChosenId(null);
    setSaveState("idle");
    setSpeechNotice(null);
    spokenQuestion.current = "";
    resultId.current = null;
    startedAt.current = Date.now();
    setRunner(startEngine(content));
  }, [content]);

  // Keep the session opaque, but expose the current question for a11y effects.
  const viewModel = runner ? runner.view() : null;

  // Read each new listening prompt aloud once the child has tapped anything
  // (the first tap unlocks audio in every browser we support).
  useEffect(() => {
    if (!viewModel || result || status !== "ready") return;
    if (viewModel.promptMode !== "listen" || !hasInteracted.current) return;
    const key = `${viewModel.progress.index}:${viewModel.promptEn ?? ""}`;
    if (spokenQuestion.current === key) return;
    const handle = window.setTimeout(() => {
      spokenQuestion.current = key;
      void speakPrompt(viewModel);
    }, 420);
    return () => window.clearTimeout(handle);
  }, [status, result, viewModel, speakPrompt]);

  useEffect(() => {
    prepareSpeech();
  }, []);

  useEffect(() => () => stopSpeech(), []);

  // Switch-access / keyboard users: land on the first option of each question.
  useEffect(() => {
    if (status !== "ready" || result || !viewModel) return;
    firstOptionRef.current?.focus();
  }, [status, result, viewModel]);

  useEffect(() => {
    if (result) replayRef.current?.focus();
  }, [result]);

  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sky-100">
        <p className="text-2xl font-bold text-slate-700">Getting ready…</p>
      </main>
    );
  }

  if (status === "error" || !runner) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-sky-100 p-8 text-center">
        <span className="text-6xl" aria-hidden>
          🧭
        </span>
        <p className="max-w-md text-xl font-semibold text-slate-700">{message}</p>
        <button
          type="button"
          onClick={() => router.push("/home/activities")}
          className="min-h-20 rounded-3xl bg-sky-600 px-10 text-xl font-bold text-white shadow-lg active:scale-95"
        >
          Back to my activities
        </button>
      </main>
    );
  }

  const view = viewModel ?? runner.view();
  const total = view.progress.total;

  return (
    <main className="relative flex min-h-screen flex-col gap-4 bg-gradient-to-b from-sky-100 via-white to-violet-100 p-4 md:gap-6 md:p-8">
      <p className="sr-only" role="status" aria-live="polite">
        {result
          ? "Activity complete"
          : feedback
            ? feedback.outcome === "correct"
              ? "Correct"
              : "Not quite. Try again."
            : `Question ${view.progress.index} of ${total}`}
      </p>

      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.push("/home/activities")}
          aria-label="Back to my activities"
          className="flex min-h-16 min-w-16 items-center justify-center rounded-full bg-white/90 text-3xl text-slate-700 shadow active:scale-95"
        >
          <span aria-hidden>←</span>
        </button>

        <div className="flex items-center gap-2" aria-label={`Question ${view.progress.index} of ${total}`}>
          {Array.from({ length: total }).map((_, index) => (
            <span
              key={index}
              className={`h-4 w-4 rounded-full ${
                index < view.progress.index ? "bg-amber-400" : "bg-slate-300/70"
              }`}
            />
          ))}
        </div>

        <span className="min-w-16" />
      </header>

      {view.kind === "puzzle-board" && view.puzzle && (
        <PuzzleBoard
          view={view.puzzle}
          hintLevel={view.hintLevel}
          chosenPieceId={chosenId}
          feedbackOutcome={feedback?.outcome ?? null}
          disabled={Boolean(result)}
          onPlace={placePiece}
        />
      )}

      {view.kind !== "puzzle-board" && (
        <>
      {/* Prompt card: picture to match, a speaker to listen to, or objects to count. */}
      <section
        className={`relative flex items-center justify-center rounded-[2rem] bg-white p-6 shadow-xl shadow-sky-900/10 transition ${
          view.hintLevel === 1 ? "ring-8 ring-amber-300 ring-offset-4" : ""
        }`}
      >
        {view.promptMode === "listen" ? (
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                void speakPrompt(view);
              }}
              aria-label="Play the word"
              className="flex min-h-44 min-w-44 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-sky-600 text-white shadow-lg shadow-sky-900/20 transition active:scale-95 md:min-h-52 md:min-w-52"
            >
              <span className="text-7xl md:text-8xl" aria-hidden>
                🔊
              </span>
            </button>
            <span className="text-lg font-bold text-slate-500">Tap to listen</span>
            {speechNotice && (
              <p className="max-w-xs text-center text-sm font-semibold text-amber-700" aria-live="polite">
                {speechNotice}
              </p>
            )}
          </div>
        ) : view.promptMode === "count" ? (
          <div
            className="flex max-w-md flex-wrap items-center justify-center gap-2 md:gap-3"
            role="img"
            aria-label={`${view.promptCount ?? 0} objects to count`}
          >
            {view.promptImageUrl ? (
              Array.from({ length: view.promptCount ?? 0 }).map((_, index) => (
                <NextImage
                  key={index}
                  src={view.promptImageUrl as string}
                  alt=""
                  width={96}
                  height={96}
                  unoptimized
                  className="h-16 w-16 object-contain md:h-20 md:w-20"
                  priority
                />
              ))
            ) : (
              <span className="text-8xl" aria-hidden>
                🔢
              </span>
            )}
          </div>
        ) : view.promptImageUrl ? (
          <NextImage
            src={view.promptImageUrl}
            alt={view.promptEn ?? "Find the matching picture"}
            width={240}
            height={240}
            unoptimized
            className="h-44 w-44 object-contain md:h-56 md:w-56"
            priority
          />
        ) : (
          <span className="text-8xl" aria-hidden>
            🖼️
          </span>
        )}

        {view.promptMode !== "listen" && view.promptEn && (
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              void speakOption(view.promptEn);
            }}
            aria-label="Hear the word"
            className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-2xl text-sky-700 shadow-sm transition active:scale-90"
          >
            <span aria-hidden>🔊</span>
          </button>
        )}
      </section>

      <section
        className={`grid flex-1 content-center gap-4 md:gap-6 ${
          view.columns === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3"
        }`}
      >
        {view.options.map((option, index) => {
          const isChosen = chosenId === option.id;
          const chosenCorrect = isChosen && feedback?.outcome === "correct";
          const chosenWrong = isChosen && feedback?.outcome === "incorrect";
          const hinted = view.hintedOptionId === option.id;
          const isNumber = Boolean(option.label && /^\d+$/.test(option.label));
          const isWord = Boolean(
            option.label && !isNumber && /^[A-Za-z0-9\s'-]+$/.test(option.label),
          );

          return (
            <div
              key={option.id}
              className={`relative flex min-h-40 flex-col rounded-[1.75rem] bg-white shadow-lg shadow-sky-900/10 transition ${
                chosenCorrect ? "scale-105 bg-emerald-50 ring-8 ring-emerald-400" : ""
              } ${chosenWrong ? "animate-wiggle bg-rose-50 ring-8 ring-rose-300" : ""} ${
                !chosenCorrect && !chosenWrong && hinted
                  ? `${view.hintLevel >= 3 ? "ring-8 ring-amber-400" : "animate-glow"} bg-amber-50`
                  : ""
              }`}
            >
              <button
                ref={index === 0 ? firstOptionRef : undefined}
                type="button"
                onClick={() => choose(option.id)}
                aria-label={option.ariaLabel}
                className="flex min-h-40 w-full flex-1 flex-col items-center justify-center gap-2 rounded-[1.75rem] p-4 transition active:scale-95"
              >
                {option.imageUrl ? (
                  <NextImage
                    src={option.imageUrl}
                    alt=""
                    width={128}
                    height={128}
                    unoptimized
                    className="h-24 w-24 object-contain md:h-28 md:w-28"
                  />
                ) : isNumber ? (
                  <span className="text-7xl font-extrabold text-sky-700 md:text-8xl" aria-hidden>
                    {option.label}
                  </span>
                ) : isWord ? (
                  <span
                    className="max-w-full break-words px-1 text-center text-2xl font-extrabold tracking-wide text-sky-800 md:text-3xl"
                    aria-hidden
                  >
                    {option.label}
                  </span>
                ) : (
                  <span className="text-5xl" aria-hidden>
                    {option.label ?? "❓"}
                  </span>
                )}
              </button>

              {option.speechText && (
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    void speakOption(option.speechText);
                  }}
                  aria-label={`Hear ${option.speechText}`}
                  className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-sky-100/90 text-xl text-sky-700 shadow-sm transition active:scale-90"
                >
                  <span aria-hidden>🔊</span>
                </button>
              )}
            </div>
          );
        })}
      </section>
        </>
      )}

      {view.hintLevel > 0 && !result && (
        <p className="pb-2 text-center text-lg font-semibold text-amber-600" aria-live="polite">
          <span aria-hidden>💡</span>{" "}
          {view.hintLevel === 1
            ? view.kind === "puzzle-board"
              ? "Look at the picture and find where this piece goes"
              : view.promptMode === "listen"
                ? "Listen again, then choose"
                : view.promptMode === "count"
                  ? "Count the pictures again"
                  : "Look at the big picture"
            : view.hintLevel === 2
              ? view.kind === "puzzle-board"
                ? "This piece belongs here — look!"
                : "One of these matches — look!"
              : "Let's try this one together"}
        </p>
      )}

      {/* Winning effect: a burst of stars around the chosen card on every
          correct answer, before the next question appears. */}
      {feedback?.outcome === "correct" && !result && (
        <div
          key={burstKey}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center overflow-hidden"
          aria-hidden
        >
          <span className="animate-cheer text-5xl font-extrabold text-emerald-600 drop-shadow md:text-6xl">
            Great!
          </span>
          {Array.from({ length: 12 }).map((_, index) => {
            const angle = (index / 12) * Math.PI * 2;
            const style = {
              "--dx": `${Math.round(Math.cos(angle) * 160)}px`,
              "--dy": `${Math.round(Math.sin(angle) * 140)}px`,
            } as CSSProperties;
            return (
              <span
                key={index}
                className="animate-burst absolute left-1/2 top-1/2 text-4xl"
                style={{ ...style, animationDelay: `${index * 18}ms` }}
              >
                {["⭐", "🎉", "✨"][index % 3]}
              </span>
            );
          })}
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-900/45 p-6 backdrop-blur-sm">
          {/* Celebration (F5): every completion, including replays, gets confetti. */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {Array.from({ length: 18 }).map((_, index) => (
              <span
                key={index}
                className="animate-confetti absolute top-0 block h-3 w-3 rounded-sm"
                style={{
                  left: `${(index * 53) % 100}%`,
                  backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                  animationDelay: `${(index % 7) * 70}ms`,
                }}
              />
            ))}
          </div>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-complete-title"
            className="animate-pop w-full max-w-md rounded-[2rem] bg-white p-8 text-center shadow-2xl"
          >
            <p id="activity-complete-title" className="text-3xl font-extrabold text-slate-800">
              Well done!
            </p>
            <div className="mt-5 flex items-center justify-center gap-3 text-6xl" aria-label={`${result.stars} stars`}>
              {[1, 2, 3].map((star) => (
                <span
                  key={star}
                  className={`animate-pop ${star <= result.stars ? "" : "opacity-25 grayscale"}`}
                  style={{ animationDelay: `${star * 150}ms` }}
                  aria-hidden
                >
                  ⭐
                </span>
              ))}
            </div>
            <p className="mt-4 text-lg font-semibold text-slate-600">
              {result.correctCount} of {result.totalItems} on your own
            </p>
            <p className="mt-2 min-h-6 text-sm font-semibold" aria-live="polite">
              {saveState === "saving" && <span className="text-slate-400">Saving your stars…</span>}
              {saveState === "saved" && <span className="text-emerald-600">Stars saved</span>}
              {saveState === "queued" && (
                <span className="text-amber-600">
                  Saved on this tablet — stars add up when you are online
                </span>
              )}
              {saveState === "failed" && (
                <button
                  type="button"
                  onClick={() => {
                    void submitResult(result);
                  }}
                  className="text-rose-600 underline underline-offset-2"
                >
                  Could not save — try again
                </button>
              )}
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <button
                ref={replayRef}
                type="button"
                onClick={replay}
                className="min-h-20 rounded-3xl bg-amber-400 px-8 text-xl font-bold text-slate-900 shadow active:scale-95"
              >
                Play again
              </button>
              <button
                type="button"
                onClick={() => router.push("/home")}
                className="min-h-20 rounded-3xl bg-sky-600 px-8 text-xl font-bold text-white shadow active:scale-95"
              >
                All done
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
