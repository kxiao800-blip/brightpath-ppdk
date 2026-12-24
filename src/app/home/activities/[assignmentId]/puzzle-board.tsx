"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { EnginePuzzleView } from "@/engines/types";
import { Icon } from "../../../components/icons";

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
  const [drag, setDrag] = useState<{
    pieceId: string;
    x: number;
    y: number;
    slot: number | null;
  } | null>(null);
  const dragStart = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    setSelected(null);
    setDrag(null);
    dragStart.current = null;
  }, [view.imageUrl, view.pieces.length]);

  function slotAt(x: number, y: number) {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-puzzle-slot]");
    return target ? Number(target.dataset.puzzleSlot) : null;
  }

  function beginDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (disabled || event.button !== 0 || !event.isPrimary || dragStart.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    moved.current = false;
  }

  function movePiece(pieceId: string, event: React.PointerEvent<HTMLButtonElement>) {
    const start = dragStart.current;
    if (!start || event.pointerId !== start.pointerId || disabled) return;
    const { clientX: x, clientY: y } = event;
    if (!moved.current && Math.hypot(x - start.x, y - start.y) < DRAG_THRESHOLD) return;
    moved.current = true;
    setDrag({ pieceId, x, y, slot: slotAt(x, y) });
  }

  function endDrag(pieceId: string, event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerId !== dragStart.current?.pointerId) return;
    dragStart.current = null;
    setDrag(null);
    if (!moved.current || disabled || event.type !== "pointerup") return;
    const slot = slotAt(event.clientX, event.clientY);
    if (slot !== null) {
      setSelected(null);
      onPlace(pieceId, slot);
    }
  }

  function dropOnSlot(slotIndex: number) {
    if (disabled || !selected) return;
    setSelected(null);
    onPlace(selected, slotIndex);
  }

  const draggedPiece = drag ? view.pieces.find((piece) => piece.id === drag.pieceId) : undefined;

  return (
    <div className="bp-puzzle mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6 lg:flex-row lg:gap-10">
      <div className="bp-card w-full max-w-lg p-3">
        <div
          className={`grid gap-1 rounded-3xl bg-lake-wash p-1 ${hintLevel === 1 ? "bp-hint" : ""}`}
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
                data-hovered={(drag?.slot === slot.index && !slot.pieceId) || undefined}
                onClick={() => dropOnSlot(slot.index)}
                aria-label={
                  slot.pieceId ? `Piece in spot ${slot.index + 1}` : `Empty spot ${slot.index + 1}`
                }
                className={`relative overflow-hidden rounded-xl ${
                  slot.pieceId
                    ? ""
                    : selected || drag
                      ? "border-4 border-dashed border-lake bg-white"
                      : "border-4 border-dashed border-[#a9cdd4] bg-white/60"
                } ${hinted ? "bp-hint z-10" : ""}`}
              >
                {slot.pieceId ? (
                  <span
                    className="bp-place absolute inset-0"
                    style={cropStyle(view.imageUrl, view.rows, view.cols, slot.index)}
                  />
                ) : (
                  <span
                    className="absolute inset-0 opacity-15"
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
        className="flex max-w-lg flex-wrap items-center justify-center gap-4 lg:max-w-72"
        role="group"
        aria-label="Puzzle pieces"
      >
        {view.pieces.length === 0 ? (
          <Icon name="check" className="bp-pop h-24 w-24 text-leaf" />
        ) : (
          view.pieces.map((piece) => {
            const isSelected = selected === piece.id;
            const isWrong = chosenPieceId === piece.id && feedbackOutcome === "incorrect";
            const isHinted = view.hintedPieceId === piece.id && hintLevel >= 2;
            return (
              <button
                key={piece.id}
                type="button"
                onPointerDown={beginDrag}
                onPointerMove={(event) => movePiece(piece.id, event)}
                onPointerUp={(event) => endDrag(piece.id, event)}
                onPointerCancel={(event) => endDrag(piece.id, event)}
                onLostPointerCapture={(event) => endDrag(piece.id, event)}
                onClick={(event) => {
                  // Pointer capture also delivers a click after a drag. Keep keyboard clicks.
                  if (disabled || (event.detail > 0 && moved.current)) return;
                  setSelected((current) => (current === piece.id ? null : piece.id));
                }}
                aria-label={piece.ariaLabel}
                aria-pressed={isSelected}
                className={`relative h-24 w-24 touch-none overflow-hidden rounded-2xl border-4 border-white bg-white transition-transform sm:h-28 sm:w-28 ${
                  isSelected ? "scale-110 ring-[6px] ring-lake" : ""
                } ${isWrong ? "bp-sway" : ""} ${isHinted && !isSelected ? "bp-hint" : ""} ${drag?.pieceId === piece.id ? "opacity-40" : ""}`}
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

      {drag && draggedPiece && (
        <span
          className="pointer-events-none fixed left-0 top-0 z-30 h-24 w-24 rounded-2xl border-4 border-white shadow-xl"
          style={{
            transform: `translate3d(${drag.x - 48}px, ${drag.y - 48}px, 0)`,
            ...cropStyle(view.imageUrl, view.rows, view.cols, draggedPiece.homeSlot),
          }}
          aria-hidden
        />
      )}
    </div>
  );
}
