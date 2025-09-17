import React from "react";

interface TimerBadgeProps {
  timeRemainingLabel: string | null;
}

/**
 * Timer badge component that displays remaining game time on the playing card
 */
export default function TimerBadge({ timeRemainingLabel }: TimerBadgeProps) {
  if (!timeRemainingLabel) return null;

  return (
    <div className="absolute top-2 right-2 px-2 py-1 rounded bg-black/50 font-mono text-xs" aria-label="time remaining">
      {timeRemainingLabel}
    </div>
  );
}
