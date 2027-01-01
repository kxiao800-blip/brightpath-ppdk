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
import { queueResult, raiseLocalBest, syncStateOf, type SyncState } from "@/lib/offline/queue";
import { loadListedActivity, syncNow, syncPendingResults, uploadResult } from "@/lib/offline/sync";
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
  type StudentSession,
} from "@/lib/session/student-session";
import { Hand, Icon, PlayIcon, Star, type IconName } from "../../../components/icons";
import LibraryBackdrop from "../../../components/library-backdrop";
import MorphButton from "../../../components/morph-button";
import PathProgress from "../../../components/path-progress";
import Scenery from "../../../components/scenery";
import { BackButton, PageLoading } from "../../../components/student-header";
import Swatch from "../../../components/swatch";
import { useLive } from "../../../components/sync-status";
 
registerBuiltInEngines();
 
/** How long a right answer stays on screen before the next question. */
const CELEBRATE_MS = 1300;
const SPARKS = Array.from({ length: 5 }, (_, index) => {
  const angle = (index / 5 - 0.25) * Math.PI * 2;
  return { "--dx": `${Math.round(Math.cos(angle) * 120)}px`, "--dy": `${Math.round(Math.sin(angle) * 100)}px` };
});
const PETALS = ["#f3c766", "#8fb9a0", "#93b7c4"];
 
/** The first line of help, in words an adult can read out loud. */
const TASK: Record<string, { icon: IconName; text: string; hint: string }> = {
  image: { icon: "COGNITIVE", text: "Look, then tap the match", hint: "Look at the big picture" },
  listen: { icon: "speaker", text: "Listen, then tap", hint: "Listen again, then choose" },
  count: { icon: "NUMERACY", text: "Count, then tap the number", hint: "Count the pictures again" },
  swatch: { icon: "COGNITIVE", text: "Find the same colour", hint: "Look at the big colour" },
  puzzle: { icon: "COGNITIVE", text: "Put the picture together", hint: "Look where this piece fits" },
};
 
const SAVE_LOOK: Record<SyncState, { icon: IconName; text: string; className: string }> = {
  Synced: { icon: "cloudCheck", text: "Synced. Your stars are saved.", className: "text-leaf-deep" },
  "Pending Sync": {
    icon: "cloudWait",
    text: "Pending Sync. Your stars are safe on this tablet.",
    className: "text-soft",
  },
  "Sync Failed": {
    icon: "cloudAlert",
    text: "Sync Failed. Please show your teacher.",
    className: "text-clay",
  },
};
 
/**
 * Activity player (T4.3): a generic shell driven entirely by the engine
 * contract. It never names an engine — the engine supplies the view model,
 * evaluates taps and scores the run, so new engines reuse this page as-is.
 */
