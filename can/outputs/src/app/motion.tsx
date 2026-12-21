"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Gate from "./gate";
import Scene from "./scene";
import "./extra.css";

export default function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = Array.from(
      document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main p")
    ).filter((el) => !el.closest("form"));

    const animations: Animation[] = [];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const index = items.indexOf(entry.target as HTMLElement);
        const animation = animations[index];
        animation?.play();
      });
    });

    items.forEach((el) => {
      const animation = el.animate(
        [
          { clipPath: "inset(0 0 100% 0)", translate: "0 60px" },
          { clipPath: "inset(-10% 0 -10% 0)", translate: "0 0" },
        ],
        { duration: 900, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" }
      );
      animation.pause();
      animations.push(animation);
    });

    // Start reveals after the intro lifts.
    const start = () => items.forEach((el) => observer.observe(el));
    if (document.querySelector(".gate")) window.addEventListener("gate-open", start, { once: true });
    else start();

    return () => {
      window.removeEventListener("gate-open", start);
      observer.disconnect();
      animations.forEach((a) => a.cancel());
    };
  }, [pathname]);

  // Cursor glow and magnetic buttons (mouse only).
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const glow = document.querySelector<HTMLElement>(".glow");

    const move = (e: PointerEvent) => {
      if (glow) {
        glow.style.opacity = "1";
        glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      }
      document.querySelectorAll<HTMLElement>("main button, main a").forEach((el) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        const near = Math.hypot(x, y) < 90;
        el.style.transform = near ? `translate(${x * 0.2}px, ${y * 0.3}px) scale(1.05)` : "";
      });
    };

    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <>
      <div className="glow" aria-hidden="true" />
      <Scene />
      <Gate />
      <div className="progress" aria-hidden="true" />
    </>
  );
}