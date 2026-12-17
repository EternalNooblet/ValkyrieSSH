<script lang="ts">
  // Phone-first overflow affordance (issue 167): toolbar actions that cannot fit a phone
  // header move into this "⋯" menu instead of vanishing or wrapping. The trigger is
  // a 44px touch target; the menu closes on Escape, outside click, or re-toggle, and
  // keeps focus handling simple (buttons remain tabbable inside). Semantic tokens
  // only (§5.1); used at max-md so desktop toolbars are untouched.
  import type { Snippet } from 'svelte';

  let { label, children }: { label: string; children: Snippet } = $props();

  let open = $state(false);
  let wrap: HTMLElement | undefined = $state();

  function onDocPointerDown(e: PointerEvent): void {
    if (wrap && !wrap.contains(e.target as Node)) open = false;
  }
  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      open = false;
    }
  }

  $effect(() => {
    if (!open) return;
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  });
</script>

<div class="relative" bind:this={wrap}>
  <button
    type="button"
    class="grid h-9 w-9 max-md:h-11 max-md:w-11 place-items-center rounded-full border border-default text-base leading-none text-muted transition hover:border-strong hover:bg-surface-inset hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    title={label}
    aria-label={label}
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    ⋯
  </button>

  {#if open}
    <div
      role="menu"
      aria-label={label}
      class="absolute right-0 top-full z-50 mt-1 flex w-max max-w-[min(20rem,85vw)] flex-col items-stretch gap-1 rounded-lg border border-default bg-surface p-2 shadow-soft"
    >
      {@render children()}
    </div>
  {/if}
</div>