export default function ActivityPlayerPage() {
  const router = useRouter();
  const params = useParams<{ assignmentId: string }>();
  const assignmentId = params.assignmentId;
 
  const [student, setStudent] = useState<StudentSession["student"] | null>(null);
  const [content, setContent] = useState<EngineContent | null>(null);
  const [runner, setRunner] = useState<EngineRunner | null>(null);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<EngineFeedback | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  /** Set only when this browser cannot store the run and the upload failed. */
  const [lost, setLost] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  /** The answered question, kept on screen while its right answer is praised. */
  const [held, setHeld] = useState<EngineView | null>(null);
 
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
    setStudent(session.student);
 
    let cancelled = false;
    void (async () => {
      let payload = session.token ? await loadListedActivity(assignmentId, session.token) : null;
      if (cancelled) return;
 
      if (session.token && !payload) {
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
            void cacheActivityContent(payload).catch(() => undefined);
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
        setLost(true);
        return;
      }
      // One UUID per completion: retries reuse it, so the server dedupes and
      // the append-only log never grows a second row for the same run.
      if (!resultId.current) resultId.current = crypto.randomUUID();
      const run = {
        id: resultId.current,
        assignmentId,
        activityRevision: content.revision,
        correctCount: summary.correctCount,
        totalItems: summary.totalItems,
        durationMs: Math.max(0, Date.now() - startedAt.current),
        completedAt: new Date().toISOString(),
      };
 
      // Durable first: the run is stored on the tablet even if the network
      // dies mid-upload, and a closed app keeps it for later (T7.2/T7.3).
      let stored = false;
      try {
        stored = await queueResult(run);
        await raiseLocalBest(assignmentId, summary.stars);
      } catch {
        // Storage blocked: fall back to one direct upload below.
      }
 
      if (stored) {
        setSavedId(run.id);
        const immediate = session.token && navigator.onLine ? run.id : undefined;
        const outcome = await syncPendingResults(immediate).catch(() => null);
        if (outcome?.status === "unbound") {
          clearStoredSession();
          router.replace("/");
        }
        return;
      }
 
      const response = session.token
        ? await uploadResult(session.token, run, "ONLINE").catch(() => null)
        : null;
      if (response?.ok) setSavedId(run.id);
      else setLost(true);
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
      if (!runner || result || held) return;
      unlockAudio();
      hasInteracted.current = true;
      stopSpeech();
      const before = runner.view();
      const turn = runner.answer(answer);
      setRunner(turn.runner);
      setChosenId(chosen);
 
      setFeedback(turn.feedback);
      if (timer.current !== null) window.clearTimeout(timer.current);
 
      if (turn.feedback.outcome !== "correct") {
        playWrong();
        timer.current = window.setTimeout(() => {
          setFeedback(null);
          setChosenId(null);
        }, 900);
        return;
      }
 
      playCorrect();
      const summary = turn.finished ? turn.runner.summarize() : null;
      if (summary) {
        resultId.current = null;
        void submitResult(summary);
      }
      // A puzzle piece simply lands; a whole question is worth a pause.
      const shown = answeredView(before, answer);
      if (shown) setHeld(shown);
      timer.current = window.setTimeout(
        () => {
          setHeld(null);
          setFeedback(null);
          setChosenId(null);
          if (summary) {
            setResult(summary);
            playCheer();
          }
        },
        shown ? CELEBRATE_MS : 500,
      );
    },
    [held, result, runner, submitResult],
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
    setSavedId(null);
    setLost(false);
    setHeld(null);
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
    if (!viewModel || held || result || status !== "ready") return;
    if (viewModel.promptMode !== "listen" || !hasInteracted.current) return;
    const key = `${viewModel.progress.index}:${viewModel.promptEn ?? ""}`;
    if (spokenQuestion.current === key) return;
    const handle = window.setTimeout(() => {
      spokenQuestion.current = key;
      void speakPrompt(viewModel);
    }, 420);
    return () => window.clearTimeout(handle);
  }, [status, held, result, viewModel, speakPrompt]);
 
  useEffect(() => {
    // Create the audio graph while the questions load. On gesture-gated
    // tablets the answer handler also resumes a suspended context.
    unlockAudio();
    prepareSpeech();
  }, []);
 
  useEffect(() => () => stopSpeech(), []);
 
  // Switch-access / keyboard users: land on the first option of each question.
  const questionKey = held ? null : viewModel?.progress.index;
  useEffect(() => {
    if (status !== "ready" || result || questionKey == null) return;
    firstOptionRef.current?.focus({ preventScroll: true });
  }, [status, result, questionKey]);
 
  const saveState = useLive(
    async () => (savedId ? await syncStateOf(savedId) : null),
    savedId ?? "",
  );
 
  useEffect(() => {
    if (result) replayRef.current?.focus();
  }, [result]);
 
  if (status === "loading") return <PageLoading />;
 
  if (status === "error" || !runner || !student) {
    return (
      <main className="bp-page flex items-center justify-center p-6">
        <div className="bp-card flex max-w-xl flex-col items-center gap-6 p-10 text-center">
          <Icon name="tablet" className="h-20 w-20 text-lake" />
          <p className="text-2xl font-semibold">{message}</p>
          <MorphButton onClick={() => router.push("/home/activities")}>
            Back to my activities
          </MorphButton>
        </div>
      </main>
    );
  }
 
  const view = held ?? viewModel ?? runner.view();
  const { index, total } = view.progress;
  const praised = feedback?.outcome === "correct";
  const hintLevel = held ? 0 : view.hintLevel;
  const task = TASK[view.kind === "puzzle-board" ? "puzzle" : (view.promptMode ?? "image")];
 
  return (
    <main className="bp-page bp-player flex flex-col gap-4 px-4 py-4 sm:px-8 sm:py-6">
      <LibraryBackdrop quiet />
      <p className="sr-only" role="status" aria-live="polite">
        {result
          ? "Activity complete"
          : feedback
            ? praised
              ? "Correct"
              : "Not quite. Try again."
            : `Question ${index} of ${total}`}
      </p>
 
      {!result && (
        <>
          <header className="mx-auto flex w-full max-w-5xl items-center gap-5">
            <BackButton href="/home/activities" />
            <PathProgress
              done={held ? index : index - 1}
              total={total}
              avatar={student.avatar}
              photoUrl={student.photoUrl}
            />
          </header>
 
          {/* One line says what to do. It turns into help or praise in place, so
              the eye always knows where to look and nothing on the page jumps. */}
          <p
            key={praised ? "praise" : `hint-${hintLevel}`}
            className={`bp-instruction mx-auto flex min-h-16 items-center gap-3 rounded-full px-8 text-center text-xl font-semibold ${
              praised ? "bg-leaf text-white" : hintLevel > 0 ? "bg-sun" : "bg-white text-lake-deep"
            }`}
          >
            <Icon name={praised ? "check" : hintLevel > 0 ? "bulb" : task.icon} className="h-7 w-7" />
            {praised
              ? "Great!"
              : hintLevel === 0
                ? task.text
                : hintLevel === 1
                  ? task.hint
                  : "Let’s do this one together"}
          </p>
 
          {view.kind === "puzzle-board" && view.puzzle ? (
            <PuzzleBoard
              view={view.puzzle}
              hintLevel={hintLevel}
              chosenPieceId={chosenId}
              feedbackOutcome={feedback?.outcome ?? null}
              disabled={Boolean(result || held)}
              onPlace={placePiece}
            />
          ) : (
            <div
              key={index}
              className="bp-question mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 sm:gap-8"
            >
              {/* The question: a picture, a colour, objects to count or a sound. */}
              <section
                className={`bp-card bp-prompt relative mx-auto flex min-h-52 w-full max-w-xl items-center justify-center p-6 sm:min-h-60 ${
                  hintLevel === 1 ? "bp-hint" : ""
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
                      className="bp-press bp-breathe flex h-40 w-40 items-center justify-center rounded-full bg-lake text-white [--edge:var(--color-lake-deep)] sm:h-44 sm:w-44"
                    >
                      <Icon name="speaker" className="h-24 w-24" />
                    </button>
                    {(speechNotice || view.promptEn?.includes(" ")) && (
                      <p className="max-w-sm text-center text-xl font-semibold">{view.promptEn}</p>
                    )}
                    {speechNotice && (
                      <p className="max-w-xs text-center text-base text-soft" aria-live="polite">
                        {speechNotice}
                      </p>
                    )}
                  </div>
                ) : view.promptMode === "count" ? (
                  <div
                    className="bp-count flex w-full max-w-md flex-wrap items-center justify-center gap-3"
                    role="img"
                    aria-label={`${view.promptCount ?? 0} objects to count`}
                  >
                    {view.promptImageUrl &&
                      Array.from({ length: view.promptCount ?? 0 }).map((_, item) => (
                        <NextImage
                          key={item}
                          src={view.promptImageUrl as string}
                          alt=""
                          width={96}
                          height={96}
                          unoptimized
                          priority
                          style={{ "--i": item * 140 } as CSSProperties}
                          className="bp-pop h-16 w-16 object-contain sm:h-20 sm:w-20"
                        />
                      ))}
                  </div>
                ) : view.promptMode === "swatch" && view.promptSwatch ? (
                  <span role="img" aria-label={view.promptSwatch.name}>
                    <Swatch swatch={view.promptSwatch} className="h-44 w-44 sm:h-48 sm:w-48" />
                  </span>
                ) : view.promptImageUrl && view.promptEn?.endsWith("?") ? (
                  <div className="bp-task-card">
                    <NextImage src={view.promptImageUrl} alt="" width={240} height={240} unoptimized priority />
                    <p>{view.promptEn}</p>
                  </div>
                ) : view.promptImageUrl ? (
                  <NextImage
                    src={view.promptImageUrl}
                    alt={view.promptEn ?? "Find the matching picture"}
                    width={240}
                    height={240}
                    unoptimized
                    priority
                    className="h-44 w-44 object-contain sm:h-52 sm:w-52"
                  />
                ) : (
                  <span className="text-5xl font-bold sm:text-6xl">{view.promptEn}</span>
                )}
 
                {view.promptMode !== "listen" && view.promptEn && (
                  <SpeakButton label="Hear the word" onClick={() => void speakOption(view.promptEn)} />
                )}
              </section>
 
              {/* The answers. */}
              <section
                aria-label="Answers"
                className={`bp-answers grid gap-4 sm:gap-6 ${
                  view.options.length === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"
                }`}
              >
                {view.options.map((option, position) => {
                  const isChosen = chosenId === option.id;
                  const right = isChosen && praised;
                  const wrong = isChosen && feedback?.outcome === "incorrect";
                  const hinted = hintLevel >= 2 && view.hintedOptionId === option.id;
                  // Help by making the other answers quieter, never by adding noise.
                  const faded = (praised && !isChosen) || (hintLevel >= 2 && !hinted);
 
                  return (
                    <div
                      key={option.id}
                      style={{ "--i": position } as CSSProperties}
                      className={`relative ${option.speechText ? "bp-has-speech" : ""} transition-[opacity,transform] duration-300 ${
                        faded ? "opacity-35" : ""
                      } ${right ? "z-10 scale-105" : ""} ${feedback || hintLevel ? "" : "bp-nudge"}`}
                    >
                      <button
                        ref={position === 0 ? firstOptionRef : undefined}
                        type="button"
                        onClick={() => choose(option.id)}
                        aria-label={option.ariaLabel}
                        className={`bp-press flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-[2rem] border-[6px] bg-white p-4 sm:min-h-52 ${
                          right
                            ? "border-leaf"
                            : wrong
                              ? "bp-sway border-line bg-mist"
                              : hinted
                                ? "bp-hint border-white"
                                : "border-white"
                        }`}
                      >
                        {option.swatch ? (
                          <>
                            <Swatch swatch={option.swatch} className="h-28 w-28 sm:h-32 sm:w-32" />
                            <span className="text-xl font-semibold capitalize" aria-hidden>
                              {option.label}
                            </span>
                          </>
                        ) : option.imageUrl ? (
                          <NextImage
                            src={option.imageUrl}
                            alt=""
                            width={144}
                            height={144}
                            unoptimized
                            className="h-28 w-28 object-contain sm:h-36 sm:w-36"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className={`max-w-full break-words text-center font-bold ${
                              (option.label ?? "").length <= 2
                                ? "text-7xl sm:text-8xl"
                                : (option.label ?? "").length > 6 ? "text-lg sm:text-2xl" : "text-2xl sm:text-4xl"
                            }`}
                          >
                            {option.label}
                          </span>
                        )}
                      </button>
 
                      {option.speechText && !right && (
                        <SpeakButton
                          label={`Hear ${option.speechText}`}
                          onClick={() => void speakOption(option.speechText)}
                        />
                      )}
 
                      {right && (
                        <span className="pointer-events-none absolute inset-0" aria-hidden>
                          <span className="bp-pop absolute -right-3 -top-3 flex h-16 w-16 items-center justify-center rounded-full bg-leaf text-white">
                            <Icon name="check" className="h-11 w-11" />
                          </span>
                          {SPARKS.map((spark, key) => (
                            <span
                              key={key}
                              className="bp-spark absolute left-1/2 top-1/2"
                              style={spark as CSSProperties}
                            >
                              <Star className="h-8 w-8" />
                            </span>
                          ))}
                        </span>
                      )}
 
                      {hinted && (
                        <Hand className="bp-hand pointer-events-none absolute -bottom-6 right-2 h-20 w-20" />
                      )}
                    </div>
                  );
                })}
              </section>
            </div>
          )}
        </>
      )}
 
      {result && (
        <div className="bp-overlay bp-completion fixed inset-0 z-20 flex items-center justify-center overflow-y-auto p-4">
          <Scenery />
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {Array.from({ length: 6 }).map((_, petal) => (
              <span
                key={petal}
                className="bp-petal absolute top-0 h-5 w-5 rounded-full rounded-tl-none"
                style={
                  {
                    left: `${(petal * 17 + 6) % 100}%`,
                    backgroundColor: PETALS[petal % PETALS.length],
                    "--i": petal,
                  } as CSSProperties
                }
              />
            ))}
          </div>
 
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-complete-title"
            className="bp-card bp-dialog relative my-auto flex w-full max-w-lg flex-col items-center gap-5 p-6 text-center sm:p-9"
          >
            <h1 id="activity-complete-title" className="max-w-full break-words text-3xl font-bold sm:text-4xl">
              Well done, {student.displayName}!
            </h1>
            <div
              className="flex items-end justify-center gap-2"
              role="img"
              aria-label={`${result.stars} of 3 stars`}
            >
              {[1, 2, 3].map((star) => (
                <span
                  key={star}
                  className={`bp-pop ${star === 2 ? "pb-5" : ""}`}
                  style={{ "--i": star * 260 } as CSSProperties}
                >
                  <Star on={star <= result.stars} className={star === 2 ? "h-24 w-24 sm:h-32 sm:w-32" : "h-16 w-16 sm:h-24 sm:w-24"} />
                </span>
              ))}
            </div>
 
            <div className="min-h-12" aria-live="polite">
              {lost ? (
                <button
                  type="button"
                  onClick={() => {
                    setLost(false);
                    void submitResult(result);
                  }}
                  className="bp-btn bp-btn-danger"
                >
                  <Icon name="again" /> Not saved yet. Try again
                </button>
              ) : saveState ? (
                <p
                  className={`flex items-center justify-center gap-2 text-base font-medium ${SAVE_LOOK[saveState].className}`}
                >
                  <Icon name={SAVE_LOOK[saveState].icon} className="h-7 w-7" />
                  {SAVE_LOOK[saveState].text}
                  {saveState === "Sync Failed" && (
                    <button
                      type="button"
                      onClick={() => void syncNow().catch(() => undefined)}
                      className="bp-btn"
                    >
                      Try again
                    </button>
                  )}
                </p>
              ) : (
                <p className="text-base text-soft">Saving your stars…</p>
              )}
            </div>
 
            <div className="flex w-full flex-col gap-4 sm:flex-row-reverse">
              <button
                ref={replayRef}
                type="button"
                onClick={() => router.push("/home/activities")}
                className="bp-press flex min-h-20 flex-1 items-center justify-center gap-3 rounded-full bg-sun text-2xl font-semibold [--edge:var(--color-sun-deep)]"
              >
                <PlayIcon className="h-7 w-7" /> Next
              </button>
              <button
                type="button"
                onClick={replay}
                className="bp-press flex min-h-20 flex-1 items-center justify-center gap-3 rounded-full bg-lake-wash text-2xl font-semibold text-lake-deep [--edge:#b3cbc8]"
              >
                <Icon name="again" className="h-8 w-8" /> Again
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
 
function SpeakButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute right-2 top-2 flex h-16 w-16 items-center justify-center rounded-full bg-lake-wash text-lake transition-transform active:scale-90"
    >
      <Icon name="speaker" className="h-8 w-8" />
    </button>
  );
}
 
/**
 * The question exactly as it was answered: a choice stays as it is, a puzzle
 * shows its last piece in place. Null while a puzzle still has pieces left.
 */
function answeredView(before: EngineView, answer: EngineAnswer): EngineView | null {
  if (!before.puzzle) return before;
  const pieces = before.puzzle.pieces.filter((piece) => piece.id !== answer.optionId);
  if (pieces.length > 0) return null;
  return {
    ...before,
    puzzle: {
      ...before.puzzle,
      pieces,
      slots: before.puzzle.slots.map((slot) =>
        slot.index === answer.slotIndex ? { ...slot, pieceId: answer.optionId } : slot,
      ),
    },
  };
}
