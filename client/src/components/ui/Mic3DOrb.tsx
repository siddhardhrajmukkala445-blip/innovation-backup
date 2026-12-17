import { Mic, MicOff } from 'lucide-react';

interface Mic3DOrbProps {
  active?: boolean;
  size?: 'md' | 'lg';
  label?: string;
}

export function Mic3DOrb({ active = false, size = 'md', label }: Mic3DOrbProps) {
  const dimensions = size === 'lg' ? 'h-24 w-24' : 'h-20 w-20';
  const iconSize = size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';

  return (
    <div className="relative inline-flex flex-col items-center gap-2.5">
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className={`animate-sonar-ping absolute inset-0 rounded-full ${
            active ? 'bg-red-400/50' : 'bg-agri-400/45'
          }`}
        />
        <span
          aria-hidden="true"
          className={`absolute -inset-2 rounded-full border ${
            active ? 'border-red-300/80' : 'border-agri-300/80'
          }`}
        />
        <div
          className={`relative flex ${dimensions} items-center justify-center rounded-full text-white shadow-orb-3d transition-transform duration-200 group-hover:scale-105 group-active:scale-95 ${
            active
              ? 'bg-gradient-to-br from-red-400 via-red-600 to-red-800'
              : 'bg-gradient-to-br from-agri-400 via-agri-600 to-agri-800'
          }`}
        >
          {/* Specular 3D highlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-2 h-5 w-8 -rotate-12 rounded-full bg-white/35 blur-[1px]"
          />
          {active ? (
            <MicOff className={`relative z-10 ${iconSize}`} aria-hidden="true" />
          ) : (
            <Mic className={`relative z-10 ${iconSize}`} aria-hidden="true" />
          )}
        </div>
      </div>
      {label ? <span className="text-xs font-bold text-agri-900">{label}</span> : null}
    </div>
  );
}
