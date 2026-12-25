import { useEffect, useRef, useState } from 'react';

interface BrandLogoProps {
  onSecretTrigger: () => void;
  compact?: boolean;
}

const HOLD_DURATION_MS = 3500;
const TRIPLE_CLICK_WINDOW_MS = 750;
export const BAMS_LOGO_SRC = './assets/aistudio/LOGO_bams_cbceaf9a.png';

export function BrandLogo({ onSecretTrigger, compact = false }: BrandLogoProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const clickTimesRef = useRef<number[]>([]);
  const triggeredDuringHoldRef = useRef(false);

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => {
    return () => clearHold();
  }, []);

  const handlePointerDown = () => {
    triggeredDuringHoldRef.current = false;
    holdStartRef.current = Date.now();
    clearHold();

    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);

      if (ratio >= 1 && !triggeredDuringHoldRef.current) {
        triggeredDuringHoldRef.current = true;
        clearHold();
        onSecretTrigger();
      }
    }, 50);
  };

  const handlePointerUpOrLeave = () => {
    clearHold();
  };

  const handleClick = () => {
    if (triggeredDuringHoldRef.current) {
      triggeredDuringHoldRef.current = false;
      return;
    }
    const now = Date.now();
    clickTimesRef.current = clickTimesRef.current.filter(
      (t) => now - t <= TRIPLE_CLICK_WINDOW_MS
    );
    clickTimesRef.current.push(now);

    if (clickTimesRef.current.length >= 3) {
      clickTimesRef.current = [];
      onSecretTrigger();
    }
  };

  const ringRadius = 22;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - holdProgress);

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUpOrLeave}
      onPointerLeave={handlePointerUpOrLeave}
      onPointerCancel={handlePointerUpOrLeave}
      onClick={handleClick}
      className="group relative flex items-center gap-3 text-left select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] rounded-lg cursor-pointer"
      title="ETS BAM SERVICES"
    >
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        {holdProgress > 0.04 && (
          <svg
            className="pointer-events-none absolute inset-0 -rotate-90"
            width="48"
            height="48"
            viewBox="0 0 48 48"
          >
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              stroke="rgba(245, 158, 11, 0.28)"
              strokeWidth="2.5"
              fill="none"
            />
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        )}
        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white p-[1.5px] shadow-sm ring-2 ring-[#E6A800] transition-transform duration-150 group-active:scale-95">
          {!imgFailed ? (
            <img
              src={BAMS_LOGO_SRC}
              alt="Logo ETS BAM SERVICES"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full rounded-full object-contain"
              draggable={false}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full bg-[#0014E6] font-display text-sm font-bold text-white">
              B
            </div>
          )}
        </div>
      </div>

      {!compact && (
        <div className="min-w-0">
          <div className="font-display truncate text-sm font-bold tracking-tight text-white">
            ETS BAM SERVICES
          </div>
          <div className="truncate text-[11px] font-medium text-[#FFD152]">
            Boutique · Agence de voyage
          </div>
        </div>
      )}
    </button>
  );
}
