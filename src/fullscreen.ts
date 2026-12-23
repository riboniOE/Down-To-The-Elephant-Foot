/** Filling the whole screen. Older browsers know these calls only by their webkit names. */
type Page = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element };
type Root = HTMLElement & { webkitRequestFullscreen?: () => void };

const page = document as Page, root = document.documentElement as Root;

/** iPhones say no here: they allow it for videos only. */
export const canFill = Boolean(page.fullscreenEnabled || page.webkitFullscreenEnabled);

/** Opened from an icon on the home screen, without the browser around it. */
export const fromHomeScreen = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  || (navigator as { standalone?: boolean }).standalone === true;

const filled = () => Boolean(page.fullscreenElement ?? page.webkitFullscreenElement);

/** Must run directly from a tap. */
export async function fillScreen(): Promise<void> {
  try {
    if (canFill && !filled()) {
      if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
      else root.webkitRequestFullscreen?.();
    }
  } catch { /* Play on in the page. The button stays for another try. */ }
  try {
    await (screen.orientation as unknown as { lock(to: string): Promise<void> }).lock('landscape');
  } catch { /* The page asks for a turn instead. */ }
}

/** Tells the style sheet which help to show. */
export function watchScreen(): void {
  const update = () => { document.body.classList.toggle('filled', filled() || fromHomeScreen); };
  document.body.classList.toggle('can-fill', canFill);
  document.addEventListener('fullscreenchange', update);
  document.addEventListener('webkitfullscreenchange', update);
  update();
}
