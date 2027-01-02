<script lang="ts">
  import { model, stationName } from '../lib/model'
  import { isRoutable } from '../lib/route'
  import Icon from './Icon.svelte'
  import LineBadge from './LineBadge.svelte'

  interface Props {
    id: string
    onfrom: () => void
    onto: () => void
    onclose: () => void
  }
  let { id, onfrom, onto, onclose }: Props = $props()

  const station = $derived(model.stations.get(id)!)
  const routable = $derived(isRoutable(id))
</script>

<section class="panel p-3.5" aria-live="polite">
  <div class="flex items-start gap-2">
    <div class="min-w-0 flex-1">
      <h2 class="text-lg leading-tight font-bold tracking-tight">{stationName(id)}</h2>
      {#if station.planned}
        <p class="mt-0.5 text-xs font-medium text-muted">Строится</p>
      {:else if !station.name}
        <p class="mt-0.5 text-xs text-muted">Название не задано</p>
      {/if}
    </div>
    <button type="button" class="icon-btn -mt-1.5 -mr-1.5" aria-label="Закрыть" onclick={onclose}>
      <Icon name="close" size={16} />
    </button>
  </div>

  <ul class="mt-2.5 flex flex-col gap-1.5">
    {#each station.stops as stop (stop.id)}
      {@const line = model.lines.get(stop.line)!}
      <li class="flex items-center gap-2 text-sm">
        <LineBadge line={stop.line} />
        <span class="min-w-0 flex-1 truncate">{line.name}</span>
        {#if stop.walkingTransfer}
          <span class="flex items-center gap-1 text-xs text-muted" title="Переход к другим линиям пешком">
            <Icon name="walk" size={14} /> пешком
          </span>
        {/if}
        {#if stop.planned && !station.planned}
          <span class="text-xs text-muted">строится</span>
        {/if}
      </li>
    {/each}
  </ul>

  {#if station.walks.length}
    <p class="mt-2.5 flex items-start gap-1.5 text-xs text-muted">
      <span class="mt-px"><Icon name="walk" size={14} /></span>
      <span>Пешком до: {station.walks.map(stationName).join(', ')}</span>
    </p>
  {/if}

  {#if routable}
    <div class="mt-3 grid grid-cols-2 gap-2">
      <button
        type="button"
        class="h-9 rounded-xl bg-wash text-sm font-semibold transition-colors hover:bg-hairline"
        onclick={onfrom}>Отсюда</button
      >
      <button
        type="button"
        class="h-9 rounded-xl bg-ink text-sm font-semibold text-bg transition-opacity hover:opacity-85"
        onclick={onto}>Сюда</button
      >
    </div>
  {/if}
</section>
