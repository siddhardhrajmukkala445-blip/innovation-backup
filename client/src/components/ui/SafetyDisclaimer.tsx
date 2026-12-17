import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

interface SafetyDisclaimerProps {
  message: string;
  children?: ReactNode;
  variant?: 'warning' | 'info';
}

export function SafetyDisclaimer({
  message,
  children,
  variant = 'warning',
}: SafetyDisclaimerProps) {
  const classes =
    variant === 'warning'
      ? 'border-amber-300 bg-amber-50/90 text-amber-950'
      : 'border-agri-200 bg-agri-50 text-agri-950';

  const iconColor = variant === 'warning' ? 'text-amber-700' : 'text-agri-700';

  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${classes}`}>
      <ShieldAlert className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-medium leading-relaxed">{message}</p>
        {children}
      </div>
    </div>
  );
}
