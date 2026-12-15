/* Etiqueta de la nota con QR (40 x 30 mm a 203 dpi = 320 x 240 px).
   El QR lleva un resumen legible sin internet (sin teléfono ni costos) y, si hay dirección configurada, una última línea con el enlace. */
(function () {
  'use strict';
  var W = 320, H = 240;
  function cut(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function linkFor(n) {
    var c = window.TALLERCITO_CONFIG || {};
    return c.linkBase && n && n.id ? String(c.linkBase).replace(/\/+$/, '') + '/' + encodeURIComponent(n.id) : '';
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
  /* Devuelve { text, qr } con el resumen más completo que quepa en un QR de hasta versión 9 (módulos de 4 px o más). */
  function labelQR(n, U) {
    var k, text, qr;
    for (k = 4; k >= 0; k--) {
      text = summaryLines(n, k, U).join('\n'); qr = QR.encode(text, 'L');
      if (qr.version <= 9) return { text: text, qr: qr };
    }
    return { text: text, qr: qr };
  }
  function renderLabel(n, U) {
    var cname = U.cname, fmtDate = U.fmtDate, money = U.money, restoDe = U.restoDe;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), r = labelQR(n, U), qr = r.qr, q = 1;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000';
    var px = Math.max(3, Math.floor(204 / (qr.size + 2 * q))), side = (qr.size + 2 * q) * px;
    QR.draw(x, qr, 6 + q * px, 6 + q * px, px);
    var tx = 6 + side + 8, tw = W - tx - 6;
    x.textBaseline = 'top';
    x.font = '700 15px "Barlow Condensed", Arial Narrow, sans-serif'; x.fillText('EL TALLERCITO', tx, 8, tw);
    x.font = '600 14px Barlow, Arial, sans-serif'; x.fillText('N.º', tx, 34, tw);
    x.font = '700 46px "Barlow Condensed", Arial Narrow, sans-serif'; x.fillText(String(n.folio), tx, 48, tw);
    x.font = '600 14px Barlow, Arial, sans-serif';
    x.fillText(fmtDate(n.fecha, { day: 'numeric', month: 'short' }), tx, 104, tw);
    var resta = restoDe(n.total || 0, n.pagos);
    x.fillText('Total ' + money(n.total), tx, 128, tw);
    x.font = '700 15px Barlow, Arial, sans-serif'; x.fillText(resta > 0 ? 'Resta ' + money(resta) : 'PAGADA', tx, 150, tw);
    x.font = '700 22px "Barlow Condensed", Arial Narrow, sans-serif'; x.fillText(cut(cname(n), 26), 8, 6 + side + 4, W - 16);
    return { canvas: c, text: r.text, version: qr.version };
  }
  window.Etiqueta = { render: renderLabel, summaryLines: summaryLines };
})();
