import { resetDbToSeed } from './storage';

export async function resetDemoData({ clearSessions = false } = {}) {
  resetDbToSeed(clearSessions);
  return {
    ok: true,
    data: { seeded: true },
    error: null,
  };
}
