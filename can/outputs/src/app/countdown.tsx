"use client";

import { useEffect, useState } from "react";

export function Countdown({ deadline }: { deadline: string | null }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => setRemaining(Math.max(0, new Date(deadline).getTime() - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  if (!deadline || remaining === null) return <span>Deadline to be announced</span>;
  if (remaining === 0) return <span>Deadline reached</span>;
  const seconds = Math.floor(remaining / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return <span>{days}d {hours}h {minutes}m {seconds % 60}s remaining</span>;
}
