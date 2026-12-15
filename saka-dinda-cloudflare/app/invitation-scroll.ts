// Motion is measured in CSS pixels per second, independently of display refresh.
const reducedMotion = "(prefers-reduced-motion: reduce)";

export function startPageScroll(rate: number, onStop: () => void) {
  const motion = window.matchMedia(reducedMotion);
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  const pointers = new Set<number>();
  let touching = false;
  let frame = 0;
  let previous = 0;
  let position = window.scrollY;
  let resumeAt = performance.now();
  const delay = () => {
    resumeAt = performance.now() + 3800;
    previous = 0;
  };
  function release(e: PointerEvent) {
    pointers.delete(e.pointerId);
    delay();
  }
  window.addEventListener("pointerdown", e => { pointers.add(e.pointerId); delay(); }, options);
  window.addEventListener("pointerup", release, options);
  window.addEventListener("pointercancel", release, options);
  // A native pan cancels the pointer before the user has lifted their finger.
  const touch = (e: TouchEvent) => { touching = e.touches.length > 0; delay(); };
  window.addEventListener("touchstart", touch, options);
  window.addEventListener("touchend", touch, options);
  window.addEventListener("touchcancel", touch, options);
  window.addEventListener("blur", () => { pointers.clear(); touching = false; delay(); }, options);
  window.addEventListener("wheel", delay, options);
  window.addEventListener("keydown", delay, options);
  window.addEventListener("focusout", delay, options);
  window.addEventListener("resize", delay, options);
  document.addEventListener("visibilitychange", delay, options);
  document.addEventListener("close", delay, { ...options, capture: true });

  function tick(now: number) {
    // Yield to native scrolling, including momentum, anchors and the scrollbar.
    const y = window.scrollY;
    if (Math.abs(y - position) > 1) {
      position = y;
      delay();
    }
    if (now >= resumeAt && !touching && !pointers.size && !document.hidden &&
        !document.activeElement?.closest("input, textarea, select, [contenteditable], dialog") &&
        !document.querySelector("dialog[open]")) {
      const bottom = document.documentElement.scrollHeight - window.innerHeight;
      if (y >= bottom - 1) {
        onStop();
        return;
      }
      if (!previous) position = y;
      const elapsed = previous ? Math.min(50, now - previous) / 1000 : 0;
      previous = now;
      const ramp = Math.min(1, (now - resumeAt) / 600);
      const speed = rate * Math.min(40, Math.max(27, window.innerHeight / 25));
      position = Math.min(bottom, position + elapsed * speed * ramp * (2 - ramp));
      window.scrollTo({ top: position, behavior: "instant" });
    }
    frame = requestAnimationFrame(tick);
  }
  // Only an explicit guest action starts motion. Respect a new system preference immediately.
  motion.addEventListener("change", e => { if (e.matches) onStop(); }, options);
  frame = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(frame); controller.abort(); };
}

