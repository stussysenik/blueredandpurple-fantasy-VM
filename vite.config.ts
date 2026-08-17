import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  build: {
    target: "es2022",
    sourcemap: true,
  },
  server: {
    port: 5273,
    host: true,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
