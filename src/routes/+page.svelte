<script lang="ts">
  import {
    ArrowLeft,
    ArrowRight,
    ArrowUpRight,
    Images,
    LockKeyhole,
    Map,
    TrainFront,
    X,
  } from "@lucide/svelte";
  import { tick } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { photos } from "../lib/photos";
  import "../app.css";

  const intro = "Здесь мы строим город с тихими дворами, небоскрёбами и собственной сетью метро.";
  const description = `DiCraft — сервер Minecraft. ${intro}`;
  const number = (n: number) => String(n).padStart(2, "0");
  const sourceSet = (id: string) => `/photos/${id}-1080.webp 1080w, /photos/${id}.webp 1920w`;
  let index = $state(0);
  let selected = $state(0);
  let current = $derived(photos[index]);
  let viewing = $state(false);
  let photoButton = $state<HTMLButtonElement>();
  let closeButton = $state<HTMLButtonElement>();
  let filmstrip: HTMLDivElement;
  let touch: Touch | undefined;

  $effect(() => {
    const thumb = filmstrip.children[index] as HTMLButtonElement;
    const left = thumb.offsetLeft - filmstrip.scrollLeft;
    if (left < 6 || left + thumb.offsetWidth > filmstrip.clientWidth - 6) {
      filmstrip.scrollTo({
        left: thumb.offsetLeft - (filmstrip.clientWidth - thumb.offsetWidth) / 2,
        behavior: prefersReducedMotion.current ? "instant" : "smooth",
      });
    }
  });

  async function select(next: number) {
    selected = (next + photos.length) % photos.length;
    const target = selected;
    if (target === index) return;

    // Keep the current photo in place until the next one is ready, even on a slow connection.
    const image = new Image();
    image.srcset = sourceSet(photos[target].id);
    try {
      await image.decode();
      if (target === selected) index = target;
    } catch {
      if (target === selected) selected = index;
    }
  }

  async function setViewing(open: boolean) {
    viewing = open;
    await tick();
    (open ? closeButton : photoButton)?.focus({ preventScroll: true });
  }

  function keydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && viewing) setViewing(false);
    if (event.key === "ArrowLeft") select(selected - 1);
    if (event.key === "ArrowRight") select(selected + 1);
  }

  function swipe(event: TouchEvent) {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    const dy = end.clientY - touch.clientY;
    touch = undefined;
    if (Math.abs(dx) > Math.max(44, 1.5 * Math.abs(dy))) select(selected - Math.sign(dx));
  }
</script>

<svelte:head>
  <title>DiCraft — сервер Minecraft</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="https://www.dicraft.net/" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="ru_RU" />
  <meta property="og:title" content="DiCraft — сервер Minecraft" />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="https://www.dicraft.net/" />
  <meta property="og:image" content="https://www.dicraft.net/cover.jpg" />
</svelte:head>

<svelte:window
  onkeydown={keydown}
  ontouchstart={(e) => {
    touch =
      e.touches.length === 1 && !filmstrip.contains(e.target as Node) ? e.touches[0] : undefined;
  }}
  ontouchend={swipe}
/>

<main class={["stage relative isolate flex min-h-svh flex-col overflow-hidden", { viewing }]}>
  <div class="scenery absolute inset-0 -z-20 overflow-hidden">
    {#key current.id}
      <img
        class="absolute inset-0 size-full object-cover"
        style:object-position={current.focus}
        srcset={sourceSet(current.id)}
        src="/photos/{current.id}.webp"
        alt={current.alt}
        fetchpriority="high"
        draggable="false"
        out:fade={{ duration: prefersReducedMotion.current ? 0 : 360 }}
      />
    {/key}
  </div>
  {#if viewing}
    <div class="viewer-head flex items-center justify-between">
      <h1 class="font-semibold">Фотографии DiCraft</h1>
      <button
        class="round"
        type="button"
        aria-label="Закрыть галерею"
        onclick={() => setViewing(false)}
        bind:this={closeButton}
      >
        <X />
      </button>
    </div>
    <div class="grow"></div>
  {:else}
    <header class="flex items-center justify-between">
      <div class="brand flex items-center">
        <img class="brand-icon" src="/mascot.svg" width="50" height="50" alt="" />
        <img class="brand-name" src="/dicraft.svg" alt="DiCraft" width="100" height="21" />
      </div>
      <nav class="flex items-center" aria-label="Карты сервера">
        <a
          href="https://metro.dicraft.net/"
          target="_blank"
          rel="noopener noreferrer"
          class="map-link"
        >
          <TrainFront class="nav-icon" size={21} />
          <span>Схема метро</span>
          <ArrowUpRight class="external" size={16} />
        </a>
        <a
          href="https://map.dicraft.net/"
          target="_blank"
          rel="noopener noreferrer"
          class="map-link"
        >
          <Map class="nav-icon" size={21} />
          <span class="relative">
            Карта мира
            <span class="hint absolute left-0 flex items-center gap-1 whitespace-nowrap">
              <LockKeyhole size={11} /> Нужен вход
            </span>
          </span>
          <ArrowUpRight class="external" size={16} />
        </a>
      </nav>
    </header>
    <div class="intro flex grow flex-col items-start justify-center">
      <p class="eyebrow flex items-center gap-3 uppercase">
        <svg width="26" height="22" viewBox="0 0 26 22" fill="currentColor" aria-hidden="true">
          <path d="M0 12h6v6H0zm10-5h6v6h-6zm10-5h6v6h-6z" />
        </svg>
        Minecraft-сервер
      </p>
      <h1>
        <img src="/dicraft.svg" alt="DiCraft" width="610" height="126" />
      </h1>
      <p class="blurb text-balance">{intro}</p>
      <button
        type="button"
        class="open flex items-center justify-center gap-3"
        onclick={() => setViewing(true)}
        bind:this={photoButton}
      >
        <Images size={22} strokeWidth={2.1} /> Смотреть фото
      </button>
    </div>
  {/if}

  <section
    class="controls flex items-center justify-between"
    aria-label="Фотографии сервера"
    aria-roledescription="Карусель"
  >
    <div class="navigation flex items-center">
      <div class="arrows flex gap-3">
        <button
          class="round"
          type="button"
          aria-label="Предыдущее фото"
          onclick={() => select(selected - 1)}
        >
          <ArrowLeft />
        </button>
        <button
          class="round"
          type="button"
          aria-label="Следующее фото"
          onclick={() => select(selected + 1)}
        >
          <ArrowRight />
        </button>
      </div>
      <div class="caption flex items-center" aria-live="polite" aria-atomic="true">
        <span class="counter flex items-baseline tabular-nums">
          {number(index + 1)} <span class="slash">/</span>
          <span class="total">{number(photos.length)}</span>
        </span>
        <span class="name">{current.name}</span>
      </div>
    </div>
    <div bind:this={filmstrip} class="filmstrip flex" role="group" aria-label="Выбрать фотографию">
      {#each photos as photo, i}
        <button
          class="thumb relative"
          type="button"
          aria-current={i === index ? "true" : undefined}
          aria-label={photo.name}
          onclick={() => select(i)}
        >
          <img
            src="/photos/{photo.id}-thumb.webp"
            alt=""
            width="216"
            height="138"
            class="size-full object-cover"
            draggable="false"
          />
        </button>
      {/each}
    </div>
  </section>
</main>
