import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-agri-200/80 bg-white/95 p-4 shadow-card-3d backdrop-blur-sm transition-all duration-200 sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}
