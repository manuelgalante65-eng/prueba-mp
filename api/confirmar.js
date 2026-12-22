import { confirmar } from '../lib/confirmar.js';

export default async function handler(req, res) {
  const id = String(req.query.payment_id || '');
  if (!/^\d+$/.test(id)) return res.status(400).end();
  try { res.json(await confirmar(id)); }
  catch (error) { console.error(error); res.status(502).end(); }
}
