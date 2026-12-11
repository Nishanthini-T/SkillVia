// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { ConfigEnv, PluginOption } from "vite";

const nitroOptions = { preset: "cloudflare-module", inlineDynamicImports: false };

const baseConfig = defineConfig({
  vite: {
    resolve: { tsconfigPaths: true },
    server: { host: "127.0.0.1", port: 8081, strictPort: true },
  },
  nitro: nitroOptions,
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

function isTsconfigPathsPlugin(plugin: PluginOption) {
  if (!plugin || Array.isArray(plugin) || typeof plugin !== "object") return false;
  return "name" in plugin && plugin.name === "vite-tsconfig-paths";
}

export default async (env: ConfigEnv) => {
  const config = await baseConfig(env);
  return {
    ...config,
    plugins: (config.plugins ?? []).filter((plugin) => !isTsconfigPathsPlugin(plugin)),
  };
};
