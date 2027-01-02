import { access, cp, rm } from "node:fs/promises";

const dist = new URL("dist/", import.meta.resolve("@dicraft/metro/package.json"));
const staticFiles = new URL("../static/", import.meta.url);
const assets = new URL("../.static-build/", import.meta.url);

await access(new URL("index.html", dist));
await rm(assets, { recursive: true, force: true });
await cp(staticFiles, assets, { recursive: true });
await cp(dist, new URL("metro-map/", assets), { recursive: true });
