<script lang="ts">
  // Asks before a tab close cuts off live work (issue 141, stores/navigation).
  // Cancel holds the focus, so a stray Enter or a key meant for the terminal
  // never closes the session.
  import Modal from './Modal.svelte';
  import { cancelCloseSession, confirmCloseSession } from '#lib/stores/navigation';

  let { hostName }: { hostName: string } = $props();

  let cancelButton = $state<HTMLButtonElement>();

  // `autofocus` yields to whatever holds the focus, often a live terminal.
  $effect(() => cancelButton?.focus());

  function cancel(): void {
    cancelCloseSession();
  }

  const button =
    'inline-flex max-w-full items-center justify-center rounded-full px-7 py-2.5 text-sm font-medium transition ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 ' +
    'max-sm:px-4 max-sm:py-2 max-[480px]:px-2.5 max-[480px]:py-1.5 max-[480px]:text-xs max-[320px]:px-2';
</script>

<Modal label="Close tab?" onClose={cancel}>
  <div class="min-w-0 space-y-3 break-words px-5 py-4 max-sm:px-2 max-sm:py-2">
    <h2 class="text-sm font-semibold">Close tab?</h2>
    <p class="text-sm text-muted">The session on {hostName} will be closed.</p>
    <div class="flex flex-wrap justify-end gap-2 pt-1 max-[480px]:gap-1">
      <button
        bind:this={cancelButton}
        type="button"
        class="{button} text-muted hover:bg-surface-inset hover:text-fg"
        onclick={cancel}
      >
        Cancel
      </button>
      <button
        type="button"
        class="{button} bg-status-crit text-bg hover:opacity-90 active:scale-[0.98]"
        onclick={confirmCloseSession}
      >
        Close tab
      </button>
    </div>
  </div>
</Modal>