import { isTouchDevice } from '../input/touchDevice.ts';

/** `shared`: the phone's own share menu dealt with it. `failed`: the browser allows neither. */
export type ShareOutcome = 'shared' | 'copied' | 'failed';

/** Share a link: through the share menu on phones, otherwise by copying it. */
export async function shareLink(url: string, text: string): Promise<ShareOutcome> {
  if (isTouchDevice() && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Sweet Day-O', text, url });
      return 'shared';
    } catch (e) {
      // Closed without choosing anything.
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
