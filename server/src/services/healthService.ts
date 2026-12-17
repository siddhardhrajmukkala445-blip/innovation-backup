import { getDatabaseStatus } from '../config/database';
import { getCapabilities } from '../config/demoMode';
import { env } from '../config/env';
import type { HealthStatusData } from '../types';

export function getHealthStatus(): HealthStatusData {
  const database = getDatabaseStatus();
  const { demoMode, capabilities } = getCapabilities(database.connected);

  return {
    status: 'ok',
    service: 'rythuvani-ai-server',
    version: '0.1.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    supportedLanguages: ['te', 'hi', 'ta', 'kn', 'en'],
    demoMode,
    database,
    capabilities,
  };
}
