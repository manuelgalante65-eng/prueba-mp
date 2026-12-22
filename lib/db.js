import { Redis } from '@upstash/redis';
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';

export const db = new Redis({
  url: process.env.STORAGE_KV_REST_API_URL,
  token: process.env.STORAGE_KV_REST_API_TOKEN,
});
const mp = () => new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });
export const preferencias = () => new Preference(mp());
export const pagos = () => new Payment(mp());
