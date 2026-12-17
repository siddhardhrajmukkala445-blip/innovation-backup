import type { ReactNode } from 'react';

type BadgeVariant = 'live' | 'demo' | 'neutral' | 'warning' | 'error';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  live: 'bg-agri-100 text-agri-800 border-agri-300',
  demo: 'bg-harvest-100 text-earth-900 border-harvest-500/40',
  neutral: 'bg-slate-100 text-slate-700 border-slate-300',
  warning: 'bg-amber-100 text-amber-900 border-amber-300',
  error: 'bg-red-100 text-red-800 border-red-300',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
