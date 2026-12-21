import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * oMLX vision proxy: forwards `/api/omlx/*` to the local oMLX server
 * (http://127.0.0.1:8000), injecting the API key server-side. The browser
 * app calls the proxy same-origin, so the key never reaches the page and
 * there are no CORS complications. The key comes from `OMLX_API_KEY` when
 * set, otherwise from the oMLX server's own settings.
 */
function omlxApiKey(): string | null {
  const fromEnv = process.env.OMLX_API_KEY;
  if (fromEnv !== undefined && fromEnv.length > 0) {
    return fromEnv;
  }
  try {
    const settings = JSON.parse(
      readFileSync(join(homedir(), '.omlx', 'settings.json'), 'utf8'),
    ) as { auth?: { api_key?: unknown } };
    const key = settings.auth?.api_key;
    return typeof key === 'string' && key.length > 0 ? key : null;
  } catch {
    return null;
  }
}

function omlxProxy(): Plugin {
  return {
    name: 'omlx-proxy',
    configureServer(server) {
      const key = omlxApiKey();
      if (key === null) {
        server.config.logger.warn(
          'omlx-proxy: no oMLX API key found — /api/omlx will return 503',
        );
      }
      server.middlewares.use(
        '/api/omlx',
        async (req, res) => {
          if (key === null) {
            res.statusCode = 503;
            res.end(
              JSON.stringify({
                error: { message: 'omlx-proxy has no API key configured' },
              }),
            );
            return;
          }
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(chunk as Buffer);
          }
          // connect strips the mount prefix, so req.url is the upstream path.
          const target = `http://127.0.0.1:8000${req.url ?? '/'}`;
          try {
            const upstream = await fetch(target, {
              method: req.method,
              headers: {
                'Content-Type':
                  (req.headers['content-type'] as string | undefined) ??
                  'application/json',
                Authorization: `Bearer ${key}`,
              },
              body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
            });
            res.statusCode = upstream.status;
            res.setHeader(
              'Content-Type',
              upstream.headers.get('content-type') ?? 'application/json',
            );
            res.end(Buffer.from(await upstream.arrayBuffer()));
          } catch {
            res.statusCode = 502;
            res.end(
              JSON.stringify({
                error: { message: 'oMLX server unreachable (is it running?)' },
              }),
            );
          }
        },
      );
    },
  };
}

export default defineConfig({
  plugins: [omlxProxy()],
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