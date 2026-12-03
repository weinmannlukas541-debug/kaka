import { useEffect, useRef, useState } from 'react';
import { Shield } from 'lucide-react';
import { FighterProfile } from '../engine/warTimeline';

interface CombatantPortraitProps {
  fighter: FighterProfile;
  eliminated: boolean;
}

export function CombatantPortrait({ fighter, eliminated }: CombatantPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = 192;
      canvas.width = size;
      canvas.height = size;

      ctx.clearRect(0, 0, size, size);
      const sx = fighter.crop.sx * img.naturalWidth;
      const sy = fighter.crop.sy * img.naturalHeight;
      const sw = fighter.crop.sw * img.naturalWidth;
      const sh = fighter.crop.sh * img.naturalHeight;

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

      if (eliminated) {
        ctx.fillStyle = 'rgba(11, 12, 14, 0.62)';
        ctx.fillRect(0, 0, size, size);
      }
    };
    img.onerror = () => {
      if (active) setFailed(true);
    };
    img.src = fighter.imageUrl;

    return () => {
      active = false;
    };
  }, [fighter, eliminated]);

  if (failed) {
    return (
      <div className="w-20 h-20 rounded-lg bg-[#1A1D23] border border-white/10 flex items-center justify-center shrink-0">
        <Shield className="w-7 h-7 text-neutral-500" />
      </div>
    );
  }

  return (
    <div
      className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 border"
      style={{ borderColor: eliminated ? 'rgba(255,255,255,0.12)' : fighter.color }}
    >
      <canvas
        ref={canvasRef}
        aria-label={fighter.name}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          eliminated ? 'grayscale opacity-50' : 'opacity-100'
        }`}
      />
    </div>
  );
}
