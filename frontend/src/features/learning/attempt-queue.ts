/**
 * Offline-safe submission of attempts (doc 11 S-51, FR-LEARN offline queue).
 *
 * Every finished lesson/game is written to localStorage first, then sent. Sending is
 * idempotent on the backend (client_attempt_id), so a retry after a lost response never
 * creates a duplicate. Network errors, 5xx and 429 keep the attempt for later; a 400/404/409
 * means the server will never accept it (too old, content unpublished...) and it is dropped.
 */
import { api } from '@/services/api/client';
import { toApiError } from '@/services/api/errors';

import type { AttemptPayload, AttemptResult } from './types';

const PREFIX = 'aikids.attemptQueue.';
const MAX_QUEUE = 200;

type Listener = () => void;
const listeners = new Set<Listener>();
const flushing = new Map<string, Promise<Map<string, AttemptResult>>>();

function read(childId: string): AttemptPayload[] {
  try {
    const raw = localStorage.getItem(PREFIX + childId);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as AttemptPayload[]) : [];
  } catch {
    return [];
  }
}

function write(childId: string, queue: AttemptPayload[]) {
  try {
    if (queue.length) localStorage.setItem(PREFIX + childId, JSON.stringify(queue));
    else localStorage.removeItem(PREFIX + childId);
  } catch {
    // Storage full or disabled: nothing more we can do offline.
  }
  listeners.forEach((listener) => listener());
}

export const attemptQueue = {
  pending(childId: string): number {
    return read(childId).length;
  },

  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  enqueue(childId: string, payload: AttemptPayload) {
    const queue = read(childId).filter((p) => p.client_attempt_id !== payload.client_attempt_id);
    queue.push(payload);
    write(childId, queue.slice(-MAX_QUEUE));
  },

  /** Send queued attempts in order. Resolves with the results that were accepted. */
  flush(childId: string): Promise<Map<string, AttemptResult>> {
    const running = flushing.get(childId);
    if (running) return running;
    const job = (async () => {
      const accepted = new Map<string, AttemptResult>();
      for (const payload of read(childId)) {
        try {
          const response = await api.post<AttemptResult>('/child/attempts', payload);
          accepted.set(payload.client_attempt_id, response.data);
          write(
            childId,
            read(childId).filter((p) => p.client_attempt_id !== payload.client_attempt_id),
          );
        } catch (error) {
          const { status } = toApiError(error);
          if (status === 400 || status === 404 || status === 409) {
            console.warn('Attempt rejected by the server, dropped', payload.client_attempt_id);
            write(
              childId,
              read(childId).filter((p) => p.client_attempt_id !== payload.client_attempt_id),
            );
            continue;
          }
          break; // offline, server error, rate limit or session ended: retry later
        }
      }
      return accepted;
    })().finally(() => flushing.delete(childId));
    flushing.set(childId, job);
    return job;
  },

  /** Save then try to send one attempt. Null when it stays queued (offline). */
  async submit(childId: string, payload: AttemptPayload): Promise<AttemptResult | null> {
    this.enqueue(childId, payload);
    // A flush already running started before this attempt was queued: let it finish first.
    await flushing.get(childId)?.catch(() => undefined);
    const accepted = await this.flush(childId);
    return accepted.get(payload.client_attempt_id) ?? null;
  },
};
