import { defineConfig } from "vitest/config";

export default defineConfig({
  // .js files here can hold JSX (Next.js style)
  esbuild: { loader: "jsx", include: /\.(js|jsx)$/, exclude: /node_modules/, jsx: "automatic" },
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000/" } },
    include: ["tests/**/*.test.js"],
    // Never the real API
    env: { NEXT_PUBLIC_API_BASE_URL: "http://api.test/api/", TZ: "Asia/Kolkata" },
    restoreMocks: true,
    unstubGlobals: true,
  },
});
