import { db } from '../lib/db.js';

// Panel privado: usuario "admin", contraseña = variable ADMIN_PASSWORD.
export default async function handler(req, res) {
  const clave = process.env.ADMIN_PASSWORD;
  const esperado = 'Basic ' + Buffer.from(`admin:${clave}`).toString('base64');
  if (!clave || req.headers.authorization !== esperado) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Pedidos"');
    return res.status(401).end('Acceso restringido');
  }
  res.setHeader('Cache-Control', 'no-store');
  const ids = await db.smembers('pagados');
  const pedidos = ids.length ? await db.mget(...ids.map(i => `pedido:${i}`)) : [];
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(pedidos.map((p, n) => ({ pedido: ids[n], ...p })), null, 2));
}
