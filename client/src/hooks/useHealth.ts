import { useApp } from './useApp';

export function useHealth() {
  const { health, healthMeta, healthLoading, healthError, refreshHealth } = useApp();
  return { health, healthMeta, healthLoading, healthError, refreshHealth };
}
