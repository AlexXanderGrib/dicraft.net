# DiCraft

Русскоязычная [страница сервера](https://www.dicraft.net/) на SvelteKit, Tailwind CSS и Bun. При сборке создаётся статический сайт. Страница работает без CMS, внешних шрифтов и ключей API.

Монорепозиторий использует Bun workspaces.

- `apps/site` — сайт `@dicraft/site`, включая страницы с картами.
- `apps/metro` — интерактивная схема `@dicraft/metro`, которую сайт встраивает по пути `/metro-map/`.

## Запуск

```sh
bun install --frozen-lockfile
bun run dev
```

Сайт запускается на `http://localhost:5173/`, а схема метро — на `http://127.0.0.1:5174/metro-map/`. При редактировании схемы её встроенная версия подхватывает изменения через локальный сервер метро.

## Проверка и сборка

```sh
bun run check
bun run build
bun run preview
```

Команда `bun run build` сначала собирает метро в `apps/metro/dist/`, затем включает его в статическую сборку сайта `apps/site/build/`. Команда `bun run build:metro` собирает схему отдельно. `bun run preview` открывает готовую сборку сайта.

## Фотографии

Список кадров, их подписи и точка фокуса для обрезки находятся в [apps/site/src/lib/photos.ts](./apps/site/src/lib/photos.ts). Первый кадр служит обложкой страницы. Для каждого кадра в [apps/site/static/photos](./apps/site/static/photos) лежат три WebP-файла.

- `<id>.webp` шириной 1920 пикселей
- `<id>-1080.webp` шириной 1080 пикселей
- `<id>-thumb.webp` размером 216 × 138 пикселей

Полные изображения загружаются при выборе кадра. Для предпросмотра ссылки используется [apps/site/static/cover.jpg](./apps/site/static/cover.jpg).

## Карты и публикация

- [Схема метро](https://www.dicraft.net/metro/) загружается со своего раздела сайта. Исходники в `apps/metro/` перенесены из `dicraft-metro-map` на коммите `7fb5e35`. Сеть станций и линий редактируется в `apps/metro/src/data/network.ts`.
- [Карта мира](https://www.dicraft.net/map/) показывает публичный обзор Kurapatkas. Minecraft-сервер выгружает BlueMap в `s3://www.dicraft.net/bluemap/` раз в сутки после ночного бэкапа и рестарта Minecraft. Ночное обслуживание начинается в 02:59 по Москве. Выгрузка включает тайлы обзора, интерфейс и пустые списки игроков и маркеров.
- Полная карта BlueMap доступна отдельно на [map.dicraft.net](https://map.dicraft.net/) после входа.

В `bun run dev` и `bun run preview` Vite загружает BlueMap из бакета по тому же пути `/bluemap/`.

GitHub Actions проверяет оба приложения, собирает сайт и публикует его в Yandex Object Storage при пуше в `main`. Выкладку также можно запустить вручную из [Deploy DiCraft](https://github.com/AlexXanderGrib/dicraft.net/actions/workflows/deploy.yml).

Для выкладки с рабочей машины выполните `AWS_PROFILE=yc ./scripts/publish-site.sh`. Сайт публикуется в бакет `www.dicraft.net`, где настроены перенаправления `/ru` и `/en`. Бакет `dicraft.net` перенаправляет на `https://www.dicraft.net/`.

Дополнение `scripts/minecraft-maintenance.bluemap.conf` запускает выгрузку после `minecraft-maintenance.service`. Юнит ждёт ответа встроенного веб-сервера BlueMap, затем запускает `scripts/publish-bluemap.sh` из `~/.local/bin/dicraft-publish-bluemap` с профилем AWS CLI `dicraft-bluemap`. Для ручного обновления обзора на Minecraft-сервере выполните `systemctl --user start dicraft-bluemap.service`.