// Scrub the existing CSS animation, keeping its exact phase at both ends of the loop.
export function enableReelDrag(reel: HTMLElement) {
  const track = reel.querySelector<HTMLElement>(".gallery-track")!;
  const run = track.querySelector<HTMLElement>(".gallery-run")!;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const motion = window.matchMedia(reducedMotion);
  let pointer: number | null = null;
  let animation: Animation | undefined;
  let duration = 0, width = 0;
  let origin = 0, lastX = 0, lastTime = 0, velocity = 0;
  let dragging = false;
  let coast = 0, timer = 0;

  function hold() {
    const active = track.getAnimations()[0];
    if (!active || motion.matches) return false;
    animation = active;
    duration = Number(active.effect?.getTiming().duration);
    width = run.getBoundingClientRect().width;
    if (!width || !duration) return false;
    cancelAnimationFrame(coast);
    clearTimeout(timer);
    reel.setAttribute("data-manual", "");
    return true;
  }
  function move(pixels: number) {
    if (!animation) return;
    const time = Number(animation.currentTime) + pixels * duration / width;
    animation.currentTime = ((time % duration) + duration) % duration;
  }
  function resume() {
    reel.removeAttribute("data-manual");
    animation = undefined;
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !hold()) return;
    pointer = e.pointerId;
    origin = lastX = e.clientX;
    lastTime = e.timeStamp;
    velocity = 0;
    dragging = false;
    (e.target as Element).setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (pointer !== e.pointerId) return;
    if (!dragging && Math.abs(e.clientX - origin) < 6) return;
    dragging = true;
    reel.setAttribute("data-dragging", "");
    const dx = e.clientX - lastX;
    move(dx);
    velocity = .45 * velocity + .55 * dx / Math.max(8, e.timeStamp - lastTime);
    lastTime = e.timeStamp;
    lastX = e.clientX;
  }
  function end(e: PointerEvent) {
    if (pointer !== e.pointerId) return;
    pointer = null;
    reel.removeAttribute("data-dragging");
    if (dragging && e.type === "pointerup" && e.timeStamp - lastTime < 90) {
      const initial = Math.max(-1.35, Math.min(1.35, velocity));
      const start = performance.now();
      let distance = 0;
      const settle = (now: number) => {
        const elapsed = Math.max(0, now - start);
        const next = initial * 115 * (1 - Math.exp(-elapsed / 115));
        move(next - distance);
        distance = next;
        if (elapsed < 550) coast = requestAnimationFrame(settle);
      };
      coast = requestAnimationFrame(settle);
    }
    timer = window.setTimeout(resume, dragging ? 2000 : 350);
  }
  function reset() {
    pointer = null;
    dragging = false;
    cancelAnimationFrame(coast);
    clearTimeout(timer);
    reel.removeAttribute("data-dragging");
    resume();
  }
  reel.addEventListener("pointerdown", down, options);
  reel.addEventListener("pointermove", drag, options);
  reel.addEventListener("pointerup", end, options);
  reel.addEventListener("pointercancel", end, options);
  reel.addEventListener("lostpointercapture", end, options);
  reel.addEventListener("click", e => {
    if (dragging && e.detail) { e.preventDefault(); e.stopPropagation(); }
  }, { ...options, capture: true });
  reel.addEventListener("wheel", e => {
    const dx = e.shiftKey ? e.deltaY : e.deltaX;
    if (e.ctrlKey || pointer !== null || !dx || (!e.shiftKey && Math.abs(dx) <= Math.abs(e.deltaY)) || !hold()) return;
    e.preventDefault();
    move(-dx * (e.deltaMode === 1 ? 16 : 1));
    timer = window.setTimeout(resume, 2000);
  }, { ...options, passive: false });
  motion.addEventListener("change", reset, options);
  window.addEventListener("blur", reset, options);
  return () => { reset(); controller.abort(); };
}

// Static copy only. The opening, forms, controls and guest data stay independent.
export function revealInvitationText(root: HTMLElement) {
  const motion = window.matchMedia(reducedMotion);
  if (motion.matches || !("IntersectionObserver" in window)) return;

  const blocks = root.querySelectorAll<HTMLElement>([
    ".section > :is(.eyebrow, h2, .ornament, .intro, .greeting, .couple-prayer, .couple-and)",
    ".section-content > :is(.eyebrow, h2, .ornament, p, .closing-date, .closing-quote)",
    ".verse-arabic, .verse-translation, .identity-copy > *",
    ".event-date, .countdown-caption, .countdown, .event-list article, .venue > :is(h3, p)",
    ".story-timeline article > div > *, .gallery-hint, .guestbook > h3, .gift-thanks",
  ].join(", "));

  const observer = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const block = entry.target as HTMLElement;
      observer.unobserve(block);
      // Stagger only items entering together. Never queue long delays on a fast flick.
      block.style.setProperty("--entrance-delay", Math.min(order++, 3) * 85 + "ms");
      block.dataset.entrance = "shown";
    }
  }, { rootMargin: "0px 0px -78px 0px" });

  blocks.forEach(block => {
    block.dataset.entrance = "waiting";
    observer.observe(block);
  });

  function clear() {
    observer.disconnect();
    motion.removeEventListener("change", clear);
    blocks.forEach(block => {
      delete block.dataset.entrance;
      block.style.removeProperty("--entrance-delay");
    });
  }
  motion.addEventListener("change", clear);
  return clear;
}
