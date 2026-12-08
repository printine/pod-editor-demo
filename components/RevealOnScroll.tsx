"use client";

import { useEffect } from "react";

/**
 * Adds `is-visible` to each `[data-reveal]` element the first time it scrolls into view,
 * so its CSS entrance plays once. Elements already on screen when the page loads are
 * shown as they are. `reveal-ready` on <html> turns the hidden starting state on only
 * after this runs, so the content stays visible without JavaScript.
 */
export default function RevealOnScroll() {
  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const onScreen = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      return box.top < window.innerHeight && box.bottom > 0;
    };
    items.filter(onScreen).forEach(el => el.classList.add("is-visible"));

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.25 });
    items.filter(el => !el.classList.contains("is-visible")).forEach(el => observer.observe(el));
    document.documentElement.classList.add("reveal-ready");

    return () => observer.disconnect();
  }, []);

  return null;
}
