import { derived, get, writable } from 'svelte/store';
import { dialogs } from './dialogs';
import { palette } from './palette';
import { isMac } from '#lib/platform';

// Sticky UI-chrome prefs (tech-gui.md §2, §3.5). Sidebar collapse is manual-only
// (header button or ⌘B) and must survive restarts: persist canonically via
// tauri-plugin-store, and mirror to localStorage so the SPA renders the right width
// on first paint — and so a plain browser (Playwright, vite preview) persists it
// too. This mirrors the theme store's persistence shape.
const LOCAL_KEY = 'omnyssh-sidebar-collapsed';
const STORE_FILE = 'settings.json';
const STORE_KEY = 'sidebarCollapsed';

function mirroredCollapsed(): boolean {
  try {
    return localStorage.getItem(LOCAL_KEY) === 'true';
  } catch {
    return false; // localStorage unavailable: default to expanded.
  }
}

function mirrorLocal(collapsed: boolean): void {
  try {
    localStorage.setItem(LOCAL_KEY, String(collapsed));
  } catch {
    // localStorage unavailable (hardened webview): the store copy is canonical.
  }
}

async function persistStore(collapsed: boolean): Promise<void> {
  try {
    const { load } = await import('@tauri-apps/plugin-store');
    const store = await load(STORE_FILE);
    await store.set(STORE_KEY, collapsed);
    await store.save();
  } catch {
    // Not under Tauri (tests, vite preview): the localStorage mirror suffices.
  }
}

function createSidebarCollapsed() {
  const initial = mirroredCollapsed();
  const { subscribe, set: setStore } = writable<boolean>(initial);
  let current = initial;
  let interacted = false;

  // `user` marks a deliberate flip: it writes the canonical store and blocks a late
  // hydrate from reverting it. The localStorage mirror is refreshed either way so
  // the next boot reads the true width.
  function apply(collapsed: boolean, user: boolean): void {
    current = collapsed;
    setStore(collapsed);
    mirrorLocal(collapsed);
    if (user) {
      interacted = true;
      void persistStore(collapsed);
    }
  }

  return {
    subscribe,
    set: (collapsed: boolean) => apply(collapsed, true),
    toggle: () => apply(!current, true),
    /** Reconcile with the canonical tauri-plugin-store value once the Tauri API is
     *  reachable (called from the layout's onMount). */
    async hydrate(): Promise<void> {
      try {
        const { load } = await import('@tauri-apps/plugin-store');
        const store = await load(STORE_FILE);
        const saved = await store.get<boolean>(STORE_KEY);
        if (!interacted && typeof saved === 'boolean') apply(saved, false);
      } catch {
        // Store unreachable: keep the mirrored value.
      }
    }
  };
}

export const sidebarCollapsed = createSidebarCollapsed();

/** Tailwind's `md` breakpoint (#167): viewports narrower than 768px are phone-class
 *  and get the compact shell. Tracked live so rotating a tablet or resizing a window
 *  re-flows without a reload. */
const NARROW_QUERY = '(max-width: 767px)';

function initialNarrow(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(NARROW_QUERY).matches
      : false;
  } catch {
    return false; // no matchMedia (tests, hardened webview): desktop-shaped default.
  }
}

/** True while the viewport is phone-class (< md). */
export const narrowViewport = writable<boolean>(initialNarrow());
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  try {
    const mql = window.matchMedia(NARROW_QUERY);
    mql.addEventListener?.('change', (e) => narrowViewport.set(e.matches));
  } catch {
    // Old webviews without addEventListener: the boot-time value stands.
  }
}

/** Whether the user has explicitly chosen a sidebar width — a persisted explicit
 *  choice wins over the phone auto-collapse (#167). The mirror key only exists once
 *  a deliberate toggle has been made, so its presence is exactly that signal. */
function hasExplicitPref(): boolean {
  try {
    return localStorage.getItem(LOCAL_KEY) !== null;
  } catch {
    return false;
  }
}

/** The width the shell actually paints: collapsed by default on phone viewports
 *  (a fresh Android install opens usable without manual collapsing), expanded on
 *  desktop, and overridden by an explicit user choice at any width. Desktop is
 *  untouched: `narrow` is false there, so this equals the persisted store value. */
