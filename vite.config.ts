import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// L'app est servie sur https://davidoupas.github.io/stock-pieces/
export default defineConfig({ base: "/stock-pieces/", plugins: [react()] });
