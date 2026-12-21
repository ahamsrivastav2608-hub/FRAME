"use client";

import { useEffect, useRef, useState } from "react";

const WORD = "FRAME";
const GLYPHS = "#%&@$?!<>/*+=XZQ7";

export default function Gate() {
  const [text, setText] = useState("#%&@$");
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  const reveal = useRef<() => void>(() => {});

  useEffect(() => {
    let solving = false;
    let step = 0;
    const timers: number[] = [];
    const random = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

    const tick = window.setInterval(() => {
      if (solving) step += 0.34;
      const solved = Math.floor(step);
      setText(WORD.split("").map((c, i) => (i < solved ? c : random())).join(""));
      if (solved >= WORD.length) window.clearInterval(tick);
    }, 60);

    const solve = () => {
      if (solving) return;
      solving = true;
      timers.push(window.setTimeout(() => {
        setOpen(true);
        window.dispatchEvent(new Event("gate-open"));
      }, 1500));
      timers.push(window.setTimeout(() => setGone(true), 2400));
    };
    reveal.current = solve;

    const events = ["wheel", "touchstart", "keydown"];
    events.forEach((name) => window.addEventListener(name, solve, { passive: true }));
    timers.push(window.setTimeout(solve, 4000)); // never trap the visitor

    return () => {
      window.clearInterval(tick);
      timers.forEach(window.clearTimeout);
      events.forEach((name) => window.removeEventListener(name, solve));
    };
  }, []);

  if (gone) return null;
  return (
    <div className={open ? "gate open" : "gate"} onClick={() => reveal.current()}>
      <span aria-label={WORD} onPointerEnter={() => reveal.current()}>{text}</span>
      <small>Hover, scroll or tap to enter</small>
    </div>
  );
}
