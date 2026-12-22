import { db, pagos } from './db.js';

// Le pregunta a Mercado Pago por el pago y, si está aprobado, marca la venta.
export async function confirmar(paymentId) {
  const pago = await pagos().get({ id: paymentId });
  const id = pago.external_reference;
  const pedido = id && (await db.get(`pedido:${id}`));
  if (!pedido) return { estado: 'desconocido' };
  if (pago.status !== 'approved') return { estado: pago.status };
  if (pago.currency_id !== 'ARS' || pago.transaction_amount < pedido.total) return { estado: 'revisar' };

  let conflicto = false;
  for (const prenda of pedido.ids) {
    await db.hsetnx('vendidas', prenda, id);
    // Si la prenda ya figura vendida a otro pedido, hay que devolver este pago.
    if ((await db.hget('vendidas', prenda)) !== id) conflicto = true;
  }
  const estado = conflicto ? 'CONFLICTO: devolver pago' : 'pagado';
  await db.set(`pedido:${id}`, { ...pedido, estado, pago: String(pago.id) });
  await db.sadd('pagados', id);
  return { estado: conflicto ? 'revisar' : 'approved', pedido: id, prendas: pedido.ids };
}
