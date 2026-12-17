"use client";

const BULBS = [
  { cx: 30, cy: 14, color: "#FF4D6D", glow: "rgba(255, 77, 109, 0.85)", delay: "0s" },
  { cx: 90, cy: 23, color: "#FFD166", glow: "rgba(255, 209, 102, 0.85)", delay: "0.4s" },
  { cx: 150, cy: 17, color: "#34D399", glow: "rgba(52, 211, 153, 0.85)", delay: "0.9s" },
  { cx: 210, cy: 24, color: "#60A5FA", glow: "rgba(96, 165, 250, 0.85)", delay: "0.2s" },
  { cx: 270, cy: 15, color: "#FF4D6D", glow: "rgba(255, 77, 109, 0.85)", delay: "1.1s" },
  { cx: 330, cy: 23, color: "#FFD166", glow: "rgba(255, 209, 102, 0.85)", delay: "0.6s" },
  { cx: 390, cy: 16, color: "#34D399", glow: "rgba(52, 211, 153, 0.85)", delay: "1.4s" },
  { cx: 450, cy: 24, color: "#F472B6", glow: "rgba(244, 114, 182, 0.85)", delay: "0.3s" },
  { cx: 510, cy: 15, color: "#FFD166", glow: "rgba(255, 209, 102, 0.85)", delay: "0.8s" },
  { cx: 570, cy: 23, color: "#FF4D6D", glow: "rgba(255, 77, 109, 0.85)", delay: "1.2s" },
  { cx: 630, cy: 16, color: "#60A5FA", glow: "rgba(96, 165, 250, 0.85)", delay: "0.5s" },
  { cx: 690, cy: 23, color: "#34D399", glow: "rgba(52, 211, 153, 0.85)", delay: "1.0s" },
  { cx: 750, cy: 15, color: "#FFD166", glow: "rgba(255, 209, 102, 0.85)", delay: "0.1s" },
];

const SNOWFLAKES = [
  { left: "4%", size: 10, duration: "11s", delay: "0s", opacity: 0.45 },
  { left: "11%", size: 7, duration: "15s", delay: "-4s", opacity: 0.35 },
  { left: "19%", size: 13, duration: "13s", delay: "-8s", opacity: 0.4 },
  { left: "27%", size: 8, duration: "17s", delay: "-2s", opacity: 0.3 },
  { left: "36%", size: 11, duration: "12s", delay: "-6s", opacity: 0.42 },
  { left: "45%", size: 6, duration: "16s", delay: "-10s", opacity: 0.32 },
  { left: "54%", size: 12, duration: "14s", delay: "-3s", opacity: 0.4 },
  { left: "63%", size: 8, duration: "18s", delay: "-11s", opacity: 0.3 },
  { left: "72%", size: 14, duration: "12.5s", delay: "-5s", opacity: 0.42 },
  { left: "80%", size: 7, duration: "15.5s", delay: "-9s", opacity: 0.35 },
  { left: "88%", size: 11, duration: "13.5s", delay: "-1s", opacity: 0.4 },
  { left: "95%", size: 9, duration: "16.5s", delay: "-7s", opacity: 0.35 },
];

export function ChristmasDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Gentle drifting snowfall */}
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="animate-snow-fall absolute -top-6 select-none text-white"
          style={{
            left: flake.left,
            fontSize: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
          }}
        >
          ❄
        </span>
      ))}

      {/* Subtle warm golden Christmas tree bokeh orbs */}
      <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#9E1B32]/25 blur-3xl" />
      <div className="absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-[#E6B85C]/18 blur-3xl" />
    </div>
  );
}

export function ChristmasStringLights() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative w-full overflow-hidden">
      <svg
        viewBox="0 0 780 34"
        preserveAspectRatio="none"
        className="h-7 w-full sm:h-8"
        fill="none"
      >
        {/* Evergreen garland wire */}
        <path
          d="M0 8 Q 90 26 180 10 T 360 12 T 540 11 T 780 10"
          stroke="#1E5138"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M0 8 Q 90 26 180 10 T 360 12 T 540 11 T 780 10"
          stroke="#0A1E15"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        {BULBS.map((b, i) => (
          <g key={i}>
            <rect x={b.cx - 3} y={b.cy - 6} width="6" height="5" rx="1.5" fill="#1E5138" />
            <ellipse
              cx={b.cx}
              cy={b.cy + 3}
              rx="4.8"
              ry="6.8"
              fill={b.color}
              className="animate-bulb-twinkle"
              style={{
                animationDelay: b.delay,
                filter: `drop-shadow(0 0 6px ${b.glow})`,
              }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function HollyAccent({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 28"
      className={`h-5 w-9 shrink-0 ${className}`}
      fill="none"
    >
      <path
        d="M22 15C16 9 8 10 3 14C8 17 10 22 18 20L22 15Z"
        fill="#1F6F4A"
        stroke="#4ADE80"
        strokeWidth="0.9"
        strokeOpacity="0.55"
      />
      <path
        d="M26 15C32 9 40 10 45 14C40 17 38 22 30 20L26 15Z"
        fill="#1F6F4A"
        stroke="#4ADE80"
        strokeWidth="0.9"
        strokeOpacity="0.55"
      />
      <circle cx="24" cy="14" r="3.4" fill="#DC2626" />
      <circle cx="20.5" cy="17.5" r="3" fill="#EF4444" />
      <circle cx="27.5" cy="17.5" r="3" fill="#B91C1C" />
      <circle cx="23.2" cy="13" r="0.9" fill="#FEE2E2" />
    </svg>
  );
}
