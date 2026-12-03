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
    expect(await newerBuildExists(page('/assets/index-abc.js'), site('', false))).toBe(false);
    expect(await newerBuildExists(page('/assets/index-abc.js'), vi.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch)).toBe(false);
  });
  it('is false when the answer has no main script', async () => {
    expect(await newerBuildExists(page('/assets/index-abc.js'), site('<html>maintenance</html>'))).toBe(false);
  });
});
