"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { EnginePuzzleView } from "@/engines/types";

/**
 * Generic puzzle-board renderer (engine ④). It only knows the view model:
 * a picture, a grid of slots and a tray of pieces. The engine decides which
 * piece belongs where and how hints escalate, so this component can serve any
 * future jigsaw-style engine unchanged.
 *
 * Children can either drag a piece onto a slot or tap a piece and then tap a
 * slot — the second path is what switch-access and keyboard users get.
 */

interface PuzzleBoardProps {
  view: EnginePuzzleView;
  hintLevel: number;
  chosenPieceId: string | null;
  feedbackOutcome: "correct" | "incorrect" | null;
  disabled: boolean;
  onPlace: (pieceId: string, slotIndex: number) => void;
}

/** Crop one cell of the source picture into a CSS background. */
function cropStyle(imageUrl: string, rows: number, cols: number, slot: number): CSSProperties {
  const col = slot % cols;
  const row = Math.floor(slot / cols);
  return {
    backgroundImage: `url(${imageUrl})`,
    backgroundSize: `${cols * 100}% ${rows * 100}%`,
    backgroundPosition: `${cols <= 1 ? 0 : (col / (cols - 1)) * 100}% ${
      rows <= 1 ? 0 : (row / (rows - 1)) * 100
    }%`,
    backgroundRepeat: "no-repeat",
  };
}

const DRAG_THRESHOLD = 10;

export function PuzzleBoard({
  view,
  hintLevel,
  chosenPieceId,
  feedbackOutcome,
  disabled,
  onPlace,
}: PuzzleBoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ pieceId: string; x: number; y: number } | null>(null);
  const dragStart = useRef<{ pieceId: string; x: number; y: number } | null>(null);
  const moved = useRef(false);
  const dropHandled = useRef(false);

  // A new question (or a replay) starts with nothing selected.
  useEffect(() => {
    setSelected(null);
    setDrag(null);
    dragStart.current = null;
    moved.current = false;
  }, [view.imageUrl, view.pieces.length]);

  useEffect(() => {
    if (!drag) return;

    const move = (event: PointerEvent) => {
      const start = dragStart.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_THRESHOLD) {
        moved.current = true;
      }
      setDrag({ pieceId: drag.pieceId, x: event.clientX, y: event.clientY });
    };

    const up = (event: PointerEvent) => {
      const start = dragStart.current;
      if (start && moved.current) {
        const element = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
        const slot = element?.closest("[data-puzzle-slot]") as HTMLElement | null;
        if (slot) {
          dropHandled.current = true;
          onPlace(start.pieceId, Number(slot.dataset.puzzleSlot));
        }
      }
      setDrag(null);
      dragStart.current = null;
      moved.current = false;
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [drag, onPlace]);

  const beginDrag = useCallback(
    (pieceId: string, event: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      event.preventDefault();
      dragStart.current = { pieceId, x: event.clientX, y: event.clientY };
      moved.current = false;
      setSelected(pieceId);
      setDrag({ pieceId, x: event.clientX, y: event.clientY });
    },
    [disabled],
  );

  const selectPiece = useCallback(
    (pieceId: string) => {
      if (disabled) return;
      if (dropHandled.current) {
        dropHandled.current = false;
        return;
      }
      setSelected((current) => (current === pieceId ? null : pieceId));
    },
    [disabled],
  );

  const dropOnSlot = useCallback(
    (slotIndex: number) => {
      if (disabled) return;
      if (dropHandled.current) {
        dropHandled.current = false;
        return;
      }
      if (!selected) return;
      setSelected(null);
      onPlace(selected, slotIndex);
    },
    [disabled, onPlace, selected],
  );

  const draggedPiece = drag ? view.pieces.find((piece) => piece.id === drag.pieceId) : undefined;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="mx-auto w-full max-w-lg rounded-[2rem] bg-white p-3 shadow-xl shadow-sky-900/10">
        <div
          className={`grid gap-1 rounded-[1.5rem] bg-sky-50 p-1 transition ${
            hintLevel === 1 ? "ring-8 ring-amber-300 ring-offset-4" : ""
          }`}
          style={{
            gridTemplateColumns: `repeat(${view.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${view.rows}, minmax(0, 1fr))`,
            aspectRatio: `${view.cols} / ${view.rows}`,
          }}
          role="group"
          aria-label="Puzzle board"
        >
          {view.slots.map((slot) => {
            const hinted = view.hintedSlot === slot.index;
            return (
              <button
                key={slot.index}
                type="button"
                data-puzzle-slot={slot.index}
                onClick={() => dropOnSlot(slot.index)}
                aria-label={
                  slot.pieceId ? `Piece in spot ${slot.index + 1}` : `Empty spot ${slot.index + 1}`
                }
                className={`relative overflow-hidden rounded-xl transition active:scale-95 ${
                  slot.pieceId ? "shadow-inner" : "border-2 border-dashed border-sky-200"
                } ${hinted ? "animate-glow ring-8 ring-amber-400" : ""}`}
              >
                {slot.pieceId ? (
                  <span
                    className="absolute inset-0"
                    style={cropStyle(view.imageUrl, view.rows, view.cols, slot.index)}
                  />
                ) : (
                  <span
                    className="absolute inset-0 opacity-10"
                    style={cropStyle(view.imageUrl, view.rows, view.cols, slot.index)}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-3 md:gap-4"
        role="group"
        aria-label="Puzzle pieces"
      >
        {view.pieces.length === 0 ? (
          <p className="text-xl font-bold text-emerald-600">Picture complete!</p>
        ) : (
          view.pieces.map((piece) => {
            const isSelected = selected === piece.id;
            const isWrong = chosenPieceId === piece.id && feedbackOutcome === "incorrect";
            const isHinted = view.hintedPieceId === piece.id && hintLevel >= 2;
            return (
              <button
                key={piece.id}
                type="button"
                onPointerDown={(event) => beginDrag(piece.id, event)}
                onClick={() => selectPiece(piece.id)}
                aria-label={piece.ariaLabel}
                aria-pressed={isSelected}
                className={`relative h-24 w-24 overflow-hidden rounded-2xl bg-white p-0 shadow-lg shadow-sky-900/15 transition active:scale-95 md:h-28 md:w-28 ${
                  isSelected ? "ring-8 ring-sky-400" : ""
                } ${isWrong ? "animate-wiggle ring-8 ring-rose-300" : ""} ${
                  isHinted && !isSelected ? "animate-glow ring-8 ring-amber-400" : ""
                } ${drag?.pieceId === piece.id ? "opacity-40" : ""}`}
              >
                <span
                  className="absolute inset-0"
                  style={cropStyle(view.imageUrl, view.rows, view.cols, piece.homeSlot)}
                />
              </button>
            );
          })
        )}
      </div>

      {view.pieces.length > 0 && (
        <p className="text-center text-base font-semibold text-slate-500">
          Drag a piece to its place — or tap a piece, then tap a spot
        </p>
      )}

      {drag && draggedPiece && (
        <span
          className="pointer-events-none fixed z-30 h-24 w-24 rounded-2xl shadow-2xl ring-4 ring-white/70"
          style={{
            left: drag.x - 48,
            top: drag.y - 48,
            ...cropStyle(view.imageUrl, view.rows, view.cols, draggedPiece.homeSlot),
          }}
          aria-hidden
        />
      )}
    </div>
  );
}
