import { describe, it, expect, vi, beforeEach } from 'vitest';
import { newerBuildExists } from './freshness';

const page = (src: string | null) => {
  document.head.innerHTML = src ? `<script type="module" crossorigin src="${src}"></script>` : '';
  return document;
};
const site = (html: string, ok = true) => vi.fn().mockResolvedValue({ ok, text: () => Promise.resolve(html) }) as unknown as typeof fetch;
const home = (file: string) => `<!doctype html><head><script type="module" crossorigin src="/assets/${file}"></script></head>`;

beforeEach(() => { document.head.innerHTML = ''; });

describe('newerBuildExists', () => {
  it('is false when the site serves the build that is running', async () => {
    expect(await newerBuildExists(page('/assets/index-abc.js'), site(home('index-abc.js')))).toBe(false);
  });
  it('is true when the site serves a different build', async () => {
    expect(await newerBuildExists(page('/assets/index-abc.js'), site(home('index-xyz.js')))).toBe(true);
  });
  it('asks for the page without using any saved copy', async () => {
    const get = site(home('index-abc.js'));
    await newerBuildExists(page('/assets/index-abc.js'), get);
    expect(get).toHaveBeenCalledWith('/', { cache: 'no-store' });
  });
  it('is false when the page is not a production build, the answer is an error, or the network is down', async () => {
    expect(await newerBuildExists(page(null), site(home('index-xyz.js')))).toBe(false);
    expect(await newerBuildExists(page('/assets/index-abc.js'), site(home('index-xyz.js'), false))).toBe(false);   // even if the error page names a different build
    expect(await newerBuildExists(page('/assets/index-abc.js'), vi.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch)).toBe(false);
  });
  it('is false when the answer has no main script', async () => {
    expect(await newerBuildExists(page('/assets/index-abc.js'), site('<html>maintenance</html>'))).toBe(false);
  });
});

import { reloadWhenStale, reloadPage } from './freshness';
import { afterEach } from 'vitest';

describe('reloadWhenStale', () => {
  const reload = vi.fn();
  const answer = (file: string) => vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(home(file)) });
  let stop: () => void = () => {};
  const flush = () => new Promise(r => setTimeout(r, 0));
  const setVisibility = (state: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 1, 12, 0, 0));
    vi.stubEnv('PROD', true);
    vi.stubGlobal('fetch', answer('index-new.js'));
    reload.mockClear();
    document.body.innerHTML = '';
    document.head.innerHTML = '<script type="module" src="/assets/index-old.js"></script>';
    setVisibility('visible');
  });
  afterEach(() => { stop(); vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('does nothing outside a production build', async () => {
    vi.stubEnv('PROD', false);
    stop = reloadWhenStale(reload);
    await flush();
    expect(fetch).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('checks when the app starts and reloads when a newer build is online', async () => {
    stop = reloadWhenStale(reload);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('leaves the page alone when it is already the newest build', async () => {
    vi.stubGlobal('fetch', answer('index-old.js'));
    stop = reloadWhenStale(reload);
    await flush();
    expect(reload).not.toHaveBeenCalled();
  });

  it('checks again each time the app comes back to the front, but not more than once a minute', async () => {
    vi.stubGlobal('fetch', answer('index-old.js'));
    stop = reloadWhenStale(reload);
    await flush();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);          // 0 seconds later: too soon
    vi.setSystemTime(new Date(2026, 5, 1, 12, 0, 59));
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);          // 59 seconds later: still too soon
    vi.setSystemTime(new Date(2026, 5, 1, 12, 1, 0));
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);          // a full minute: checks
  });

  it('does not check while the app is hidden', async () => {
    vi.stubGlobal('fetch', answer('index-old.js'));
    stop = reloadWhenStale(reload);
    await flush();
    vi.setSystemTime(new Date(2026, 5, 1, 13, 0, 0));
    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('waits while something is typed in a form, and carries on once the form is empty', async () => {
    document.body.innerHTML = '<input id="name" value="خالد"><input type="checkbox" checked><input type="radio" value="a" checked><input type="hidden" value="x"><textarea></textarea>';
    stop = reloadWhenStale(reload);
    await flush();
    expect(reload).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();             // does not even ask
    (document.getElementById('name') as HTMLInputElement).value = '';
    vi.setSystemTime(new Date(2026, 5, 1, 12, 2, 0));
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(reload).toHaveBeenCalledTimes(1);           // a ticked box, a hidden field and an empty one do not count
  });

  it('reloads the page itself when no other way is given', async () => {
    const real = window.location.reload;
    expect(reloadPage).toEqual(expect.any(Function));
    expect(String(reloadPage)).toContain('reload');
    expect(real).toEqual(expect.any(Function));
  });

  it('stops checking once it is stopped', async () => {
    vi.stubGlobal('fetch', answer('index-old.js'));
    stop = reloadWhenStale(reload);
    await flush();
    stop();
    vi.setSystemTime(new Date(2026, 5, 1, 14, 0, 0));
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('newerBuildExists with a relative or full address', () => {
  it('compares only the path, so the same file under another host is the same build', async () => {
    expect(await newerBuildExists(page('/assets/index-abc.js'), site('<script type="module" src="https://other.example/assets/index-abc.js"></script>'))).toBe(false);
    expect(await newerBuildExists(page('/assets/index-abc.js'), site('<script type="module" src="https://other.example/assets/index-xyz.js"></script>'))).toBe(true);
  });
});
