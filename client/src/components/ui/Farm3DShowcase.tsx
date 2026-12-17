import { CloudSun, Droplets, Mic, Sprout, Store } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

export function Farm3DShowcase() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 10, y: px * 12 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="agri-perspective relative mx-auto flex h-72 w-full max-w-sm select-none items-center justify-center sm:h-80"
      aria-hidden="true"
    >
      {/* Ambient 3D Aura */}
      <div className="pointer-events-none absolute h-56 w-56 rounded-full bg-harvest-500/20 blur-3xl" />

      {/* Interactive 3D Stage */}
      <div
        className="agri-preserve-3d relative flex h-64 w-64 items-center justify-center transition-transform duration-300 ease-out"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        {/* Isometric Layered Agricultural Plot */}
        <div className="agri-iso-plane relative h-44 w-44 rounded-3xl border border-agri-300/80 bg-gradient-to-br from-agri-400 via-agri-600 to-agri-800 shadow-[18px_22px_36px_rgba(12,34,13,0.45)]">
          {/* Soil 3D side extrusion thickness */}
          <div
            className="absolute inset-x-0 -bottom-4 h-4 origin-top rounded-b-2xl bg-earth-700"
            style={{ transform: 'rotateX(-90deg)' }}
          />
          <div
            className="absolute -right-4 inset-y-0 w-4 origin-left rounded-r-2xl bg-earth-800"
            style={{ transform: 'rotateY(90deg)' }}
          />

          {/* Terraced Crop Furrow Grid */}
          <div className="grid h-full w-full grid-cols-3 gap-2 p-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className={`rounded-xl border border-white/25 ${
                  idx % 2 === 0 ? 'bg-agri-400/55' : 'bg-agri-300/40'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Floating 3D Module Badges */}
        <div
          className="animate-float-3d absolute -left-2 top-6 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3 py-2 text-xs font-bold text-agri-950 shadow-elevated backdrop-blur"
          style={{ transform: 'translateZ(42px)' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-agri-100 text-agri-700">
            <Mic className="h-4 w-4" />
          </span>
          <span>VoiceKrishi</span>
        </div>

        <div
          className="animate-float-slow absolute -right-2 top-4 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3 py-2 text-xs font-bold text-amber-900 shadow-elevated backdrop-blur"
          style={{ transform: 'translateZ(56px)' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <CloudSun className="h-4 w-4" />
          </span>
          <span>WeatherMitra</span>
        </div>

        <div
          className="animate-float-slow absolute -left-3 bottom-7 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3 py-2 text-xs font-bold text-sky-900 shadow-elevated backdrop-blur"
          style={{ transform: 'translateZ(48px)' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <Droplets className="h-4 w-4" />
          </span>
          <span>JalAdvisor</span>
        </div>

        <div
          className="animate-float-3d absolute -right-1 bottom-5 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3 py-2 text-xs font-bold text-emerald-950 shadow-elevated backdrop-blur"
          style={{ transform: 'translateZ(38px)' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Sprout className="h-4 w-4" />
          </span>
          <span>CropDoctor</span>
        </div>

        {/* Center Floating 3D Sprout Medallion */}
        <div
          className="animate-float-3d flex h-16 w-16 items-center justify-center rounded-2xl border border-white/80 bg-gradient-to-br from-white to-agri-100 text-agri-700 shadow-elevated"
          style={{ transform: 'translateZ(68px)' }}
        >
          <Store className="sr-only" />
          <Sprout className="h-8 w-8 text-agri-700" />
        </div>
      </div>
    </div>
  );
}
