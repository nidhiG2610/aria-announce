import { Politeness, AnnounceOptions } from './types';

interface RegionElements {
  polite: HTMLElement;
  assertive: HTMLElement;
}

interface QueueEntry {
  message: string;
  politeness: Politeness;
  delay: number;
}

const DEFAULT_DELAY = 100;
const DEFAULT_DEDUPE_MS = 500;
const MAX_DELAY = 10_000;
const MAX_DEDUPE_MS = 60_000;
const MAX_QUEUE_SIZE = 50;
const MAX_RECENT_MESSAGES = 200;
const MAX_MESSAGE_LENGTH = 10_000;
const VALID_POLITENESS = new Set<string>(['polite', 'assertive']);

let regions: RegionElements | null = null;
const recentMessages = new Map<string, number>();
const queue: QueueEntry[] = [];
let processing = false;

function createRegion(politeness: Politeness): HTMLElement {
  const el = document.createElement('div');
  // role="status"/"alert" is the fallback for screen readers that don't fully honour aria-live
  // (older JAWS, TalkBack, Narrator). aria-live is the primary signal for modern SRs.
  el.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
  el.setAttribute('aria-live', politeness);
  el.setAttribute('aria-atomic', 'true');
  // Visually hidden — use explicit assignment for broadest browser compatibility
  el.style.position = 'absolute';
  el.style.width = '1px';
  el.style.height = '1px';
  el.style.padding = '0';
  el.style.margin = '-1px';
  el.style.overflow = 'hidden';
  el.style.clip = 'rect(0,0,0,0)';
  el.style.whiteSpace = 'nowrap';
  el.style.border = '0';
  const target = document.body ?? document.documentElement;
  target.appendChild(el);
  return el;
}

function ensureRegions(): RegionElements {
  if (!regions) {
    regions = {
      polite: createRegion('polite'),
      assertive: createRegion('assertive'),
    };
  }
  return regions;
}

function isDuplicate(message: string, dedupeMs: number): boolean {
  const now = Date.now();
  const last = recentMessages.get(message);
  if (last !== undefined && now - last < dedupeMs) return true;

  // Evict oldest entry if map is at capacity to prevent unbounded growth
  if (recentMessages.size >= MAX_RECENT_MESSAGES) {
    const oldestKey = recentMessages.keys().next().value;
    if (oldestKey !== undefined) recentMessages.delete(oldestKey);
  }

  recentMessages.set(message, now);
  return false;
}

function renderMessage(message: string, politeness: Politeness): void {
  const r = ensureRegions();
  const el = r[politeness];
  // Clear first, then re-set — forces screen readers to re-announce even if text is the same
  el.textContent = '';
  // Use setTimeout(0) to ensure the DOM clear is flushed before setting the new message
  setTimeout(() => {
    el.textContent = message;
  }, 0);
}

async function processQueue(): Promise<void> {
  if (processing || queue.length === 0) return;
  processing = true;

  while (queue.length > 0) {
    const entry = queue.shift()!;
    await new Promise<void>((resolve) => {
      setTimeout(() => {
        renderMessage(entry.message, entry.politeness);
        resolve();
      }, entry.delay);
    });
  }

  processing = false;
}

export function announce(message: string, options: AnnounceOptions = {}): void {
  if (typeof document === 'undefined') return; // SSR guard

  const {
    politeness = 'polite',
    delay = DEFAULT_DELAY,
    dedupeMs = DEFAULT_DEDUPE_MS,
  } = options;

  if (!message || typeof message !== 'string') return;

  // Clamp numeric options to safe ranges — avoid Number.isFinite for older browser compat
  const safeDelay = typeof delay === 'number' && isFinite(delay) && delay >= 0 ? Math.min(delay, MAX_DELAY) : DEFAULT_DELAY;
  const safeDedupeMs = typeof dedupeMs === 'number' && isFinite(dedupeMs) && dedupeMs >= 0 ? Math.min(dedupeMs, MAX_DEDUPE_MS) : DEFAULT_DEDUPE_MS;

  // Validate politeness — invalid values from plain-JS callers fall back to 'polite'
  const safePoliteness: Politeness = VALID_POLITENESS.has(politeness) ? (politeness as Politeness) : 'polite';

  // Truncate excessively long messages to prevent DOM/memory bloat
  const safeMessage = message.length > MAX_MESSAGE_LENGTH ? message.slice(0, MAX_MESSAGE_LENGTH) : message;

  if (isDuplicate(safeMessage, safeDedupeMs)) return;

  // Drop incoming messages when the queue is full to prevent DoS via queue flooding
  if (queue.length >= MAX_QUEUE_SIZE) return;

  // Eagerly create regions so callers can query them synchronously after announce()
  ensureRegions();

  queue.push({ message: safeMessage, politeness: safePoliteness, delay: safeDelay });
  processQueue();
}

export function clear(): void {
  queue.length = 0;
  recentMessages.clear();
  if (regions) {
    regions.polite.textContent = '';
    regions.assertive.textContent = '';
  }
}

function removeElement(el: HTMLElement): void {
  if (el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

export function destroy(): void {
  clear();
  if (regions) {
    removeElement(regions.polite);
    removeElement(regions.assertive);
    regions = null;
  }
}
