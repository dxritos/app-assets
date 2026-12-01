// Entrada para Cloudflare Workers (static assets + API). Reaproveita os handlers de functions/.
import * as device from './functions/api/device.js';
import * as auth from './functions/api/auth.js';
import * as playlists from './functions/api/playlists.js';
import * as backup from './functions/api/backup.js';
import * as admin from './functions/api/admin.js';
import * as meta from './functions/api/meta.js';
import * as diag from './functions/api/diag.js';
import * as status from './functions/api/status.js';

const routes = { '/api/device': device, '/api/auth': auth, '/api/playlists': playlists, '/api/backup': backup, '/api/admin': admin, '/api/meta': meta, '/api/diag': diag, '/api/status': status };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mod = routes[url.pathname.replace(/\/+$/, '')];
    if (!mod) {
      if (url.pathname.startsWith('/api/')) return Response.json({ error: 'Não encontrado.' }, { status: 404 });
      return env.ASSETS.fetch(request);
    }
    const m = request.method.charAt(0) + request.method.slice(1).toLowerCase();
    const handler = mod[`onRequest${m}`] || mod.onRequest;
    if (!handler) return Response.json({ error: 'Método não permitido.' }, { status: 405 });
    try {
      return await handler({ request, env, ctx });
    } catch (e) {
      console.error(e);
      return Response.json({ error: 'Erro interno. Tente novamente.' }, { status: 500 });
    }
  },
};
