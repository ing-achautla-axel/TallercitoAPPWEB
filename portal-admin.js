/* Tallercito Plus · administración del portal del cliente «Mi Taller».
   - En la ficha del cliente: activar el acceso, generar un PIN nuevo o desactivarlo (solo administradores).
   - Botón «Mi Taller» en Clientes: avisos, contenidos de Aprende, piezas compatibles, sugerencias y accesos.
   Todo pasa por las reglas de la base (RLS y funciones con permiso de administrador); esta pantalla solo las usa. */
(function () {
  'use strict';
  const A = window.TP_API; if (!A) return;
  const { esc, icon, toast, openDlg, closeDlg, dlgShell, confirmBox, isAdmin, sbAuthed, fmtTel, fmtDate, digits } = A;
  const CFG = window.TALLERCITO_CONFIG || {};
  const PORTAL_URL = CFG.portalUrl || 'https://ing-achautla-axel.github.io/el-tallercito.com/mi-taller/';
  const $ = (s, r = document) => r.querySelector(s);
  const rpc = (fn, args) => sbAuthed('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args || {}), timeout: 15000 });
  const rest = (path, opts) => sbAuthed('/rest/v1/' + path, Object.assign({ timeout: 15000 }, opts || {}));
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const okUrl = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || ''));
  const fecha = (iso, o) => iso ? fmtDate(String(iso).slice(0, 10), o || { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const hace = iso => { if (!iso) return 'nunca'; const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + d + ' días'; };
  const TIPOS = [['producto', 'Producto nuevo'], ['promocion', 'Promoción'], ['cierre', 'Cierre o horario'], ['recordatorio', 'Recordatorio']];
  const tipoTxt = t => (TIPOS.find(x => x[0] === t) || [0, t])[1];
  const PLAT = { youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', otro: 'Enlace' };
  const sinRed = e => toast((e && e.message) ? 'No se pudo: ' + e.message : 'No se pudo conectar. Revisa el internet.', true);

  const css = document.createElement('style');
  css.textContent = '.pt-box{display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:12px}' +
    '.pt-pin{font:700 34px/1 var(--mono,ui-monospace,monospace);letter-spacing:.18em;font-variant-numeric:tabular-nums;padding:6px 0}' +
    '.pt-row{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line)}' +
    '.pt-row:last-child{border-bottom:0}.pt-row>div{min-width:0;flex:1}.pt-row .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none}' +
    '.pt-row p{margin:4px 0 0;white-space:pre-wrap;word-break:break-word}.pt-off{opacity:.55}' +
    '.pt-thumb{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:6px;background:var(--line);flex:none}' +
    '.pt-checks{display:flex;flex-wrap:wrap;gap:6px 16px}.pt-checks label{display:flex;gap:6px;align-items:center;font-size:14px}' +
    '.pt-tabs{position:sticky;top:-1px;background:var(--surface);z-index:1;padding-bottom:6px}';
  document.head.appendChild(css);

  /* ───────── Ficha del cliente ───────── */
  let ESTADOS = null;
  async function estados(forzar) {
    if (!ESTADOS || forzar) { try { ESTADOS = (await rpc('portal_estados')) || {}; } catch (e) { ESTADOS = ESTADOS || {}; } }
    return ESTADOS;
  }
  function mensajeWA(nombre, tel, pin) {
    return 'Hola ' + nombre + ', ya tienes acceso a Mi Taller, tu espacio de El Tallercito. Ahí ves tus máquinas, tus notas, la garantía y novedades del taller.\n\n' +
      'Entra aquí: ' + PORTAL_URL + '\nTu número: ' + fmtTel(tel) + '\nTu PIN: ' + pin + '\n\nGuárdalo y no lo compartas. Si lo pierdes, pídenos uno nuevo.';
  }
  function waTo(tel, txt) { const d = digits(tel).slice(-10); return 'https://wa.me/52' + d + '?text=' + encodeURIComponent(txt); }

  async function pintarFicha(id, res) {
    const box = $('#fx-portal'); if (!box || !isAdmin()) return;
    const c = A.S.clientes[id]; if (!c) return;
    const st = (await estados())[id];
    let h = '<div class="pt-box"><span class="lbl">Mi Taller (portal del cliente)</span>';
    if (res && res.pin) {
      h += '<p class="sub">PIN nuevo. Solo se muestra esta vez; envíalo ahora.</p><div class="pt-pin num">' + esc(res.pin) + '</div>' +
        '<a class="btn primary" href="' + esc(waTo(res.telefono, mensajeWA(res.nombre, res.telefono, res.pin))) + '" target="_blank" rel="noopener">' + icon('chat') + 'Enviar acceso por WhatsApp</a>';
    } else if (st && st.activo) {
      h += '<p class="sub">Activo desde ' + esc(fecha(st.creado_en)) + '. Última entrada: ' + esc(hace(st.ultimo_acceso)) + '.</p>';
    } else {
      h += '<p class="sub">' + (st ? 'Desactivado.' : 'Sin acceso todavía.') + ' Al activarlo se genera un PIN y entra con su número' + (c.telefono ? ' ' + esc(fmtTel(c.telefono)) : '') + '.</p>';
    }
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      (st && st.activo ? '<button class="btn soft" data-act="pt-pin" data-id="' + esc(id) + '">Nuevo PIN</button><button class="btn danger" data-act="pt-off" data-id="' + esc(id) + '">Desactivar</button>'
        : '<button class="btn soft" data-act="pt-on" data-id="' + esc(id) + '">' + icon('check') + 'Activar Mi Taller</button>') + '</div></div>';
    box.innerHTML = h;
  }
  async function activar(id) {
    const c = A.S.clientes[id]; if (!c) return;
    if (digits(c.telefono).length < 10) { toast('El cliente necesita un teléfono de 10 dígitos.', true); return; }
    try {
      const r = await rpc('portal_activar', { p_cliente_id: id });
      if (!r || !r.ok) {
        const m = { sin_permiso: 'Solo un administrador puede activarlo.', sin_telefono: 'El cliente necesita un teléfono de 10 dígitos.', telefono_en_uso: 'Ese teléfono ya tiene Mi Taller con otro cliente' + (r && A.S.clientes[r.cliente_id] ? ' (' + A.S.clientes[r.cliente_id].nombre + ')' : '') + '.' };
        toast(m[r && r.error] || 'No se pudo activar.', true); return;
      }
      await estados(true); pintarFicha(id, r);
    } catch (e) { sinRed(e); }
  }

  /* ───────── Panel «Mi Taller» ───────── */
  const P = { tab: 'avisos', avisos: [], contenidos: [], sug: [], compat: {}, form: null, cargando: false };
  const TABS = [['avisos', 'Avisos'], ['aprende', 'Aprende'], ['compat', 'Compatibles'], ['sug', 'Sugerencias'], ['accesos', 'Accesos']];

  async function cargar(tab) {
    P.cargando = true; pintar();
    try {
      if (tab === 'avisos') P.avisos = await rest('avisos?select=*&order=creado_en.desc&limit=200') || [];
      else if (tab === 'aprende') P.contenidos = await rest('contenidos?select=*&order=orden.asc,creado_en.desc&limit=300') || [];
      else if (tab === 'sug') P.sug = await rest('portal_sugerencias?select=*&order=creado_en.desc&limit=200') || [];
      else if (tab === 'compat') { const r = await rest('catalogo?select=codigo,compatibles&limit=2000') || []; P.compat = {}; r.forEach(x => { P.compat[x.codigo] = x.compatibles || []; }); }
      else if (tab === 'accesos') await estados(true);
    } catch (e) { sinRed(e); }
    P.cargando = false; pintar();
  }
  function abrirPanel() {
    if (!isAdmin()) return;
    P.form = null;
    openDlg('portal', dlgShell('Mi Taller', '<div id="pt-body"></div>', '<a class="btn soft" href="' + esc(PORTAL_URL) + '" target="_blank" rel="noopener">Abrir Mi Taller</a>'));
    cargar(P.tab);
  }
  const nombreCli = id => (A.S.clientes[id] && A.S.clientes[id].nombre) || 'Cliente';

  function vistaAvisos() {
    if (P.form) return formAviso();
    let h = '<button class="btn primary" data-act="pt-av-new">' + icon('plus') + 'Nuevo aviso</button>';
    if (!P.avisos.length) return h + '<div class="empty"><strong>Sin avisos</strong><span>Por ejemplo: «Cerramos el 25 de diciembre» o «Llegaron agujas para industrial».</span></div>';
    return h + '<div>' + P.avisos.map(a => {
      const vig = a.activo && (!a.hasta || a.hasta >= hoy()) && a.desde <= hoy();
      const aud = a.audiencia === 'todos' ? 'Todos' : a.audiencia === 'etiqueta' ? 'Etiqueta ' + a.etiqueta : nombreCli(a.cliente_id);
      const donde = [a.en_portal && 'Mi Taller', a.en_sitio && 'sitio', a.en_qr && 'página del QR'].filter(Boolean).join(', ');
      return '<div class="pt-row' + (vig ? '' : ' pt-off') + '"><div><span class="tg">' + esc(tipoTxt(a.tipo)) + '</span><strong>' + esc(a.titulo) + '</strong>' +
        (a.cuerpo ? '<p class="sub">' + esc(a.cuerpo) + '</p>' : '') +
        '<p class="sub">' + esc(fecha(a.desde)) + (a.hasta ? ' al ' + esc(fecha(a.hasta)) : ', sin fin') + ' · ' + esc(aud) + ' · ' + esc(donde || 'oculto') + (a.activo ? '' : ' · pausado') + '</p></div>' +
        '<div class="acts"><button class="btn sm" data-act="pt-av-edit" data-id="' + a.id + '">Editar</button><button class="btn sm" data-act="pt-av-tog" data-id="' + a.id + '">' + (a.activo ? 'Pausar' : 'Activar') + '</button>' +
        '<button class="icon-btn sm" data-act="pt-av-del" data-id="' + a.id + '" aria-label="Eliminar aviso">' + icon('trash') + '</button></div></div>';
    }).join('') + '</div>';
  }
  function formAviso() {
    const f = P.form, tags = A.TAGS || [];
    const clientes = Object.keys(A.S.clientes).map(id => [id, A.S.clientes[id].nombre]).sort((x, y) => String(x[1]).localeCompare(String(y[1])));
    return '<div class="view" style="gap:12px"><div class="grid2"><div class="field"><label for="pa-tipo">Tipo</label><select id="pa-tipo" data-pf="tipo">' + TIPOS.map(t => '<option value="' + t[0] + '"' + (f.tipo === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="pa-aud">Para quién</label><select id="pa-aud" data-pf="audiencia"><option value="todos"' + (f.audiencia === 'todos' ? ' selected' : '') + '>Todos los clientes</option><option value="etiqueta"' + (f.audiencia === 'etiqueta' ? ' selected' : '') + '>Clientes con una etiqueta</option><option value="cliente"' + (f.audiencia === 'cliente' ? ' selected' : '') + '>Un solo cliente</option></select></div></div>' +
      (f.audiencia === 'etiqueta' ? '<div class="field"><label for="pa-et">Etiqueta</label><select id="pa-et" data-pf="etiqueta">' + tags.map(t => '<option' + (f.etiqueta === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>' : '') +
      (f.audiencia === 'cliente' ? '<div class="field"><label for="pa-cl">Cliente</label><select id="pa-cl" data-pf="cliente_id"><option value="">Elige…</option>' + clientes.map(c => '<option value="' + esc(c[0]) + '"' + (f.cliente_id === c[0] ? ' selected' : '') + '>' + esc(c[1]) + '</option>').join('') + '</select></div>' : '') +
      '<div class="field"><label for="pa-t">Título</label><input id="pa-t" data-pf="titulo" maxlength="80" value="' + esc(f.titulo) + '" placeholder="Cerramos el 25 de diciembre"></div>' +
      '<div class="field"><label for="pa-c">Texto</label><textarea id="pa-c" data-pf="cuerpo" maxlength="600" rows="4" placeholder="Opcional">' + esc(f.cuerpo) + '</textarea></div>' +
      '<div class="grid2"><div class="field"><label for="pa-d">Desde</label><input id="pa-d" type="date" data-pf="desde" value="' + esc(f.desde) + '"></div><div class="field"><label for="pa-h">Hasta (opcional)</label><input id="pa-h" type="date" data-pf="hasta" value="' + esc(f.hasta || '') + '"></div></div>' +
      '<div class="field"><label for="pa-e">Botón con enlace (opcional)</label><input id="pa-e" data-pf="enlace" inputmode="url" value="' + esc(f.enlace || '') + '" placeholder="https://www.facebook.com/…"></div>' +
      '<div class="field"><span class="lbl">Imagen o portada (opcional)</span><div style="display:flex;gap:12px;align-items:center">' +
      (okUrl(f.imagen) ? '<img class="pt-thumb" style="width:160px" src="' + esc(f.imagen) + '" alt="Imagen del aviso">' : '<span class="pt-thumb" style="width:160px"></span>') +
      '<div class="view" style="gap:6px"><button class="btn sm soft" data-act="pt-av-buscar"' + (f.buscando ? ' disabled' : '') + '>' + (f.buscando ? 'Buscando portada…' : 'Usar portada del enlace') + '</button>' +
      '<label class="btn sm soft" for="pa-file">' + icon('upload') + 'Subir imagen</label><input id="pa-file" type="file" accept="image/*" hidden>' +
      (f.imagen ? '<button class="btn sm" data-act="pt-av-sinimg">Quitar imagen</button>' : '') + '</div></div>' +
      '<p class="sub">La portada se toma del enlace de Facebook, YouTube o TikTok. Para otros enlaces, sube la imagen.</p></div>' +
      '<div class="field"><span class="lbl">Dónde se ve</span><div class="pt-checks"><label><input type="checkbox" data-pf="en_portal"' + (f.en_portal ? ' checked' : '') + '>Mi Taller</label>' +
      (f.audiencia === 'todos' ? '<label><input type="checkbox" data-pf="en_sitio"' + (f.en_sitio ? ' checked' : '') + '>Sitio web</label><label><input type="checkbox" data-pf="en_qr"' + (f.en_qr ? ' checked' : '') + '>Página del QR</label>' : '') + '</div></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-act="pt-cancel">Cancelar</button><button class="btn primary" data-act="pt-av-save">Guardar aviso</button></div></div>';
  }
  async function guardarAviso() {
    const f = P.form;
    if (!String(f.titulo || '').trim()) { toast('Escribe el título del aviso.', true); return; }
    if (f.hasta && f.hasta < f.desde) { toast('La fecha final es antes del inicio.', true); return; }
    if (f.imagen && !okUrl(f.imagen)) { toast('La imagen debe ser un enlace que empiece con https://', true); return; }
    if (f.enlace && !okUrl(f.enlace)) { toast('El enlace debe empezar con https://', true); return; }
    if (f.audiencia === 'cliente' && !f.cliente_id) { toast('Elige el cliente.', true); return; }
    if (f.audiencia === 'etiqueta' && !f.etiqueta) f.etiqueta = (A.TAGS || [])[0];
    const o = { tipo: f.tipo, titulo: f.titulo.trim().slice(0, 80), cuerpo: String(f.cuerpo || '').trim().slice(0, 600), imagen: f.imagen || null, enlace: f.enlace || null,
      desde: f.desde || hoy(), hasta: f.hasta || null, audiencia: f.audiencia, etiqueta: f.audiencia === 'etiqueta' ? f.etiqueta : null, cliente_id: f.audiencia === 'cliente' ? f.cliente_id : null,
      en_portal: !!f.en_portal, en_sitio: f.audiencia === 'todos' && !!f.en_sitio, en_qr: f.audiencia === 'todos' && !!f.en_qr };
    try {
      if (f.id) await rest('avisos?id=eq.' + f.id, { method: 'PATCH', body: JSON.stringify(o) });
      else await rest('avisos', { method: 'POST', body: JSON.stringify(o) });
      toast('Aviso guardado'); P.form = null; cargar('avisos');
    } catch (e) { sinRed(e); }
  }

  function vistaAprende() {
    if (P.form) return formContenido();
    let h = '<p class="sub">Videos y enlaces para tus clientes: Facebook del Tallercito, YouTube o TikTok. Pega el enlace y se busca la portada.</p><button class="btn primary" data-act="pt-co-new">' + icon('plus') + 'Agregar video o enlace</button>';
    if (!P.contenidos.length) return h + '<div class="empty"><strong>Aún no hay contenidos</strong><span>Por ejemplo: cómo enhebrar, cómo cambiar la aguja, cuidados después del servicio.</span></div>';
    return h + '<div>' + P.contenidos.map(c => '<div class="pt-row' + (c.publicado ? '' : ' pt-off') + '">' +
      (okUrl(c.portada) ? '<img class="pt-thumb" src="' + esc(c.portada) + '" alt="" loading="lazy">' : '<span class="pt-thumb"></span>') +
      '<div><span class="tg">' + esc(PLAT[c.plataforma] || 'Enlace') + '</span><strong>' + esc(c.titulo) + '</strong>' + (c.descripcion ? '<p class="sub">' + esc(c.descripcion) + '</p>' : '') +
      ((c.marcas || []).length ? '<p class="sub">Para: ' + esc(c.marcas.join(', ')) + '</p>' : '') + (c.publicado ? '' : '<p class="sub">Oculto</p>') + '</div>' +
      '<div class="acts"><button class="btn sm" data-act="pt-co-edit" data-id="' + c.id + '">Editar</button><button class="icon-btn sm" data-act="pt-co-del" data-id="' + c.id + '" aria-label="Eliminar contenido">' + icon('trash') + '</button></div></div>').join('') + '</div>';
  }
  function formContenido() {
    const f = P.form;
    return '<div class="view" style="gap:12px"><div class="field"><label for="pc-u">Enlace del video</label><input id="pc-u" data-pf="url" inputmode="url" value="' + esc(f.url) + '" placeholder="https://www.facebook.com/maqts/videos/…"></div>' +
      '<button class="btn soft" data-act="pt-co-buscar"' + (f.buscando ? ' disabled' : '') + '>' + (f.buscando ? 'Buscando portada…' : 'Buscar portada y título') + '</button>' +
      '<div style="display:flex;gap:12px;align-items:center">' + (okUrl(f.portada) ? '<img class="pt-thumb" style="width:160px" src="' + esc(f.portada) + '" alt="Portada">' : '<span class="pt-thumb" style="width:160px"></span>') +
      '<div class="view" style="gap:6px"><label class="btn sm soft" for="pc-file">' + icon('upload') + 'Subir portada</label><input id="pc-file" type="file" accept="image/*" hidden>' +
      (f.portada ? '<button class="btn sm" data-act="pt-co-sinport">Quitar portada</button>' : '') + '</div></div>' +
      '<div class="field"><label for="pc-t">Título</label><input id="pc-t" data-pf="titulo" maxlength="100" value="' + esc(f.titulo) + '"></div>' +
      '<div class="field"><label for="pc-d">Descripción corta (opcional)</label><textarea id="pc-d" data-pf="descripcion" maxlength="300" rows="3">' + esc(f.descripcion) + '</textarea></div>' +
      '<div class="grid2"><div class="field"><label for="pc-m">Marcas (opcional, separadas por coma)</label><input id="pc-m" data-pf="marcasTxt" value="' + esc(f.marcasTxt) + '" placeholder="Singer, Brother"></div>' +
      '<div class="field"><label for="pc-o">Orden</label><input id="pc-o" data-pf="orden" inputmode="numeric" value="' + esc(f.orden) + '"></div></div>' +
      '<div class="pt-checks"><label><input type="checkbox" data-pf="publicado"' + (f.publicado ? ' checked' : '') + '>Visible para los clientes</label></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-act="pt-cancel">Cancelar</button><button class="btn primary" data-act="pt-co-save">Guardar</button></div></div>';
  }
  const platDe = u => { try { const h = new URL(u).hostname; return /(^|\.)(youtube\.com|youtu\.be)$/.test(h) ? 'youtube' : /(^|\.)tiktok\.com$/.test(h) ? 'tiktok' : /(^|\.)(facebook\.com|fb\.watch)$/.test(h) ? 'facebook' : 'otro'; } catch (e) { return 'otro'; } };
  /* Busca la portada de un enlace (YouTube, TikTok o Facebook) y la guarda en el campo indicado del formulario. */
  async function buscarPortada(campoUrl, campoImg) {
    const f = P.form, url = String(f[campoUrl] || '').trim();
    if (!okUrl(url)) { toast('Primero pega un enlace que empiece con https://', true); return; }
    if (platDe(url) === 'otro') { toast('La portada automática funciona con Facebook, YouTube y TikTok. Sube la imagen.', true); return; }
    f.buscando = true; pintar();
    try {
      const r = await sbAuthed('/functions/v1/contenido-portada', { method: 'POST', body: JSON.stringify({ url }), timeout: 25000 });
      if (campoImg === 'portada') f.plataforma = (r && r.plataforma) || platDe(url);
      if (r && r.portada) f[campoImg] = r.portada;
      if (r && r.titulo && !String(f.titulo || '').trim()) f.titulo = String(r.titulo).slice(0, campoImg === 'portada' ? 100 : 80);
      toast(r && r.portada ? 'Portada lista' : 'No se encontró la portada; puedes subirla tú.', !(r && r.portada));
    } catch (e) { sinRed(e); }
    f.buscando = false; pintar();
  }
  async function subirPortada(file, campo) {
    if (!file || !/^image\//.test(file.type)) return;
    try {
      const img = await createImageBitmap(file);
      const w = Math.min(960, img.width), h = Math.round(img.height * w / img.width);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
      const blob = await new Promise(r => cv.toBlob(r, 'image/webp', 0.82));
      const ruta = 'manual/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + '.webp';
      await sbAuthed('/storage/v1/object/portadas/' + ruta, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/webp', 'x-upsert': 'false' }, timeout: 30000 });
      P.form[campo || 'portada'] = A.SUPABASE.url.replace(/\/+$/, '') + '/storage/v1/object/public/portadas/' + ruta; pintar(); toast('Imagen subida');
    } catch (e) { sinRed(e); }
  }
  async function guardarContenido() {
    const f = P.form;
    if (!okUrl(f.url)) { toast('El enlace debe empezar con https://', true); return; }
    if (!String(f.titulo || '').trim()) { toast('Escribe un título.', true); return; }
    const o = { titulo: f.titulo.trim().slice(0, 100), url: f.url.trim(), plataforma: f.plataforma || platDe(f.url), portada: okUrl(f.portada) ? f.portada : null,
      descripcion: String(f.descripcion || '').trim().slice(0, 300), marcas: String(f.marcasTxt || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 20),
      orden: parseInt(f.orden, 10) || 0, publicado: !!f.publicado };
    try {
      if (f.id) await rest('contenidos?id=eq.' + f.id, { method: 'PATCH', body: JSON.stringify(o) });
      else await rest('contenidos', { method: 'POST', body: JSON.stringify(o) });
      toast('Guardado'); P.form = null; cargar('aprende');
    } catch (e) { sinRed(e); }
  }

  function vistaCompat() {
    const items = Object.keys(A.S.catalogo).map(k => Object.assign({ codigo: k }, A.S.catalogo[k])).filter(x => x.tipo === 'A' || x.tipo === 'R').sort((a, b) => String(a.desc).localeCompare(String(b.desc)));
    if (!items.length) return '<div class="empty"><strong>Sin refacciones ni accesorios</strong><span>Agrégalos en Precios.</span></div>';
    return '<p class="sub">Escribe con qué máquinas funciona cada pieza, separadas por coma (por ejemplo: Singer 4423, Brother). En Mi Taller el cliente ve primero lo compatible con su máquina. Se guarda al salir del campo.</p>' +
      items.map(x => '<div class="field" style="padding:8px 0;border-bottom:1px solid var(--line)"><label for="cp-' + esc(x.codigo) + '"><b class="num">' + esc(x.codigo) + '</b> · ' + esc(x.desc) + '</label>' +
        '<input id="cp-' + esc(x.codigo) + '" data-compat="' + esc(x.codigo) + '" value="' + esc((P.compat[x.codigo] || []).join(', ')) + '" placeholder="Todas las marcas"></div>').join('');
  }
  async function guardarCompat(codigo, txt) {
    const arr = String(txt || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 40);
    if ((P.compat[codigo] || []).join('|') === arr.join('|')) return;
    try { await rest('catalogo?codigo=eq.' + encodeURIComponent(codigo), { method: 'PATCH', body: JSON.stringify({ compatibles: arr }) }); P.compat[codigo] = arr; toast('Compatibilidad guardada'); }
    catch (e) { sinRed(e); }
  }

  function vistaSug() {
    if (!P.sug.length) return '<div class="empty"><strong>Sin sugerencias</strong><span>Aquí llegan los comentarios que los clientes envían desde Mi Taller.</span></div>';
    return P.sug.map(s => '<div class="pt-row' + (s.leida ? ' pt-off' : '') + '"><div><strong>' + esc(nombreCli(s.cliente_id)) + '</strong> <span class="sub">' + esc(fecha(s.creado_en)) + '</span><p>' + esc(s.texto) + '</p></div>' +
      '<div class="acts">' + (s.leida ? '' : '<button class="btn sm" data-act="pt-sg-leida" data-id="' + s.id + '">Leída</button>') + '</div></div>').join('');
  }
  function vistaAccesos() {
    const st = ESTADOS || {}; const ids = Object.keys(st).sort((a, b) => String(st[b].ultimo_acceso || '').localeCompare(String(st[a].ultimo_acceso || '')));
    if (!ids.length) return '<div class="empty"><strong>Nadie tiene Mi Taller todavía</strong><span>Actívalo desde la ficha de cada cliente.</span></div>';
    return '<p class="sub">' + ids.filter(i => st[i].activo).length + ' clientes con acceso activo.</p>' + ids.map(i => '<div class="pt-row' + (st[i].activo ? '' : ' pt-off') + '"><div><strong>' + esc(nombreCli(i)) + '</strong><p class="sub">' +
      (st[i].activo ? 'Activo' : 'Desactivado') + ' · última entrada ' + esc(hace(st[i].ultimo_acceso)) + '</p></div><div class="acts"><button class="btn sm" data-act="pt-ficha" data-id="' + esc(i) + '">Ficha</button></div></div>').join('');
  }

  function pintar() {
    const b = $('#pt-body'); if (!b || !A.DLG || A.DLG.type !== 'portal') return;
    const st = b.closest('.db'), y = st ? st.scrollTop : 0;
    const tabs = '<div class="chips pt-tabs" role="tablist">' + TABS.map(t => '<button class="chip' + (P.tab === t[0] ? ' on' : '') + '" role="tab" aria-selected="' + (P.tab === t[0]) + '" data-act="pt-tab" data-v="' + t[0] + '">' + t[1] +
      (t[0] === 'sug' && P.sug.some(s => !s.leida) ? ' <span class="ct">' + P.sug.filter(s => !s.leida).length + '</span>' : '') + '</button>').join('') + '</div>';
    const v = P.cargando ? '<div class="empty"><span>Cargando…</span></div>' :
      P.tab === 'avisos' ? vistaAvisos() : P.tab === 'aprende' ? vistaAprende() : P.tab === 'compat' ? vistaCompat() : P.tab === 'sug' ? vistaSug() : vistaAccesos();
    b.innerHTML = '<div class="view" style="gap:12px">' + tabs + v + '</div>';
    if (st && !P.form) st.scrollTop = y;
  }

  /* ───────── Eventos ───────── */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act^="pt-"]'); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'pt-panel') abrirPanel();
    else if (a === 'pt-on' || a === 'pt-pin') {
      const n = A.S.clientes[id] ? A.S.clientes[id].nombre : 'el cliente';
      confirmBox(a === 'pt-on' ? 'Se creará el acceso a Mi Taller para ' + n + ' con un PIN nuevo.' : 'Se generará un PIN nuevo para ' + n + '. El anterior deja de funcionar y se cierran sus sesiones abiertas.',
        a === 'pt-on' ? 'Activar' : 'Generar PIN', () => activar(id), 'primary');
    }
    else if (a === 'pt-off') confirmBox('El cliente ya no podrá entrar a Mi Taller y se cerrarán sus sesiones. Sus notas no cambian.', 'Desactivar', async () => {
      try { await rpc('portal_desactivar', { p_cliente_id: id }); await estados(true); pintarFicha(id); toast('Acceso desactivado'); } catch (x) { sinRed(x); }
    });
    else if (a === 'pt-ficha') { closeDlg(); setTimeout(() => A.openFicha(id), 40); }
    else if (a === 'pt-tab') { P.tab = b.dataset.v; P.form = null; cargar(P.tab); }
    else if (a === 'pt-cancel') { P.form = null; pintar(); }
    else if (a === 'pt-av-new') { P.form = { tipo: 'producto', audiencia: 'todos', etiqueta: (A.TAGS || [])[0], cliente_id: '', titulo: '', cuerpo: '', desde: hoy(), hasta: '', imagen: '', enlace: '', en_portal: true, en_sitio: false, en_qr: false }; pintar(); }
    else if (a === 'pt-av-edit') { const x = P.avisos.find(v => String(v.id) === id); if (x) { P.form = Object.assign({}, x, { hasta: x.hasta || '', imagen: x.imagen || '', enlace: x.enlace || '', cliente_id: x.cliente_id || '' }); pintar(); } }
    else if (a === 'pt-av-save') guardarAviso();
    else if (a === 'pt-av-tog') { const x = P.avisos.find(v => String(v.id) === id); if (x) rest('avisos?id=eq.' + x.id, { method: 'PATCH', body: JSON.stringify({ activo: !x.activo }) }).then(() => cargar('avisos'), sinRed); }
    else if (a === 'pt-av-del') confirmBox('Se eliminará este aviso.', 'Eliminar', () => rest('avisos?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }).then(() => cargar('avisos'), sinRed));
    else if (a === 'pt-co-new') { P.form = { url: '', titulo: '', descripcion: '', marcasTxt: '', orden: '0', publicado: true, portada: '', plataforma: '' }; pintar(); }
    else if (a === 'pt-co-edit') { const x = P.contenidos.find(v => String(v.id) === id); if (x) { P.form = Object.assign({}, x, { marcasTxt: (x.marcas || []).join(', '), orden: String(x.orden || 0), portada: x.portada || '' }); pintar(); } }
    else if (a === 'pt-co-buscar') buscarPortada('url', 'portada');
    else if (a === 'pt-av-buscar') buscarPortada('enlace', 'imagen');
    else if (a === 'pt-av-sinimg') { P.form.imagen = ''; pintar(); }
    else if (a === 'pt-co-sinport') { P.form.portada = ''; pintar(); }
    else if (a === 'pt-co-save') guardarContenido();
    else if (a === 'pt-co-del') confirmBox('Se eliminará este contenido de Aprende.', 'Eliminar', () => rest('contenidos?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }).then(() => cargar('aprende'), sinRed));
    else if (a === 'pt-sg-leida') rest('portal_sugerencias?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ leida: true }) }).then(() => cargar('sug'), sinRed);
  });
  const leer = t => t.type === 'checkbox' ? t.checked : t.value;
  document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.pf && P.form && A.DLG && A.DLG.type === 'portal') P.form[t.dataset.pf] = leer(t); });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.pf && P.form && A.DLG && A.DLG.type === 'portal') { P.form[t.dataset.pf] = leer(t); if (t.dataset.pf === 'audiencia') pintar(); }
    else if (t.id === 'pc-file' && t.files && t.files[0]) subirPortada(t.files[0], 'portada');
    else if (t.id === 'pa-file' && t.files && t.files[0]) subirPortada(t.files[0], 'imagen');
    else if (t.dataset && t.dataset.compat) guardarCompat(t.dataset.compat, t.value);
  });

  window.TP_PORTAL = { ficha: id => { if (isAdmin()) pintarFicha(id); } };
})();
