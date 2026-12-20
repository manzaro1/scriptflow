import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: { alias: { "@": path.resolve("./src") } },
  build: { target: "es2021", minify: false, outDir: "dist-web", emptyOutDir: true },
});
