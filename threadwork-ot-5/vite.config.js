import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // In development, requests to /api are forwarded to the Express server,
    // so the browser sees one origin and no CORS setup is needed.
    proxy: { "/api": "http://localhost:4000" },
  },
});
