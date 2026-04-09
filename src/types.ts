export type Politeness = 'polite' | 'assertive';

export interface AnnounceOptions {
  politeness?: Politeness;
  /** Delay in ms before announcing. Useful for screen reader compatibility. Default: 100 */
  delay?: number;
  /** Suppress duplicate messages within this window (ms). Default: 500 */
  dedupeMs?: number;
}

export interface AnnounceFunction {
  (message: string, options?: AnnounceOptions): void;
  polite: (message: string) => void;
  assertive: (message: string) => void;
  clear: () => void;
  destroy: () => void;
}
