<script lang="ts">
  import { model, stationName } from '../lib/model'
  import { normalize } from '../lib/text'
  import Icon from './Icon.svelte'
  import LineBadge from './LineBadge.svelte'

  let { onpick }: { onpick: (id: string) => void } = $props()

  const index = model.stationList
    .filter((s) => s.name)
    .map((station) => {
      const name = stationName(station.id)
      return { station, name, key: normalize(name) }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))

  let input: HTMLInputElement
  let query = $state('')
  let active = $state(0)
  let open = $state(false)

  const results = $derived.by(() => {
    const q = normalize(query)
    if (!q) return []
    // Names that start with the query come before names that merely contain it.
    const starts = index.filter((i) => i.key.startsWith(q))
    const contains = index.filter((i) => !i.key.startsWith(q) && i.key.includes(q))
    return [...starts, ...contains].slice(0, 7)
  })

  export function focus() {
    input.focus()
  }

  function pick(id: string) {
    query = ''
    open = false
    input.blur()
    onpick(id)
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length) active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
    } else if (e.key === 'Enter') {
      if (results[active]) pick(results[active].station.id)
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      if (query) query = ''
      else input.blur()
    }
  }
</script>

<div class="relative">
  <label class="flex h-10 items-center gap-2 rounded-xl bg-wash px-3 text-muted focus-within:text-ink">
    <Icon name="search" size={16} />
    <input
      bind:this={input}
      bind:value={query}
      oninput={() => {
        active = 0
        open = true
      }}
      onfocus={() => (open = true)}
      onblur={() => (open = false)}
      onkeydown={onKey}
      type="search"
      placeholder="Найти станцию"
      autocomplete="off"
      spellcheck="false"
      role="combobox"
      aria-expanded={open && results.length > 0}
      aria-controls="search-results"
      aria-autocomplete="list"
      class="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
    />
    {#if query}
      <button
        type="button"
        class="-mr-1 grid size-6 place-items-center rounded-md hover:bg-wash hover:text-ink"
        aria-label="Очистить"
        onmousedown={(e) => e.preventDefault()}
        onclick={() => {
          query = ''
          input.focus()
        }}
      >
        <Icon name="close" size={14} />
      </button>
    {/if}
  </label>

  {#if open && query}
    <ul id="search-results" role="listbox" class="mt-1.5 flex flex-col gap-0.5">
      {#each results as result, i (result.station.id)}
        <li role="option" aria-selected={i === active}>
          <!-- mousedown is cancelled so the input keeps focus until the click lands -->
          <button
            type="button"
            tabindex="-1"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm {i === active
              ? 'bg-wash'
              : ''}"
            onmousedown={(e) => e.preventDefault()}
            onmouseenter={() => (active = i)}
            onclick={() => pick(result.station.id)}
          >
            <span class="min-w-0 flex-1 truncate" class:text-muted={result.station.planned}>{result.name}</span>
            <span class="flex gap-0.5">
              {#each result.station.lines as line}
                <LineBadge {line} />
              {/each}
            </span>
          </button>
        </li>
      {:else}
        <li class="px-2.5 py-1.5 text-sm text-muted">Ничего не найдено</li>
      {/each}
    </ul>
  {/if}
</div>
