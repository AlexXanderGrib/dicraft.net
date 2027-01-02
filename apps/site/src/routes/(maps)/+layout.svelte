<script lang="ts">
  import { ArrowLeft, Map, TrainFront } from "@lucide/svelte";
  import { page } from "$app/state";
  import "../../app.css";

  let { children } = $props();
</script>

<main class="flex h-dvh flex-col">
  <header class="map-header">
    <a class="back" href="/" aria-label="На главную DiCraft">
      <ArrowLeft size={19} />
      <img src="/dicraft.svg" width="83" height="17" alt="DiCraft" />
    </a>
    <nav aria-label="Карты сервера">
      <a href="/metro/" aria-current={page.route.id?.endsWith("/metro") ? "page" : undefined}>
        <TrainFront size={18} /> Схема метро
      </a>
      <a href="/map/" aria-current={page.route.id?.endsWith("/map") ? "page" : undefined}>
        <Map size={18} /> Карта мира
      </a>
    </nav>
  </header>
  {@render children()}
</main>

<style>
  .map-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px clamp(12px, 4vw, 52px);
    border-bottom: 1px solid #ffffff24;
  }

  .map-header nav {
    display: flex;
    gap: 4px;
  }

  .map-header a {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    border-radius: 8px;
    padding-inline: 9px;
    font-size: clamp(12px, 3.3vw, 15px);
    white-space: nowrap;
  }

  .map-header .back {
    padding-left: 0;
  }

  .map-header a[aria-current="page"] {
    background: #ffcf4d1a;
    color: var(--color-gold);
  }

  .map-header a:hover {
    color: var(--color-gold);
  }

  @media (max-width: 360px) {
    .back img {
      width: 61px;
    }
  }
</style>
