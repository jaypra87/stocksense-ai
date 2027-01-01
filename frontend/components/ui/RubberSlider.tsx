"use client";

import { useRef } from "react";

import { SPRING, prefersReducedMotion, rubber } from "@/lib/motion";

const THUMB = 24;

// A slider whose track stretches when dragged past either end, and snaps back
// when let go. A native range input sits invisibly on top and does the actual
// work, so keyboard, touch and screen readers behave as usual.
export function RubberSlider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  valueText,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  valueText?: string;
  disabled?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const held = useRef(false);
  const fraction = Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
  const at = `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${fraction})`;

  function stretch(by: number, transition: string) {
    if (!track.current || !thumb.current) return;
    const width = track.current.offsetWidth || 1;
    track.current.style.transition = transition;
    thumb.current.style.transition = transition;
    track.current.style.transformOrigin = by < 0 ? "right" : "left";
    track.current.style.transform = by
      ? `scale(${1 + Math.abs(by) / width}, ${1 - Math.abs(by) / 120})`
      : "";
    thumb.current.style.translate = by ? `${by}px` : "";
  }

  function onPointerMove(e: React.PointerEvent<HTMLInputElement>) {
    if (!held.current || prefersReducedMotion()) return;
    const box = e.currentTarget.getBoundingClientRect();
    const past =
      e.clientX > box.right
        ? e.clientX - box.right
        : e.clientX < box.left
          ? e.clientX - box.left
          : 0;
    stretch(rubber(past, 36), "none");
  }
  function release() {
    if (!held.current) return;
    held.current = false;
    // The origin stays where it was, so the track springs back to that side.
    if (!track.current || !thumb.current) return;
    const spring = `transform 0.5s ${SPRING}, translate 0.5s ${SPRING}`;
    track.current.style.transition = spring;
    thumb.current.style.transition = spring;
    track.current.style.transform = "";
    thumb.current.style.translate = "";
  }

  return (
    <div className={`relative flex h-10 items-center ${disabled ? "opacity-40" : ""}`}>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => (held.current = true)}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        className="range-input peer absolute inset-0 z-10 m-0 h-full w-full cursor-grab touch-none appearance-none opacity-0 active:cursor-grabbing disabled:cursor-not-allowed"
      />
      <div ref={track} aria-hidden className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-accent" style={{ width: at }} />
      </div>
      <span
        ref={thumb}
        aria-hidden
        className="absolute -ml-3 h-6 w-6 rounded-full border-[5px] border-accent bg-card shadow-md outline-offset-2 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ring"
        style={{ left: at }}
      />
    </div>
  );
}
