import React from "react";

export interface DiagnosticsData {
  angle: number;
  beta: number;
  gamma: number;
  tilt: number;
  filt: number;
  vel: number;
  dir: "neutral" | "forward" | "backward";
  status: "playing" | "correct" | "pass";
}

interface DiagnosticsOverlayProps {
  diag: DiagnosticsData;
}

/**
 * Diagnostics overlay component for development and debugging
 * Shows real-time sensor data and game state
 */
export default function DiagnosticsOverlay({ diag }: DiagnosticsOverlayProps) {
  return (
    <div className="fixed top-2 right-2 z-50 pointer-events-none">
      <div className="bg-black/50 text-white rounded px-2 py-1 font-mono text-[10px] leading-tight">
        <div>
          a:{Math.round(diag.angle)} b:{diag.beta.toFixed(1)} g:{diag.gamma.toFixed(1)}
        </div>
        <div>
          tilt:{diag.tilt.toFixed(1)} filt:{diag.filt.toFixed(1)} vel:{diag.vel.toFixed(0)}
        </div>
        <div>
          dir:{diag.dir} status:{diag.status}
        </div>
      </div>
    </div>
  );
}
