// A phone keeps an app that was only put in the background exactly as it was, sometimes for days, so it can run a
// version that is long gone. This checks (when the app starts and each time it comes back to the front) whether the
// site now serves a newer build, and reloads once if so. Build files carry a hash in their name, which is the version.
const MIN_GAP_MS = 60_000;
const SCRIPT = /<script[^>]+src="([^"]*\/assets\/index-[^"]+\.js)"/;

const runningScript = (doc: Document) =>
  doc.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') ?? null;

const path = (src: string) => new URL(src, 'https://x').pathname;

/** True when the site's home page points at a different main script than the one this page is running. */
export async function newerBuildExists(doc: Document = document, get: typeof fetch = fetch): Promise<boolean> {
  const mine = runningScript(doc);
  if (!mine) return false;
  try {
    const res = await get('/', { cache: 'no-store' });
    if (!res.ok) return false;
    const theirs = SCRIPT.exec(await res.text())?.[1];
    return !!theirs && path(theirs) !== path(mine);
  } catch {
    return false;   // offline: keep what is running
  }
}

/** Typing something into a form and then having the page reload would lose it, so wait for a quieter moment. */
const hasUnsavedInput = (doc: Document) =>
  [...doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some(
    el => el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio' && el.value !== '',
  );

export function reloadWhenStale(reload: () => void = () => window.location.reload()): void {
  if (!import.meta.env.PROD) return;
  let last = 0;
  const check = async () => {
    const now = Date.now();
    if (now - last < MIN_GAP_MS) return;
    last = now;
    if (hasUnsavedInput(document)) return;
    if (await newerBuildExists()) reload();
  };
  void check();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
}
