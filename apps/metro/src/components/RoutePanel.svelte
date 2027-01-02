<script lang="ts">
  import { model, stationName } from '../lib/model'
  import type { Route } from '../lib/route'
  import { plural } from '../lib/text'
  import Icon from './Icon.svelte'
  import LineBadge from './LineBadge.svelte'

  interface Props {
    from: string | null
    to: string | null
    route: Route | null
    onswap: () => void
    onclear: () => void
  }
  let { from, to, route, onswap, onclear }: Props = $props()
</script>

<section class="panel p-3.5" aria-live="polite">
  <div class="flex items-center gap-1">
    <h2 class="flex-1 text-xs font-semibold tracking-wide text-muted uppercase">Маршрут</h2>
    <button type="button" class="icon-btn -my-1.5" aria-label="Поменять местами" title="Поменять местами" onclick={onswap}>
      <Icon name="swap" size={16} />
    </button>
    <button type="button" class="icon-btn -my-1.5 -mr-1.5" aria-label="Сбросить маршрут" title="Сбросить" onclick={onclear}>
      <Icon name="close" size={16} />
    </button>
  </div>

  <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
    <dt class="text-muted">Откуда</dt>
    <dd class="truncate font-semibold" class:pending={!from}>{from ? stationName(from) : 'выберите станцию'}</dd>
    <dt class="text-muted">Куда</dt>
    <dd class="truncate font-semibold" class:pending={!to}>{to ? stationName(to) : 'выберите станцию'}</dd>
  </dl>

  {#if from && to}
    {#if route}
      <p class="mt-3 border-t border-hairline pt-3 text-sm font-semibold">
        {#if route.legs.length}
          {plural(route.stopCount, ['остановка', 'остановки', 'остановок'])} ·
          {route.transfers ? plural(route.transfers, ['пересадка', 'пересадки', 'пересадок']) : 'без пересадок'}
        {:else}
          Пешком, без поездки
        {/if}
      </p>
      <ol class="mt-2.5 flex flex-col gap-2.5">
        {#each route.steps as step}
          {#if step.kind === 'walk'}
            <li class="flex items-center gap-1.5 pl-0.5 text-xs text-muted">
              <Icon name="walk" size={14} /> пешком до станции {stationName(step.to)}
            </li>
          {:else}
            {@const leg = step.leg}
            <li>
              {#if leg.continuation}
                <p class="mb-1.5 text-xs font-medium text-muted">Продолжайте без пересадки</p>
              {/if}
              <div class="flex items-center gap-2 text-sm">
                <LineBadge line={leg.line} />
                <span class="min-w-0 flex-1 truncate font-semibold">{model.lines.get(leg.line)!.name}</span>
                <span class="text-xs text-muted">
                  {plural(leg.stops.length - 1, ['остановка', 'остановки', 'остановок'])}
                </span>
              </div>
              <p class="stops mt-1 text-sm" class:halo={model.lines.get(leg.line)!.halo} style:--c="var(--line-{leg.line})">
                {stationName(leg.stops[0].station)}
                <span class="text-muted">→</span>
                {stationName(leg.stops[leg.stops.length - 1].station)}
              </p>
            </li>
          {/if}
        {/each}
      </ol>
    {:else}
      <p class="mt-3 border-t border-hairline pt-3 text-sm text-muted">Между этими станциями пока нет пути.</p>
    {/if}
  {:else}
    <p class="mt-3 text-xs text-muted">Нажмите на станцию на схеме или найдите её по названию.</p>
  {/if}
</section>

<style>
  .pending {
    font-weight: 400;
    color: var(--muted);
  }
  /* Line-coloured rail down the left edge of each leg. */
  .stops {
    margin-left: 0.5rem;
    padding-left: 1rem;
    border-left: 4px solid var(--c);
    border-radius: 2px;
  }
  .stops.halo {
    box-shadow:
      -1.5px 0 0 var(--halo),
      inset 1.5px 0 0 var(--halo);
  }
</style>
