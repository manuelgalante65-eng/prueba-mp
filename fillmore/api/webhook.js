import { createHmac, timingSafeEqual } from 'node:crypto';
import { confirmar } from '../lib/confirmar.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const id = String(req.query['data.id'] || '');
  const partes = Object.fromEntries(String(req.headers['x-signature'] || '').split(',').map(p => p.trim().split('=')));
  const texto = `id:${id.toLowerCase()};request-id:${req.headers['x-request-id']};ts:${partes.ts};`;
  const esperado = createHmac('sha256', process.env.MP_WEBHOOK_SECRET || '').update(texto).digest('hex');
  const firma = Buffer.from(String(partes.v1 || ''));
  if (!process.env.MP_WEBHOOK_SECRET || firma.length !== esperado.length || !timingSafeEqual(firma, Buffer.from(esperado))) {
    return res.status(401).end();
  }
  if ((req.query.type || req.body?.type) !== 'payment') return res.status(200).end();
  // En Vercel se procesa antes de responder; si falla, Mercado Pago reintenta.
  try { await confirmar(id); res.status(200).end(); }
  catch (error) { console.error(error); res.status(500).end(); }
}
