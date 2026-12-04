import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Local-only dev proxy so browser requests to localhost LLM servers
 * (LM Studio, Ollama, vLLM, LocalAI) work out of the box even without CORS enabled.
 * Strictly restricted to localhost / 127.0.0.1.
 */
function localLlmProxyPlugin(): Plugin {
  return {
    name: 'local-llm-proxy',
    configureServer(server) {
      server.middlewares.use('/__local_llm_proxy__', async (req, res) => {
        try {
          const parsedReqUrl = new URL(req.url || '', 'http://localhost');
          const target = parsedReqUrl.searchParams.get('target');
          if (!target) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing target parameter' }));
            return;
          }

          let targetUrl: URL;
          try {
            targetUrl = new URL(target);
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid target URL' }));
            return;
          }

          if (
            (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') ||
            (targetUrl.hostname !== 'localhost' && targetUrl.hostname !== '127.0.0.1')
          ) {
            res.statusCode = 403;
            res.end(JSON.stringify({ error: 'Proxy only allows localhost / 127.0.0.1 targets' }));
            return;
          }

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const bodyBuffer = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

          const forwardHeaders: Record<string, string> = {};
          if (req.headers['content-type']) {
            forwardHeaders['content-type'] = String(req.headers['content-type']);
          }
          if (req.headers['authorization']) {
            forwardHeaders['authorization'] = String(req.headers['authorization']);
          }

          const upstream = await fetch(targetUrl.toString(), {
            method: req.method || 'GET',
            headers: forwardHeaders,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuffer,
          });

          res.statusCode = upstream.status;
          const ct = upstream.headers.get('content-type');
          if (ct) res.setHeader('Content-Type', ct);
          const text = await upstream.text();
          res.end(text);
        } catch (err) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Local LLM proxy error',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localLlmProxyPlugin()],
});
