<script lang="ts">
  import { model } from '../lib/model'
  import { plural } from '../lib/text'
  import Icon from './Icon.svelte'
  import LineBadge from './LineBadge.svelte'

  interface Props {
    open: boolean
    pinned: string | null
    onhover: (line: string | null) => void
    onpin: (line: string) => void
  }
  let { open = $bindable(), pinned, onhover, onpin }: Props = $props()

  const kindLabel = { metro: '', rail: 'железная дорога', express: 'экспресс', shuttle: 'челнок', tram: 'трамвай' }
</script>

<!-- Give long itineraries priority over the scrollable list of lines. -->
<section class="panel flex min-h-11 shrink-[20] flex-col" aria-label="Линии">
  <button
    type="button"
    class="flex h-11 flex-none items-center gap-2 px-3.5 text-left text-sm font-semibold"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <span class="flex-1">Линии</span>
    {#if pinned && !open}
      <span class="flex min-w-0 items-center gap-1.5 font-normal text-muted">
        <LineBadge line={pinned} />
        <span class="truncate">{model.lines.get(pinned)!.name}</span>
      </span>
    {/if}
    <span class="text-muted transition-transform" class:rotate-180={open}><Icon name="chevron" size={16} /></span>
  </button>

  {#if open}
    <div class="scroll min-h-0 overflow-y-auto border-t border-hairline px-2 pt-2 pb-2.5">
      {#each model.groups as group}
        <h3 class="px-1.5 pt-2 pb-1 text-[0.68rem] font-semibold tracking-wide text-muted uppercase first:pt-0.5">
          {group.title}
        </h3>
        <ul>
          {#each group.lines as id (id)}
            {@const line = model.lines.get(id)!}
            {@const active = pinned === id}
            <li>
              <button
                type="button"
                class="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition-colors hover:bg-wash {active
                  ? 'bg-wash font-semibold'
                  : ''}"
                aria-pressed={active}
                onmouseenter={() => onhover(id)}
                onmouseleave={() => onhover(null)}
                onfocus={() => onhover(id)}
                onblur={() => onhover(null)}
                onclick={() => onpin(id)}
              >
                <LineBadge line={id} />
                <span class="min-w-0 flex-1 truncate">{line.name}</span>
              </button>
              {#if active}
                <div class="mb-1 ml-[2.1rem] flex flex-col gap-0.5 pr-1.5 text-xs text-muted">
                  <p>
                    {plural(line.stations.length, ['станция', 'станции', 'станций'])}{kindLabel[line.kind]
                      ? ` · ${kindLabel[line.kind]}`
                      : ''}
                  </p>
                  {#if line.note}<p>{line.note}</p>{/if}
                  {#each line.doubled as [a, b]}
                    <p>Двойная пропускная способность: {a.replace('\n', ' ')} — {b.replace('\n', ' ')}</p>
                  {/each}
                  {#if line.hasPlanned}<p>Часть линии строится</p>{/if}
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {/each}

      <ul class="mt-2.5 flex flex-col gap-1.5 border-t border-hairline px-1.5 pt-2.5 text-xs text-muted">
        <li class="flex items-center gap-2.5">
          <svg width="26" height="14" aria-hidden="true">
            <circle cx="13" cy="7" r="4.7" fill="var(--bg)" stroke="currentColor" stroke-width="2.6" />
          </svg>
          пересадочная станция
        </li>
        <li class="flex items-center gap-2.5">
          <svg width="26" height="14" aria-hidden="true">
            <path d="M1 10h24M13 10V3" stroke="currentColor" stroke-width="4" />
          </svg>
          станция
        </li>
        <li class="flex items-center gap-2.5">
          <svg width="26" height="14" aria-hidden="true">
            <path d="M1 7h12" stroke="currentColor" stroke-width="4" />
            <path d="M13 0v14" stroke="currentColor" stroke-width="4.5" />
          </svg>
          конечная станция
        </li>
        <li class="flex items-center gap-2.5">
          <svg width="26" height="8" aria-hidden="true">
            <path d="M0 4h26" stroke="currentColor" stroke-width="4" stroke-dasharray="4 3" />
          </svg>
          строится
        </li>
        <li class="flex items-center gap-2.5">
          <svg width="26" height="8" aria-hidden="true">
            <path d="M0 4h26" stroke="currentColor" stroke-width="6" />
            <path d="M0 4h26" stroke="var(--bg)" stroke-width="1.5" />
          </svg>
          двойная пропускная способность
        </li>
        <li class="flex items-center gap-2.5">
          <svg width="26" height="8" aria-hidden="true">
            <path d="M2 4h22" stroke="currentColor" stroke-width="1.6" stroke-dasharray="0.1 3.4" stroke-linecap="round" />
          </svg>
          переход пешком
        </li>
      </ul>
    </div>
  {/if}
</section>

<style>
  .scroll {
    scrollbar-width: thin;
    scrollbar-color: var(--hairline) transparent;
  }
</style>
