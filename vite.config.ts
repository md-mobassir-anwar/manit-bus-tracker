import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Plain client-side React app. No server, no SSR.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // lets you open the page from your phone on the same Wi-Fi
  },
});
