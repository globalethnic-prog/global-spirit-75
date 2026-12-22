import React from "react";

import type { AppLang } from "../lib/i18n";

interface AnalogVuMeterProps {
  label: string;
  level: number; // 0..1
  lang?: AppLang;
}

export const AnalogVuMeter: React.FC<AnalogVuMeterProps> = ({ label, level, lang = "el" }) => {
  const clamped = Math.max(0, Math.min(1, level));
  // Needle swings from -42 deg (quiet) to +42 deg (peak)
  const angle = -42 + clamped * 84;
  const isOver = clamped > 0.82;

  return (
    <div
      className="vu-glass relative rounded-md border border-black/30 px-2.5 pt-2 pb-1.5 select-none overflow-hidden"
      aria-label={lang === "en" ? `Volume level meter ${label}` : `Ένδειξη έντασης ${label}`}
    >
      <svg viewBox="0 0 120 68" className="w-full h-14 overflow-visible" aria-hidden="true">
        {/* Scale arc */}
        <path
          d="M 14 54 A 52 52 0 0 1 86 24"
          fill="none"
          stroke="var(--vu-ink)"
          strokeWidth="1.4"
          strokeOpacity="0.65"
        />
        {/* Red danger zone arc */}
        <path
          d="M 86 24 A 52 52 0 0 1 106 54"
          fill="none"
          stroke="var(--vu-danger)"
          strokeWidth="3.2"
          strokeOpacity="0.88"
        />

        {/* Tick marks */}
        {[
          { deg: -42, txt: "-20" },
          { deg: -26, txt: "-10" },
          { deg: -10, txt: "-5" },
          { deg: 6, txt: "0" },
          { deg: 22, txt: "+3" },
          { deg: 38, txt: "+5" },
        ].map((tick) => {
          const rad = ((tick.deg - 90) * Math.PI) / 180;
          const x1 = 60 + 44 * Math.cos(rad);
          const y1 = 64 + 44 * Math.sin(rad);
          const x2 = 60 + 50 * Math.cos(rad);
          const y2 = 64 + 50 * Math.sin(rad);
          const tx = 60 + 36 * Math.cos(rad);
          const ty = 64 + 36 * Math.sin(rad);
          return (
            <g key={tick.txt}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={tick.deg > 10 ? "var(--vu-danger)" : "var(--vu-ink)"}
                strokeWidth="1.4"
                strokeOpacity="0.85"
              />
              <text
                x={tx}
                y={ty}
                textAnchor="middle"
                fontSize="6.5"
                fontFamily="IBM Plex Mono, monospace"
                fill={tick.deg > 10 ? "var(--vu-danger)" : "var(--vu-ink)"}
                opacity="0.85"
              >
                {tick.txt}
              </text>
            </g>
          );
        })}

        {/* Label inside dial */}
        <text
          x="60"
          y="48"
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fontFamily="Oswald, sans-serif"
          letterSpacing="1.5"
          fill="var(--vu-ink)"
          opacity="0.72"
        >
          VU
        </text>

        {/* Moving Needle */}
        <g
          style={{
            transform: `rotate(${angle}deg)`,
            transformOrigin: "60px 64px",
            transition: "transform 75ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <line
            x1="60"
            y1="64"
            x2="60"
            y2="12"
            stroke={isOver ? "var(--vu-danger)" : "var(--needle)"}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </g>

        {/* Pivot cap */}
        <circle cx="60" cy="64" r="5" fill="#1c1612" />
        <circle cx="60" cy="64" r="2" fill="var(--vu-bg)" opacity="0.7" />
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono tracking-wider mt-0.5 text-[var(--vu-ink)] opacity-75">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(clamped * 100)}%</span>
      </div>
    </div>
  );
};
