<script lang="ts">
  // Brandbook button language (§04): pill shape, one decisive accent action, the
  // rest quiet. Colours are semantic tokens only, so both themes are covered.
  import type { Snippet } from 'svelte';

  type Variant = 'primary' | 'secondary' | 'ghost' | 'icon';

  let {
    variant = 'secondary',
    type = 'button',
    disabled = false,
    title,
    onclick,
    class: className = '',
    children
  }: {
    variant?: Variant;
    class?: string;
    type?: 'button' | 'submit';
    disabled?: boolean;
    title?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  } = $props();

  const base =
    'inline-flex max-w-full items-center justify-center gap-2 rounded-full text-sm font-medium transition ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ' +
    'disabled:cursor-not-allowed disabled:opacity-50 ' +
    'max-sm:gap-1.5 max-[480px]:gap-1 max-[480px]:text-xs max-[320px]:text-[11px] max-[480px]:leading-tight';

  const variants: Record<Variant, string> = {
    primary:
      'bg-accent text-accent-fg px-7 py-2.5 hover:opacity-90 active:scale-[0.98] ' +
      'max-sm:px-4 max-sm:py-2 max-[480px]:px-2.5 max-[480px]:py-1.5 max-[320px]:px-2 max-[320px]:py-1',
    secondary:
      'border border-strong text-fg px-7 py-2.5 hover:bg-accent hover:text-accent-fg ' +
      'max-sm:px-4 max-sm:py-2 max-[480px]:px-2.5 max-[480px]:py-1.5 max-[320px]:px-2 max-[320px]:py-1',
    ghost:
      'text-muted px-4 py-2.5 hover:bg-surface-inset hover:text-fg ' +
      'max-sm:px-3 max-sm:py-2 max-[480px]:px-2 max-[480px]:py-1.5 max-[320px]:px-1.5 max-[320px]:py-1',
    icon:
      'text-muted h-9 w-9 hover:bg-surface-inset hover:text-fg ' +
      'max-[480px]:h-8 max-[480px]:w-8 max-[320px]:h-7 max-[320px]:w-7'
  };
</script>

<button {type} {title} {disabled} {onclick} aria-label={title} class="{base} {variants[variant]} {className}">
  {@render children()}
</button>
