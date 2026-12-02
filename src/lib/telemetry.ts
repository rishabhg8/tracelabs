import type { TelemetryEvent } from '../types';
import { getAssessmentById, saveAssessment } from './storage';

type EventPayload = Omit<TelemetryEvent, 't'>;

const pendingEvents = new Map<string, TelemetryEvent[]>();
const startTimes = new Map<string, number>();
let flushIntervalId: number | null = null;

function ensureFlushTimer(): void {
  if (flushIntervalId !== null || typeof window === 'undefined') {
    return;
  }
  flushIntervalId = window.setInterval(() => {
    void flushAll();
  }, 5000);
}

export function registerSessionStartTime(
  assessmentId: string,
  startedAt: number,
): void {
  startTimes.set(assessmentId, startedAt);
}

export function log(assessmentId: string, event: EventPayload): void {
  const startedAt = startTimes.get(assessmentId) ?? Date.now();
  const t = Math.max(0, Date.now() - startedAt);
  const fullEvent: TelemetryEvent = {
    ...event,
    t,
  };
  const queue = pendingEvents.get(assessmentId) ?? [];
  queue.push(fullEvent);
  pendingEvents.set(assessmentId, queue);
  ensureFlushTimer();
}

export async function flush(assessmentId: string): Promise<TelemetryEvent[]> {
  const queue = pendingEvents.get(assessmentId);
  if (!queue || queue.length === 0) {
    const existing = await getAssessmentById(assessmentId);
    return existing ? existing.events : [];
  }
  const toFlush = [...queue];
  pendingEvents.set(assessmentId, []);

  const current = await getAssessmentById(assessmentId);
  if (!current) {
    return toFlush;
  }
  const mergedEvents = [...current.events, ...toFlush];
  await saveAssessment({
    ...current,
    events: mergedEvents,
  });
  return mergedEvents;
}

export async function flushAll(): Promise<void> {
  const ids = Array.from(pendingEvents.keys());
  for (const id of ids) {
    const queue = pendingEvents.get(id);
    if (queue && queue.length > 0) {
      await flush(id);
    }
  }
}

export function clearPendingTelemetry(assessmentId?: string): void {
  if (assessmentId) {
    pendingEvents.delete(assessmentId);
    startTimes.delete(assessmentId);
  } else {
    pendingEvents.clear();
    startTimes.clear();
  }
}
