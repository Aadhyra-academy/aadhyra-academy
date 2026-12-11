import type React from "react";

const pendingRaf = new WeakMap<HTMLElement, number>();

export function handleTiltMove(e: React.MouseEvent<HTMLElement>) {
  if (typeof window !== "undefined" && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return;
  }
  const el = e.currentTarget;
  const clientX = e.clientX;
  const clientY = e.clientY;

  const existing = pendingRaf.get(el);
  if (existing !== undefined) {
    cancelAnimationFrame(existing);
  }

  const rafId = requestAnimationFrame(() => {
    pendingRaf.delete(el);
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const x = px / rect.width - 0.5;
    const y = py / rect.height - 0.5;
    el.style.setProperty("--spot-x", `${px.toFixed(0)}px`);
    el.style.setProperty("--spot-y", `${py.toFixed(0)}px`);
    el.style.transform = `perspective(1000px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translate3d(0, -4px, 0)`;
  });
  pendingRaf.set(el, rafId);
}

export function handleTiltLeave(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  const existing = pendingRaf.get(el);
  if (existing !== undefined) {
    cancelAnimationFrame(existing);
    pendingRaf.delete(el);
  }
  el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)";
}
