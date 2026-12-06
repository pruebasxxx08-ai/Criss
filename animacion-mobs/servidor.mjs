// Servidor local muy simple: sirve los archivos del proyecto para la vista previa y el render.
// Uso:  node servidor.mjs [puerto]   ->  abre http://localhost:8080 en tu navegador
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.css': 'text/css',
};

export function iniciarServidor(puerto = 0) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let url = decodeURIComponent(req.url.split('?')[0]);
      if (url === '/' || url === '/web') {
        // redirige (no solo sirve el html) para que las rutas relativas de la página funcionen
        res.writeHead(302, { Location: '/web/' });
        return res.end();
      }
      if (url.endsWith('/')) url += 'index.html';
      const ruta = path.normalize(path.join(raiz, url));
      if (!ruta.startsWith(raiz + path.sep)) {
        res.writeHead(403);
        return res.end();
      }
      fs.readFile(ruta, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end('no encontrado');
        }
        res.writeHead(200, {
          'Content-Type': tipos[path.extname(ruta)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(data);
      });
    });
    srv.listen(puerto, '127.0.0.1', () => resolve(srv));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.argv[2]) || 8080;
  iniciarServidor(puerto).then(() => console.log(`Vista previa en http://localhost:${puerto}`));
}
