"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** How close to the bottom still counts as "at the newest message". */
const NEAR = 32;

/** Keeps a thread pinned to its newest content as it grows, easing down a
 *  little each frame instead of jumping. Scrolling up (wheel, touch, keys or
 *  dragging the scrollbar) lets go; coming back to the bottom, or calling
 *  follow(), takes hold again. `away` is true while let go and not at the
 *  bottom, for a "scroll to latest" control. Only our own scrolls run down,
 *  so a scroll that moves up is always the visitor's. */
export function useFollowScroll(
  scrollRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  active = true,
) {
  const following = useRef(true);
  const raf = useRef(0);
  const [away, setAway] = useState(false);

  const glide = useCallback(() => {
    if (raf.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      raf.current = 0;
      const el = scrollRef.current;
      if (!el || !following.current) return;
      const target = el.scrollHeight - el.clientHeight;
      const before = el.scrollTop;
      if (target - before <= 1) return;
      el.scrollTop = reduce ? target : before + Math.max(2, Math.ceil((target - before) * 0.2));
      /* Stop if the browser wouldn't move it (rounding at the very end). */
      if (el.scrollTop > before) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [scrollRef]);

  const follow = useCallback(() => {
    following.current = true;
    setAway(false);
    glide();
  }, [glide]);

  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!active || !el || !content) return;

    /* History opens at the bottom. */
    following.current = true;
    el.scrollTop = el.scrollHeight;
    let last = el.scrollTop;
    let dragging = false;
    let touchY = 0;

    const distance = () => el.scrollHeight - el.clientHeight - el.scrollTop;
    const sync = () => setAway(!following.current && distance() > NEAR);
    const letGo = () => {
      following.current = false;
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      sync();
    };

    const onScroll = () => {
      const up = el.scrollTop < last - 1;
      last = el.scrollTop;
      if (up && dragging) letGo();
      else if (!up && distance() <= NEAR) following.current = true;
      sync();
    };
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0 && el.scrollTop > 0) letGo();
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? touchY;
      /* A finger moving down scrolls the thread up. */
      if (y > touchY + 2 && el.scrollTop > 0) letGo();
      touchY = y;
    };
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowUp", "PageUp", "Home"].includes(e.key)) letGo();
    };
    const onPointerDown = () => {
      dragging = true;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const ro = new ResizeObserver(() => {
      if (following.current) glide();
      sync();
    });
    ro.observe(content);
    ro.observe(el);

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("keydown", onKey);
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [active, scrollRef, contentRef, glide]);

  return { away, follow };
}