export const sidebarEffectiveCollapsed = derived(
  [sidebarCollapsed, narrowViewport],
  ([collapsed, narrow]) => (narrow && !hasExplicitPref() ? true : collapsed)
);

/** The one toggle path for chrome that shows the effective width: flips it and
 *  records the result as an explicit user choice (persisted), so the phone
 *  auto-collapse never fights a deliberate expand/collapse. */
export function toggleSidebar(): void {
  sidebarCollapsed.set(!get(sidebarEffectiveCollapsed));
}

/** The manual sidebar-collapse chord (tech-gui.md §2): ⌘B / Ctrl+B. Auto-repeat is
 *  ignored so a held chord is a single toggle (not an oscillation + write storm),
 *  Alt-composed variants are left for other bindings, and the global chord never
 *  fires while typing in an editable surface (command palette / host forms arrive
 *  in later stages). */
export function isCollapseChord(e: KeyboardEvent): boolean {
  if (e.repeat || e.altKey || e.isComposing) return false;
  if (!(e.metaKey || e.ctrlKey) || (e.key !== 'b' && e.key !== 'B')) return false;
  const t = e.target as HTMLElement | null;
  return !t?.isContentEditable && !/^(input|textarea|select)$/i.test(t?.tagName ?? '');
}

/** The command-palette chord (tech-gui.md §2): ⌘K / Ctrl+K. Unlike collapse it fires
 *  regardless of focus so the palette is reachable from anywhere (including its own
 *  input); auto-repeat and Alt-composed variants are still ignored. */
export function isPaletteChord(e: KeyboardEvent): boolean {
  if (e.repeat || e.altKey || e.isComposing) return false;
  return (e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K');
}

/** The macOS close-tab chord: ⌘W. The app menu leaves it free; off macOS Ctrl+W stays
 *  the shell's delete-word. The physical key only when the layout names no ASCII
 *  character there: on AZERTY it is ⌘Z, on Dvorak ⌘, — but on Greek it is ⌘W. */
export function isCloseTabChord(e: KeyboardEvent): boolean {
  if (e.repeat || e.altKey || e.ctrlKey || e.shiftKey || e.isComposing || !e.metaKey) return false;
  return e.key === 'w' || e.key === 'W' || (e.code === 'KeyW' && !/^[\x21-\x7e]$/.test(e.key));
}

/** The streamer-mode chord: ⌘⇧S / Ctrl+Shift+S. It fires regardless of focus, like the
 *  palette's, so it hides addresses at once from wherever the user is. A non-Latin
 *  layout (or WebKitGTK naming no key) goes by the physical key. */
export function isStreamerChord(e: KeyboardEvent): boolean {
  if (e.repeat || e.altKey || e.isComposing || !e.shiftKey || !(e.metaKey || e.ctrlKey)) return false;
  return e.key === 's' || e.key === 'S' || (e.code === 'KeyS' && !/^[a-z]$/i.test(e.key));
}

export const streamerChordLabel = isMac ? '⌘⇧S' : 'Ctrl+Shift+S';

/** A bare-letter dashboard hotkey (mirrors the TUI): no modifier, ignored while typing in
 *  an editable surface so it never eats a keystroke, and while any modal or the command
 *  palette is open so it never changes the view behind it. Terminal input is never
 *  disrupted because the dashboard — the only mounter of this listener — unmounts
 *  whenever a session is active (tech-gui.md §2). */
function isDashboardKey(e: KeyboardEvent, letter: string): boolean {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return false;
  // Autofill fires keydown events without a key.
  if (e.key?.toLowerCase() !== letter || get(dialogs).length > 0 || get(palette).open) return false;
  const t = e.target as HTMLElement | null;
  return !t?.isContentEditable && !/^(input|textarea|select)$/i.test(t?.tagName ?? '');
}

/** The metric-refresh hotkey, the TUI's `r`. */
export function isRefreshHotkey(e: KeyboardEvent): boolean {
  return isDashboardKey(e, 'r');
}

/** The group-by-tag hotkey, the TUI's `g`. */
export function isGroupHotkey(e: KeyboardEvent): boolean {
  return isDashboardKey(e, 'g');
}
