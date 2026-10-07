// Acceso al panel: una contraseña compartida guardada en la variable de entorno PANEL_PASSWORD.
import { createHash, timingSafeEqual } from 'node:crypto';

const huella = (texto) => createHash('sha256').update(String(texto ?? '')).digest();

export function claveValida(clave) {
  const esperada = process.env.PANEL_PASSWORD;
  if (!esperada || !clave) return false;
  return timingSafeEqual(huella(clave), huella(esperada));
}

// Uso en cada función: if (!autorizar(req, res)) return;
export function autorizar(req, res) {
  if (claveValida(req.headers['x-clave'])) return true;
  res.status(401).json({ error: 'Sesión vencida o contraseña incorrecta. Volvé a entrar.' });
  return false;
}

export function soloPost(req, res) {
  if (req.method === 'POST') return true;
  res.status(405).json({ error: 'Usá POST.' });
  return false;
}
