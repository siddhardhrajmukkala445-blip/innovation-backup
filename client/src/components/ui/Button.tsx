import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'light' | 'lightTint' | 'warmLight';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-agri-600 to-agri-800 text-white shadow-[0_4px_0_#193f1a,0_10px_20px_-6px_rgba(25,63,26,0.4)] hover:from-agri-500 hover:to-agri-700 active:translate-y-[2px] active:shadow-[0_2px_0_#193f1a] focus-visible:ring-agri-500',
  secondary:
    'bg-gradient-to-b from-earth-600 to-earth-800 text-white shadow-[0_4px_0_#3f2b1d,0_10px_20px_-6px_rgba(83,57,39,0.35)] hover:to-earth-700 active:translate-y-[2px] active:shadow-[0_2px_0_#3f2b1d] focus-visible:ring-earth-500',
  outline:
    'border-2 border-agri-600 bg-white text-agri-900 shadow-[0_3px_0_rgba(34,96,33,0.2),0_6px_14px_-6px_rgba(25,63,26,0.12)] hover:bg-agri-50 active:translate-y-[1px] focus-visible:ring-agri-500',
  ghost: 'text-agri-900 hover:bg-agri-100/90 focus-visible:ring-agri-500',
  light:
    'border border-agri-200 bg-white text-agri-950 shadow-[0_4px_0_rgba(25,63,26,0.25),0_10px_20px_-6px_rgba(12,34,13,0.35)] hover:bg-agri-50 active:translate-y-[2px] focus-visible:ring-white',
  lightTint:
    'border border-agri-200 bg-agri-100 text-agri-950 shadow-[0_4px_0_rgba(25,63,26,0.22),0_8px_18px_-6px_rgba(12,34,13,0.28)] hover:bg-agri-200 active:translate-y-[2px] focus-visible:ring-white',
  warmLight:
    'border border-harvest-500/50 bg-harvest-100 text-agri-950 shadow-[0_4px_0_rgba(118,80,47,0.28),0_8px_18px_-6px_rgba(12,34,13,0.28)] hover:bg-amber-200 active:translate-y-[2px] focus-visible:ring-harvest-500',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[42px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
