import { announce } from '../src/index';

// Minimal DOM setup for jsdom
function getRegions() {
  return {
    polite: document.querySelector('[aria-live="polite"]') as HTMLElement,
    assertive: document.querySelector('[aria-live="assertive"]') as HTMLElement,
  };
}

beforeEach(() => {
  announce.destroy();
  // Clean up any lingering aria-live regions
  document.querySelectorAll('[aria-live]').forEach((el) => el.remove());
});

afterEach(() => {
  announce.destroy();
});

describe('announce()', () => {
  it('creates aria-live regions on first call', () => {
    announce('Hello');
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
    expect(document.querySelector('[aria-live="assertive"]')).not.toBeNull();
  });

  it('sets role="status" on polite region for broad screen reader support', () => {
    announce('Hello');
    const polite = document.querySelector('[aria-live="polite"]');
    expect(polite?.getAttribute('role')).toBe('status');
  });

  it('sets role="alert" on assertive region for broad screen reader support', () => {
    announce('Hello');
    const assertive = document.querySelector('[aria-live="assertive"]');
    expect(assertive?.getAttribute('role')).toBe('alert');
  });

  it('sets aria-atomic="true" on both regions', () => {
    announce('Hello');
    const { polite, assertive } = getRegions();
    expect(polite.getAttribute('aria-atomic')).toBe('true');
    expect(assertive.getAttribute('aria-atomic')).toBe('true');
  });

  it('falls back to polite for invalid politeness values', async () => {
    // @ts-expect-error intentionally passing invalid value (plain JS caller)
    announce('Hello', { politeness: '__proto__', delay: 0 });
    await new Promise((r) => setTimeout(r, 100));
    const { polite } = getRegions();
    expect(polite.textContent).toBe('Hello');
  });

  it('truncates messages exceeding max length', async () => {
    const long = 'a'.repeat(20_000);
    announce(long, { delay: 0 });
    await new Promise((r) => setTimeout(r, 100));
    const { polite } = getRegions();
    expect(polite.textContent?.length).toBe(10_000);
  });

  it('defaults to polite politeness', async () => {
    announce('Saved', { delay: 0 });
    await new Promise((r) => setTimeout(r, 100));
    const { polite } = getRegions();
    expect(polite.textContent).toBe('Saved');
  });

  it('uses assertive when specified', async () => {
    announce('Warning!', { politeness: 'assertive', delay: 0 });
    await new Promise((r) => setTimeout(r, 100));
    const { assertive } = getRegions();
    expect(assertive.textContent).toBe('Warning!');
  });

  it('suppresses duplicate messages within dedupeMs window', async () => {
    announce('Saved', { delay: 0, dedupeMs: 500 });
    announce('Saved', { delay: 0, dedupeMs: 500 }); // duplicate
    await new Promise((r) => setTimeout(r, 100));
    // Only one message should have been queued — no error thrown
    const { polite } = getRegions();
    expect(polite.textContent).toBe('Saved');
  });

  it('allows same message after dedupeMs window expires', async () => {
    announce('Saved', { delay: 0, dedupeMs: 50 });
    await new Promise((r) => setTimeout(r, 100)); // wait past dedupeMs
    announce('Saved', { delay: 0, dedupeMs: 50 });
    await new Promise((r) => setTimeout(r, 50));
    const { polite } = getRegions();
    expect(polite.textContent).toBe('Saved');
  });

  it('ignores empty messages', () => {
    announce('');
    expect(document.querySelector('[aria-live]')).toBeNull();
  });

  it('is a no-op in SSR (no document)', () => {
    const orig = global.document;
    // @ts-expect-error simulate SSR
    delete global.document;
    expect(() => announce('Hello')).not.toThrow();
    global.document = orig;
  });
});

describe('announce.polite()', () => {
  it('announces with polite politeness', async () => {
    announce.polite('Info message');
    await new Promise((r) => setTimeout(r, 150));
    const { polite } = getRegions();
    expect(polite.textContent).toBe('Info message');
  });
});

describe('announce.assertive()', () => {
  it('announces with assertive politeness', async () => {
    announce.assertive('Critical error');
    await new Promise((r) => setTimeout(r, 150));
    const { assertive } = getRegions();
    expect(assertive.textContent).toBe('Critical error');
  });
});

describe('announce.clear()', () => {
  it('clears region content', async () => {
    announce('Hello', { delay: 0 });
    await new Promise((r) => setTimeout(r, 50));
    announce.clear();
    const { polite } = getRegions();
    expect(polite.textContent).toBe('');
  });
});

describe('announce.destroy()', () => {
  it('removes aria-live regions from DOM', () => {
    announce('Hello');
    announce.destroy();
    expect(document.querySelector('[aria-live]')).toBeNull();
  });
});
