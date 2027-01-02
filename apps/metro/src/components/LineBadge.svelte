<script lang="ts">
  import { model } from '../lib/model'

  let { line }: { line: string } = $props()
  const def = $derived(model.lines.get(line)!)
</script>

<span
  class="badge"
  class:express={def.kind === 'express'}
  class:plain={!def.badge}
  class:halo={def.halo}
  style:--c="var(--line-{line})"
  style:--on="var(--on-line-{line})"
  aria-hidden="true">{def.badge ?? ''}</span
>

<style>
  .badge {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 999px;
    background: var(--c);
    color: var(--on);
    font-size: 0.6rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  /* Express lines: a ringed badge, as on the printed scheme. */
  .badge.express {
    box-shadow:
      inset 0 0 0 1.5px var(--c),
      inset 0 0 0 3px var(--bg);
  }
  .badge.halo {
    box-shadow: 0 0 0 1.5px var(--halo);
  }
  /* Lines without a number get a small dot. */
  .badge.plain {
    width: 0.7rem;
    height: 0.7rem;
    margin: 0 0.275rem;
  }
</style>
