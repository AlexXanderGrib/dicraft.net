import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type ProxyOptions } from "vite";

const blueMapProxy: ProxyOptions = {
  target: "https://storage.yandexcloud.net",
  changeOrigin: true,
  rewrite: (path) => `/www.dicraft.net${path}`,
};

export default defineConfig(({ command, isPreview }) => ({
  server: {
    proxy: {
      "/bluemap/": blueMapProxy,
      "/metro-map/": { target: "http://127.0.0.1:5174", ws: true },
    },
  },
  preview: {
    proxy: { "/bluemap/": blueMapProxy },
  },
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      files: { assets: command === "build" || isPreview ? ".static-build" : "static" },
      output: { bundleStrategy: "single" },
      inlineStyleThreshold: 32768,
      prerender: {
        handleHttpError({ status, path, referrer, message }) {
          // The Minecraft server publishes BlueMap directly to Object Storage.
          if (status === 404 && path === "/bluemap/index.html" && referrer === "/map/") return;
          throw new Error(message);
        },
      },
    }),
  ],
}));
