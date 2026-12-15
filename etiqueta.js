/* Etiquetas 40 x 30 mm a 203 dpi = 320 x 240 px (Phomemo M110). Margen de seguridad: la cabeza de impresión recorta los bordes,
   así que todo el contenido queda dentro de un recuadro de 16 px a los lados y 12 px arriba y abajo.
   Tipos: nota con QR (render), entrega y garantía (renderEntrega), nota completa en texto, sin internet y sin teléfono (renderTexto), pieza (renderPieza). */
(function () {
  'use strict';
  var W = 320, H = 240, MX = 16, MY = 12, CW = W - 2 * MX, CH = H - 2 * MY;
  var LOGO = new Image(), LOGO_OK = false, LOGO_R = 0.545;
  LOGO.onload = function () { LOGO_OK = true; };
  LOGO.src = 'data:image/png;base64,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';
  var CF = '"Barlow Condensed", Arial Narrow, sans-serif', BF = 'Barlow, Arial, sans-serif';
  function cut(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function fit(x, s, font, maxW) { x.font = font; if (x.measureText(s).width <= maxW) return s; while (s.length > 1 && x.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
  var BR = null; /* logo de la marca de la primera máquina (si hay); se dibuja en blanco y negro a la derecha del encabezado */
  function brandOf(n, U) { var i, m = (n && n.maquinas) || []; for (i = 0; i < m.length; i++) { var im = U && U.brandImg ? U.brandImg(m[i].marca) : null; if (im) return im; } return null; }
  function brandMark(x, im, bx, by, bw, bh) {
    var k = Math.min(bw / im.naturalWidth, bh / im.naturalHeight), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h), a = d.data, i, v;
    for (i = 0; i < a.length; i += 4) { v = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2] < 175 ? 0 : 255; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; }
    g.putImageData(d, 0, 0); x.drawImage(c, bx + bw - w, by + Math.round((bh - h) / 2));
  }
  function logo(x, px, py, w) { if (LOGO_OK) x.drawImage(LOGO, px, py, w, Math.round(w * LOGO_R)); return Math.round(w * LOGO_R); }
  function blank() { var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.textBaseline = 'top'; return { c: c, x: x }; }
  function linkFor(n) {
    var c = window.TALLERCITO_CONFIG || {};
    return c.linkBase && n && n.qrToken && !n.qrRevocado ? String(c.linkBase) + encodeURIComponent(n.qrToken) : '';
  }
  function summaryLines(n, maxItems, U) {
    var cname = U.cname, fmtDate = U.fmtDate, money = U.money, restoDe = U.restoDe;
    var L = ['EL TALLERCITO N.º ' + n.folio, cut(cname(n), 28) + ' · ' + fmtDate(n.fecha, { day: 'numeric', month: 'short', year: 'numeric' })];
    var items = [];
    (n.maquinas || []).forEach(function (m) {
      var nom = cut(((m.marca || '') + ' ' + (m.modelo || '')).trim(), 18);
      (m.items || []).forEach(function (i) { items.push((nom ? nom + ': ' : '') + cut(i.desc, 24)); });
    });
    (n.sueltos || []).forEach(function (i) { items.push((i.cant > 1 ? i.cant + '× ' : '') + cut(i.desc, 24)); });
    items.slice(0, maxItems).forEach(function (t) { L.push(t); });
    if (items.length > maxItems) L.push('+' + (items.length - maxItems) + ' más');
    L.push('Total ' + money(n.total) + ' · Resta ' + money(restoDe(n.total || 0, n.pagos)));
    var lk = linkFor(n); if (lk) L.push(lk);
    return L;
  }
  function labelQR(n, U) {
    var k, text, qr, lk = linkFor(n);
    if (lk) { qr = QR.encode(lk, 'M'); return { text: lk, qr: qr }; } /* solo el enlace: la cámara lo abre directo */
    for (k = 4; k >= 0; k--) { text = summaryLines(n, k, U).join('\n'); qr = QR.encode(text, 'L'); if (qr.version <= 9) return { text: text, qr: qr }; }
    return { text: text, qr: qr };
  }
  /* Encabezado común: logo + EL TALLERCITO + número, con una línea debajo. Devuelve la y donde empieza el contenido. */
  function header(x, titulo) {
    var lh = logo(x, MX, MY, 54);
    x.font = '700 15px ' + CF; x.fillText('EL TALLERCITO', MX + 60, MY, CW - 60);
    x.font = '700 30px ' + CF; x.fillText(titulo, MX + 60, MY + 14, BR ? CW - 60 - 104 : CW - 60);
    if (BR) brandMark(x, BR, W - MX - 100, MY + 10, 100, 34);
    var y = MY + Math.max(lh, 44) + 2; x.fillRect(MX, y, CW, 2); return y + 7;
  }
  /* QR a la izquierda (máx. 128 px) bajo el encabezado; los datos van a la derecha y el nombre del cliente debajo, en su propio renglón. */
  function frame(x, qr, y0) {
    var q = 1, px = Math.max(3, Math.floor(128 / (qr.size + 2 * q))), side = (qr.size + 2 * q) * px;
    QR.draw(x, qr, MX + q * px, y0 + q * px, px);
    var tx = MX + side + 12; return { tx: tx, tw: W - MX - tx, top: y0, bottom: y0 + side };
  }
  function nombre(x, U, n, f) {
    var y = Math.min(f.bottom + 5, H - MY - 24);
    x.font = '700 22px ' + CF; x.fillText(fit(x, U.cname(n), '700 22px ' + CF, CW), MX, y, CW); return y;
  }
  function renderLabel(n, U) {
    BR = brandOf(n, U); var b = blank(), x = b.x, r = labelQR(n, U), y0 = header(x, 'N.º ' + n.folio), f = frame(x, r.qr, y0), y = f.top + 2;
    x.font = '600 14px ' + BF; x.fillText(U.fmtDate(n.fecha, { day: 'numeric', month: 'short', year: 'numeric' }), f.tx, y, f.tw);
    var resta = U.restoDe(n.total || 0, n.pagos);
    x.fillText('Total ' + U.money(n.total), f.tx, y + 22, f.tw);
    x.font = '700 16px ' + BF; x.fillText(resta > 0 ? 'Resta ' + U.money(resta) : 'PAGADA', f.tx, y + 44, f.tw);
    if (linkFor(n)) { x.font = '600 11px ' + BF; x.fillText('Escanea el QR', f.tx, y + 72, f.tw); x.fillText('para ver el estado', f.tx, y + 85, f.tw); }
    nombre(x, U, n, f);
    return { canvas: b.c, text: r.text, version: r.qr.version };
  }
  function renderEntrega(n, U) {
    BR = brandOf(n, U); var fmtDate = U.fmtDate, lk = linkFor(n) || ('N.º ' + n.folio), b = blank(), x = b.x, qr = QR.encode(lk, 'M'), y0 = header(x, 'N.º ' + n.folio), f = frame(x, qr, y0), y = f.top + 2;
    x.font = '600 13px ' + BF;
    x.fillText(n.entregadoEn ? 'Entregada ' + fmtDate(n.entregadoEn, { day: 'numeric', month: 'short' }) : 'En el taller', f.tx, y, f.tw);
    x.font = '700 14px ' + BF; y += 22;
    x.fillText(U.garVence ? 'Garantía hasta' : (+n.garantiaDias > 0 ? 'Garantía ' + n.garantiaDias + ' días' : 'Sin garantía'), f.tx, y, f.tw);
    if (U.garVence) { x.font = '700 22px ' + CF; x.fillText(fmtDate(U.garVence, { day: 'numeric', month: 'short', year: 'numeric' }), f.tx, y + 18, f.tw); }
    x.font = '600 11px ' + BF; x.fillText('Escanea el QR', f.tx, f.top + 72, f.tw); x.fillText('para ver el estado', f.tx, f.top + 85, f.tw);
    nombre(x, U, n, f);
    return { canvas: b.c, text: lk, version: qr.version };
  }
  /* La nota completa en texto: se imprime aunque no haya internet ni teléfono del cliente. Si no cabe, sigue en otra etiqueta. */
  function renderTexto(n, U) {
    var money = U.money, fmtDate = U.fmtDate, rows = [];
    (n.maquinas || []).forEach(function (m) {
      rows.push({ h: ((m.marca || '') + ' ' + (m.modelo || '')).trim() || 'Máquina' });
      (m.items || []).forEach(function (i) { rows.push({ d: i.desc, c: +i.cant || 1, t: (+i.cant || 1) * (+i.precio || 0) }); });
    });
    (n.sueltos || []).forEach(function (i) { rows.push({ d: i.desc, c: +i.cant || 1, t: (+i.cant || 1) * (+i.precio || 0) }); });
    var RH = 17, resta = U.restoDe(n.total || 0, n.pagos), pages = [], cur = [], first = true;
    var cap1 = 5, capN = 8, capLast1 = 3, capLastN = 6;
    /* reparte las filas: la última página deja sitio al total */
    var rest = rows.slice();
    while (rest.length) {
      var capLast = pages.length === 0 ? capLast1 : capLastN, cap = pages.length === 0 ? cap1 : capN;
      if (rest.length <= capLast) { pages.push(rest); rest = []; } else { pages.push(rest.slice(0, cap)); rest = rest.slice(cap); }
    }
    if (!pages.length) pages.push([]);
    var out = [], total = pages.length;
    pages.forEach(function (pg, idx) {
      var b = blank(), x = b.x, y = MY, last = idx === total - 1;
      var lh = logo(x, MX, MY, 54);
      x.font = '700 15px ' + CF; x.fillText('EL TALLERCITO', MX + 60, MY, CW - 60);
      x.font = '700 30px ' + CF; x.fillText('N.º ' + n.folio + (total > 1 ? '  ' + (idx + 1) + '/' + total : ''), MX + 60, MY + 14, CW - 60);
      y = MY + Math.max(lh, 44) + 2; x.fillRect(MX, y, CW, 2); y += 5;
      if (idx === 0) {
        x.font = '700 18px ' + CF; x.fillText(fit(x, U.cname(n), '700 18px ' + CF, CW - 60), MX, y, CW - 60);
        x.font = '600 12px ' + BF; x.textAlign = 'right'; x.fillText(fmtDate(n.fecha, { day: 'numeric', month: 'short', year: '2-digit' }), W - MX, y + 3); x.textAlign = 'left'; y += 22;
      }
      pg.forEach(function (r) {
        if (r.h) { x.font = '700 13px ' + CF; x.fillText(fit(x, r.h.toUpperCase(), '700 13px ' + CF, CW), MX, y + 1, CW); }
        else {
          var p = money(r.t); x.font = '600 13px ' + BF; var pw = x.measureText(p).width;
          x.fillText(fit(x, (r.c > 1 ? r.c + '× ' : '') + r.d, '600 13px ' + BF, CW - pw - 8), MX, y, CW - pw - 8); x.textAlign = 'right'; x.fillText(p, W - MX, y); x.textAlign = 'left';
        }
        y += RH;
      });
      if (last) {
        var fy = H - MY - (idx === 0 ? 44 : 44);
        x.fillRect(MX, fy - 3, CW, 1);
        x.font = '700 16px ' + BF; x.fillText('Total ' + money(n.total), MX, fy);
        x.textAlign = 'right'; x.fillText(resta > 0 ? 'Resta ' + money(resta) : 'PAGADA', W - MX, fy); x.textAlign = 'left';
        x.font = '600 12px ' + BF;
        var ex = [];
        if (n.entregaFecha) ex.push('Entrega ' + fmtDate(n.entregaFecha, { day: 'numeric', month: 'short' }) + (n.entregaHora ? ' ' + n.entregaHora : ''));
        if (+n.garantiaDias > 0) ex.push('Garantía ' + n.garantiaDias + ' d');
        x.fillText(ex.join(' · ') || 'Gracias por su preferencia', MX, fy + 22, CW);
      } else { x.font = '600 11px ' + BF; x.textAlign = 'right'; x.fillText('continúa…', W - MX, H - MY - 12); x.textAlign = 'left'; }
      out.push(b.c);
    });
    return { canvases: out, canvas: out[0], text: 'Nota ' + n.folio + ' en texto (' + out.length + ' etiqueta' + (out.length > 1 ? 's' : '') + ')', version: 0 };
  }
  /* Etiqueta de pieza o refacción: código y descripción (el QR lleva solo el código para el lector). */
  function renderPieza(p, U) {
    BR = null;
    var b = blank(), x = b.x, qr = QR.encode(String(p.codigo), 'M'), y0 = header(x, fit(x, String(p.codigo), '700 30px ' + CF, CW - 60)), f = frame(x, qr, y0);
    x.font = '700 30px ' + CF;
    x.font = '600 14px ' + BF; x.fillText(({ S: 'Servicio', A: 'Accesorio', R: 'Refacción', C: 'Consumible' })[p.tipo] || '', f.tx, f.top + 2, f.tw);
    x.font = '700 20px ' + CF;
    var words = cut(p.desc, 70).split(' '), line = '', y = Math.min(f.bottom + 5, H - MY - 48), rows = 0;
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > CW && line) { if (rows < 2) x.fillText(line, MX, y + rows * 22, CW); rows++; line = w; } else line = t; });
    if (rows < 2) x.fillText(line, MX, y + rows * 22, CW);
    return { canvas: b.c, text: String(p.codigo), version: qr.version };
  }
  window.Etiqueta = { render: renderLabel, renderEntrega: renderEntrega, renderTexto: renderTexto, renderPieza: renderPieza, summaryLines: summaryLines };
})();
