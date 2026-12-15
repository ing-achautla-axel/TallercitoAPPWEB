import { createClient } from 'npm:@supabase/supabase-js@2';

// Administración de usuarios del Tallercito. Solo la puede usar un administrador activo.
// La llave de servicio vive únicamente aquí (variable de entorno del servidor), nunca en la app.

const ORIGENES = ['https://ing-achautla-axel.github.io', 'http://localhost', 'https://localhost', 'capacitor://localhost', 'http://127.0.0.1'];
const DOMINIO = '@tallercito.app';
const ROLES = ['admin', 'operador', 'lector'];

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  const ok = ORIGENES.some((x) => o === x || o.startsWith(x + ':'));
  return {
    'Access-Control-Allow-Origin': ok ? o : ORIGENES[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

const usuarioOk = (s: unknown) => typeof s === 'string' && /^[a-z0-9][a-z0-9._-]{2,29}$/.test(s);
const claveOk = (s: unknown) => typeof s === 'string' && s.length >= 8 && s.length <= 72;
const uuidOk = (s: unknown) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Método no permitido' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const svc = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const auth = req.headers.get('Authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return json(req, 401, { error: 'Sin sesión' });

  // 1) Quién llama: se valida el token y se lee su perfil con sus propios permisos.
  const quien = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u, error: eu } = await quien.auth.getUser();
  if (eu || !u?.user) return json(req, 401, { error: 'Sesión no válida' });
  const { data: yo } = await quien.from('perfiles').select('id,rol,activo').eq('id', u.user.id).maybeSingle();
  if (!yo || yo.rol !== 'admin' || !yo.activo) return json(req, 403, { error: 'Solo un administrador puede hacer esto' });

  // 2) A partir de aquí se usa la llave de servicio, solo en este servidor.
  const adm = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, 400, { error: 'Solicitud no válida' }); }
  const accion = String(b.accion || '');
  const bitacora = (a: string, d: Record<string, unknown>) => adm.from('bitacora_admin').insert({ quien: yo.id, accion: a, detalle: d });

  const adminsActivos = async (excepto?: string) => {
    const { data } = await adm.from('perfiles').select('id').eq('rol', 'admin').eq('activo', true);
    return (data || []).filter((x) => x.id !== excepto).length;
  };

  try {
    if (accion === 'listar') {
      const { data: ps } = await adm.from('perfiles').select('id,email,nombre,rol,activo,creado_en').order('creado_en');
      const { data: us } = await adm.auth.admin.listUsers({ page: 1, perPage: 200 });
      const ult: Record<string, string | null> = {};
      (us?.users || []).forEach((x) => { ult[x.id] = x.last_sign_in_at || null; });
      return json(req, 200, { usuarios: (ps || []).map((p) => ({ ...p, ultimo_acceso: ult[p.id] || null })) });
    }

    if (accion === 'crear') {
      const usuario = String(b.usuario || '').trim().toLowerCase();
      const nombre = String(b.nombre || '').trim();
      const rol = String(b.rol || '');
      if (!usuarioOk(usuario)) return json(req, 400, { error: 'El usuario va en minúsculas, de 3 a 30 letras, números, punto, guion o guion bajo.' });
      if (!nombre || nombre.length > 60) return json(req, 400, { error: 'Escribe el nombre (hasta 60 letras).' });
      if (!ROLES.includes(rol)) return json(req, 400, { error: 'Rol no válido' });
      if (!claveOk(b.password)) return json(req, 400, { error: 'La contraseña debe tener de 8 a 72 caracteres.' });
      const email = usuario + DOMINIO;
      const { data: c, error: ec } = await adm.auth.admin.createUser({ email, password: String(b.password), email_confirm: true });
      if (ec || !c?.user) return json(req, 400, { error: /already|registered|exists/i.test(ec?.message || '') ? 'Ese usuario ya existe.' : 'No se pudo crear el usuario.' });
      const { error: ep } = await adm.from('perfiles').insert({ id: c.user.id, email, nombre, rol, activo: true });
      if (ep) { await adm.auth.admin.deleteUser(c.user.id); return json(req, 500, { error: 'No se pudo crear el perfil.' }); }
      await bitacora('crear_usuario', { id: c.user.id, email, rol });
      return json(req, 200, { ok: true, id: c.user.id, email });
    }

    // Las demás acciones actúan sobre un usuario existente.
    if (!uuidOk(b.id)) return json(req, 400, { error: 'Usuario no válido' });
    const id = String(b.id);
    const { data: obj } = await adm.from('perfiles').select('id,email,rol,activo').eq('id', id).maybeSingle();
    if (!obj) return json(req, 404, { error: 'No existe ese usuario' });

    if (accion === 'rol') {
      const rol = String(b.rol || '');
      if (!ROLES.includes(rol)) return json(req, 400, { error: 'Rol no válido' });
      if (id === yo.id) return json(req, 400, { error: 'No puedes cambiar tu propio rol.' });
      if (obj.rol === 'admin' && rol !== 'admin' && (await adminsActivos(id)) < 1) return json(req, 400, { error: 'Debe quedar al menos un administrador.' });
      const { error } = await adm.from('perfiles').update({ rol }).eq('id', id);
      if (error) return json(req, 500, { error: 'No se pudo cambiar el rol.' });
      await bitacora('cambiar_rol', { id, email: obj.email, de: obj.rol, a: rol });
      return json(req, 200, { ok: true });
    }

    if (accion === 'activo') {
      const activo = b.activo === true;
      if (id === yo.id) return json(req, 400, { error: 'No puedes desactivarte a ti mismo.' });
      if (!activo && obj.rol === 'admin' && (await adminsActivos(id)) < 1) return json(req, 400, { error: 'Debe quedar al menos un administrador.' });
      const { error } = await adm.from('perfiles').update({ activo }).eq('id', id);
      if (error) return json(req, 500, { error: 'No se pudo actualizar.' });
      await adm.auth.admin.updateUserById(id, { ban_duration: activo ? 'none' : '876000h' });
      await bitacora(activo ? 'reactivar_usuario' : 'desactivar_usuario', { id, email: obj.email });
      return json(req, 200, { ok: true });
    }

    if (accion === 'clave') {
      if (!claveOk(b.password)) return json(req, 400, { error: 'La contraseña debe tener de 8 a 72 caracteres.' });
      const { error } = await adm.auth.admin.updateUserById(id, { password: String(b.password) });
      if (error) return json(req, 500, { error: 'No se pudo cambiar la contraseña.' });
      await bitacora('restablecer_clave', { id, email: obj.email });
      return json(req, 200, { ok: true });
    }

    return json(req, 400, { error: 'Acción no válida' });
  } catch (_e) {
    return json(req, 500, { error: 'Error del servidor' });
  }
});
