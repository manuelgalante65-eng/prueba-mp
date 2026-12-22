import { db } from '../lib/db.js';
import { PRENDAS } from '../lib/catalogo.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const vendidas = Object.keys((await db.hgetall('vendidas')) || {});
  const ids = Object.keys(PRENDAS);
  const reservas = ids.length ? await db.mget(...ids.map(i => `reserva:${i}`)) : [];
  res.json({ vendidas, reservadas: ids.filter((id, n) => reservas[n] && !vendidas.includes(id)) });
}
