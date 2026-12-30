"use client";

import { useEffect } from "react";

/**
 * Writes --hero-p (0 at the top of the page, 1 once the hero is mostly
 * scrolled past) onto #hero. The CSS uses it to fade in a blurred copy of the
 * painting, so the bottom of the hero softens as the next section arrives.
 * Skipped entirely for reduced motion; the static bottom fade still applies.
 */
export function HeroScroll() {
  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const span = hero.offsetHeight * 0.75;
      const p = Math.min(1, Math.max(0, window.scrollY / span));
      hero.style.setProperty("--hero-p", p.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
