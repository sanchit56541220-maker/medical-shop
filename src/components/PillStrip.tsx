import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface PillStripProps {
  compact?: boolean;
}

export function PillStrip({ compact = false }: PillStripProps) {
  const [popped, setPopped] = useState<boolean[]>(() => Array(9).fill(false));
  const poppedCount = popped.filter(Boolean).length;

  const toggle = (index: number) => {
    setPopped((prev) => prev.map((val, i) => (i === index ? !val : val)));
  };

  const reset = () => setPopped(Array(9).fill(false));

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <div
        className={`blister-tray rounded-3xl grid grid-cols-3 ${
          compact ? 'gap-3 p-4' : 'gap-4 p-6'
        }`}
        role="group"
        aria-label="Interactive medicine blister strip"
      >
        {popped.map((isPopped, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => toggle(idx)}
            aria-pressed={isPopped}
            aria-label={isPopped ? `Restore capsule ${idx + 1}` : `Pop capsule ${idx + 1}`}
            className={`${
              compact ? 'w-14 h-14' : 'w-[68px] h-[68px] sm:w-[74px] sm:h-[74px]'
            } rounded-full border-4 border-white/70 cursor-pointer ${
              isPopped ? 'pill-popped' : 'pill-dome'
            }`}
          />
        ))}
      </div>
      <div className="h-6 flex items-center gap-3 text-xs text-[#b5d6c7]">
        <span className="tabular-nums">
          {9 - poppedCount} of 9 remaining
        </span>
        {poppedCount > 0 && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-white/90 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Refill
          </button>
        )}
      </div>
    </div>
  );
}
