import { randomUUID } from 'node:crypto';
import { db, preferencias } from '../lib/db.js';
import { PRENDAS, ENVIOS, MINUTOS_RESERVA } from '../lib/catalogo.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { ids, comprador = {} } = req.body || {};
  const campos = ['nombre', 'dni', 'cel', 'mail', 'cp', 'envio',
    ...(comprador.envio === 'domicilio' ? ['provincia', 'ciudad', 'direccion'] : ['sucursal'])];
  const datos = Object.fromEntries(campos.map(c => [c, String(comprador[c] || '').trim().slice(0, 120)]));
  const lista = [...new Set(Array.isArray(ids) ? ids : [])];

  if (!lista.length || !lista.every(i => Object.hasOwn(PRENDAS, i)) ||
      !Object.hasOwn(ENVIOS, datos.envio) || Object.values(datos).some(v => !v)) {
    return res.status(400).json({ error: 'Revisá los datos del pedido.' });
  }

  const pedido = randomUUID();
  const vence = new Date(Date.now() + MINUTOS_RESERVA * 60000);
  const tomadas = [];
  const liberar = () => Promise.all(tomadas.map(i => db.del(`reserva:${i}`)));
  try {
    for (const id of lista) {
      const ok = await db.set(`reserva:${id}`, pedido, { nx: true, ex: MINUTOS_RESERVA * 60 });
      if (ok) tomadas.push(id);
      if (!ok || (await db.hget('vendidas', id))) {
        await liberar();
        return res.status(409).json({ error: 'Una de las prendas ya no está disponible.' });
      }
    }
    const total = lista.reduce((s, i) => s + PRENDAS[i].precio, ENVIOS[datos.envio]);
    await db.set(`pedido:${pedido}`, { ids: lista, datos, total, estado: 'pendiente', creado: new Date().toISOString() });

    const base = `https://${req.headers.host}`;
    const pref = await preferencias().create({ body: {
      items: [
        ...lista.map(i => ({ id: i, title: PRENDAS[i].nombre, quantity: 1, unit_price: PRENDAS[i].precio, currency_id: 'ARS' })),
        { id: 'envio', title: `Envío a ${datos.envio}`, quantity: 1, unit_price: ENVIOS[datos.envio], currency_id: 'ARS' },
      ],
      external_reference: pedido,
      back_urls: { success: `${base}/?pago=ok`, pending: `${base}/?pago=pendiente`, failure: `${base}/?pago=error` },
      auto_return: 'approved',
      binary_mode: true,
      payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
      expires: true,
      expiration_date_to: vence.toISOString(),
      statement_descriptor: 'FILLMORE',
    } });
    res.json({ url: pref.init_point });
  } catch (error) {
    console.error(error);
    await liberar();
    res.status(500).json({ error: 'No se pudo iniciar el pago. Probá de nuevo.' });
  }
}
