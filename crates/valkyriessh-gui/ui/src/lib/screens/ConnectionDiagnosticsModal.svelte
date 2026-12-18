<script lang="ts">
  // Connection diagnostics panel (issue 105): a user-triggered health check for one host.
  // The backend walks DNS, TCP, handshake and auth as far as it can without prompting
  // and returns one result per stage; this panel renders those results verbatim —
  // icon by outcome (✓ ok / ✗ failed / – skipped), elapsed time, the redacted detail
  // line, and for failures the backend's own failure-class hint (no invented
  // remediation text). "Copy report" puts the shareable redacted text on the system
  // clipboard through the same native command the terminal uses.
  import Modal from '#lib/components/Modal.svelte';
  import { Button, Icon } from '#lib/theme';
  import type { DiagnosticsReportDto, StageOutcomeDto } from '#lib/bindings';
  import { testConnection, clipboardWriteText } from '#lib/ipc/commands';

  let { hostName, onClose }: { hostName: string; onClose: () => void } = $props();

  let report = $state<DiagnosticsReportDto | null>(null);
  let running = $state(false);
  let failure = $state<string | null>(null);
  let copied = $state(false);

  const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

  async function run(): Promise<void> {
    if (running) return;
    running = true;
    failure = null;
    try {
      report = await testConnection(hostName);
    } catch (e) {
      report = null;
      failure = message(e);
    } finally {
      running = false;
    }
  }

  async function copyReport(): Promise<void> {
    if (!report || running) return;
    try {
      await clipboardWriteText(report.redactedText);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch (e) {
      failure = message(e);
    }
  }

  // Plain-language stage names (issue 105): the wire stages stay protocol terms; the UI
  // shows what each one means for reaching the server. An unknown stage falls back
  // to its raw name so a future backend stage still renders.
  const STAGE_LABELS: Record<string, string> = {
    dns: 'Look up the address',
    tcp: 'Reach the server',
    handshake: 'Start a secure connection',
    'host-key': 'Check the server identity',
    auth: 'Sign in'
  };

  function markFor(outcome: StageOutcomeDto): { glyph: string; tone: string } {
    if (outcome.ok) return { glyph: '✓', tone: 'text-status-ok' };
    if (outcome.skippedReason !== null) return { glyph: '–', tone: 'text-faint' };
    return { glyph: '✗', tone: 'text-status-crit' };
  }
</script>

<Modal label={`Connection check for ${hostName}`} {onClose}>
  <div class="w-full min-w-0 max-w-xl space-y-4 px-5 py-4 max-sm:space-y-3 max-sm:px-2 max-sm:py-2 max-[320px]:px-1.5">
    <div class="flex min-w-0 items-start justify-between gap-2 border-b border-default pb-3 max-sm:gap-1 max-sm:pb-2">
      <div class="min-w-0 break-words">
        <h2 class="break-words text-sm font-semibold text-fg">Connection check — {hostName}</h2>
        <p class="break-words text-xs text-muted">Walks the address, the server and the sign-in, step by step</p>
      </div>
      <Button variant="icon" title="Close" onclick={onClose}>
        <Icon name="close" size={14} />
      </Button>
    </div>

    <div class="flex min-w-0 flex-wrap items-center gap-2 max-[480px]:gap-1">
      <Button variant="primary" disabled={running} onclick={() => void run()}>
        {running ? 'Checking…' : 'Test connection'}
      </Button>
      <Button
        variant="ghost"
        disabled={!report || running}
        title="Copy the report text to the clipboard"
        onclick={() => void copyReport()}
      >
        {copied ? 'Copied!' : 'Copy report'}
      </Button>
    </div>

    {#if failure}
      <p class="break-words rounded-lg border border-status-crit/40 bg-status-crit/10 px-3 py-2 text-xs text-status-crit">
        {failure}
      </p>
    {/if}

    {#if report}
      <!-- Headline verdict when something failed; the hint is the backend's own text. -->
      {#if report.verdictLabel !== null}
        <div class="space-y-1 rounded-lg border border-status-warn/40 bg-status-warn/10 px-3 py-2">
          <p class="text-sm font-semibold text-status-warn">{report.verdictLabel}</p>
          {#if report.verdictHint !== null}
            <p class="break-words text-xs text-muted">{report.verdictHint}</p>
          {/if}
        </div>
      {:else}
        <p class="text-sm font-medium text-status-ok">Everything checked out</p>
      {/if}

      <!-- One row per stage result, in the backend's order. -->
      <ul class="space-y-2">
        {#each report.stages as stage (stage.stage + (stage.address ?? ''))}
          {@const mark = markFor(stage.outcome)}
          <li class="rounded-lg bg-surface-inset px-3 py-2">
            <div class="flex min-w-0 flex-wrap items-start gap-2 text-xs">
              <span class="w-4 shrink-0 text-center font-semibold {mark.tone}" aria-hidden="true">
                {mark.glyph}
              </span>
              <span class="min-w-0 flex-1 break-words font-medium text-fg">
                {STAGE_LABELS[stage.stage] ?? stage.stage}
                {#if stage.address !== null}
                  <span class="break-all font-mono text-faint"> · {stage.address}</span>
                {/if}
              </span>
              <span class="shrink-0 tabular-nums text-faint">{stage.elapsedMs} ms</span>
            </div>
            {#if stage.detail !== ''}
              <p class="mt-1 break-words pl-6 text-xs text-muted max-[480px]:pl-4 max-[320px]:pl-2">{stage.detail}</p>
            {/if}
            {#if !stage.outcome.ok && stage.outcome.skippedReason === null}
              <!-- Failure class + the backend's one-line hint, rendered as-is. -->
              <div class="mt-1.5 space-y-1 pl-6 max-[480px]:pl-4 max-[320px]:pl-2">
                {#if stage.outcome.failureLabel !== null}
                  <span
                    class="inline-block rounded-full border border-status-crit/40 px-1.5 py-0.5 text-[10px] text-status-crit"
                  >
                    {stage.outcome.failureLabel}
                  </span>
                {/if}
                {#if stage.outcome.failureHint !== null}
                  <p class="break-words rounded border-l-2 border-status-crit/60 bg-status-crit/10 px-2 py-1 text-xs text-fg">
                    {stage.outcome.failureHint}
                  </p>
                {/if}
              </div>
            {/if}
          </li>
        {/each}
      </ul>

      <div class="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-default pt-2 text-[11px] text-faint max-[480px]:gap-1">
        <span>Check took {report.durationMs} ms</span>
        {#if report.rttMs !== null}
          <span>Round trip ~{report.rttMs} ms</span>
        {/if}
      </div>
    {/if}
  </div>
</Modal>