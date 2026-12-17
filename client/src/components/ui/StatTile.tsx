import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from './Card';

interface StatTileProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  badge?: ReactNode;
  action?: ReactNode;
}

export function StatTile({ title, value, subtitle, icon: Icon, badge, action }: StatTileProps) {
  return (
    <Card className="group flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-agri-300 hover:shadow-elevated">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-agri-100 text-agri-700 shadow-sm transition-transform duration-200 group-hover:scale-110">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>{title}</span>
          </div>
          {badge}
        </div>
        <p className="mt-2.5 text-lg font-bold text-slate-900">{value}</p>
        {subtitle ? <p className="mt-1 text-xs leading-relaxed text-slate-600">{subtitle}</p> : null}
      </div>
      {action ? <div className="mt-3 pt-2">{action}</div> : null}
    </Card>
  );
}
