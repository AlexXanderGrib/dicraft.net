# DiCraft

Русскоязычная [страница сервера](https://www.dicraft.net/) на SvelteKit, Tailwind CSS и Bun. При сборке создаётся статический сайт. Страница работает без CMS, внешних шрифтов и ключей API.

## Запуск

```sh
bun install --frozen-lockfile
bun run dev
```

## Проверка и сборка

```sh
bun run check
bun run build
bun run preview
```

Локальный результат сборки находится в `build/`. На Vercel адаптер автоматически создаёт `.vercel/output/`. Команды сборки и перенаправления с `/ru` и `/en` на главную заданы в [vercel.json](./vercel.json).

## Фотографии

Список кадров, их подписи и точка фокуса для обрезки находятся в [src/lib/photos.ts](./src/lib/photos.ts). Первый кадр служит обложкой страницы. Для каждого кадра в [static/photos](./static/photos) лежат три WebP-файла.

- `<id>.webp` шириной 1920 пикселей
- `<id>-1080.webp` шириной 1080 пикселей
- `<id>-thumb.webp` размером 216 × 138 пикселей

Полные изображения загружаются при выборе кадра. Для предпросмотра ссылки используется [static/cover.jpg](./static/cover.jpg).

[Схема метро](https://metro.dicraft.net/) общедоступна. [Карта мира](https://map.dicraft.net/) требует входа в BlueMap.
