import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    // Pin the dev server to the IPv4 loopback. Vite's default 'localhost'
    // binding resolved to ::1 only on this machine, leaving browsers that
    // try 127.0.0.1 first unable to connect; every browser falls back from
    // a refused ::1 to IPv4, so http://localhost:5173 works everywhere.
    // Loopback-only: no LAN exposure (host: '::' would bind all interfaces).
    host: '127.0.0.1',
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});
