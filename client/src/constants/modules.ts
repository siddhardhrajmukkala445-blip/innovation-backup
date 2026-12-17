import {
  CloudSun,
  Droplets,
  Factory,
  Landmark,
  Mic,
  Stethoscope,
  Store,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleId } from '../types';

export interface ModuleConfig {
  id: ModuleId;
  path: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
}

export const MODULE_CONFIGS: ModuleConfig[] = [
  {
    id: 'voice-krishi',
    path: '/voice-krishi',
    icon: Mic,
    iconBg: 'bg-agri-100',
    iconColor: 'text-agri-700',
  },
  {
    id: 'jal-advisor',
    path: '/jal-advisor',
    icon: Droplets,
    iconBg: 'bg-sky-100',
    iconColor: 'text-sky-700',
  },
  {
    id: 'crop-doctor',
    path: '/crop-doctor',
    icon: Stethoscope,
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-700',
  },
  {
    id: 'weather-mitra',
    path: '/weather-mitra',
    icon: CloudSun,
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700',
  },
  {
    id: 'market-mitra',
    path: '/market-mitra',
    icon: Store,
    iconBg: 'bg-earth-100',
    iconColor: 'text-earth-700',
  },
  {
    id: 'scheme-mitra',
    path: '/scheme-mitra',
    icon: Landmark,
    iconBg: 'bg-lime-100',
    iconColor: 'text-lime-800',
  },
  {
    id: 'gram-udyam',
    path: '/gram-udyam',
    icon: Factory,
    iconBg: 'bg-orange-100',
    iconColor: 'text-orange-700',
  },
];

export function getModuleConfig(id: ModuleId): ModuleConfig {
  return MODULE_CONFIGS.find((item) => item.id === id) ?? MODULE_CONFIGS[0];
}
