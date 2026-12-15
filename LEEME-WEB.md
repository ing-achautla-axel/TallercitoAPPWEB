# Tallercito Plus como app web (PWA)

La carpeta `www/` ya es la app web completa: se abre en el navegador y se puede "instalar" desde el menú (Agregar a pantalla de inicio).
Es la misma base que usa la APK, así que lo que se cambie aquí sirve para las dos.

## Cómo publicarla
1. Sube el contenido de `www/` a un hosting estático con HTTPS (Netlify, Cloudflare Pages o el hosting del sitio). En Netlify basta arrastrar la carpeta.
2. `_headers` ya trae las cabeceras de seguridad (CSP, anti-iframe). Netlify y Cloudflare Pages las leen solas. Si el hosting es otro, hay que copiarlas a su configuración.
3. Abre la dirección, entra con tu correo y comprueba que el rol se vea arriba ("Nombre · Administrador").

## Orden para cambiar los roles (importante)
1. Publicar la app nueva.
2. Correr `sql/06_cambio_de_roles.sql` en el SQL Editor de Supabase.
3. Pedir a cada persona que cierre sesión y vuelva a entrar.

## Qué ve cada rol
- Administrador: todo (notas, clientes, precios y costos, estadísticas, datos del taller, borrar).
- Operador: crea y edita notas y clientes; ve precios de venta; no ve costos, estadísticas ni datos del taller; no borra.
- Lector: solo consulta lo que ve el operador; no edita nada.

## Pendiente conocido (no es de esta entrega)
- Los costos todavía viajan en la base a todos los usuarios con sesión; la app los esconde, pero no están bloqueados en la base. Se corrige con la tabla de costos aparte (E0.2/E0.3).
- Falta activar en el panel de Supabase: Authentication > Passwords > protección contra contraseñas filtradas, y desactivar el registro público de usuarios.
- Las fuentes Cabin Italic no vienen en el zip; sin ellas la app usa Barlow cursiva. Copia los 4 archivos a `www/fonts/` como dice el LEEME de la APK.

## Fase 3 (avance)
- **Etiqueta con QR** (botón "Etiqueta con QR" dentro de la nota): imagen de 40 × 30 mm con el QR, el folio, la fecha, el total y lo que resta. El QR lleva un resumen que se lee sin internet (sin teléfono ni costos). Si en `config.js` se agrega `linkBase: 'https://.../n'`, se añade una última línea con el enlace a la nota.
- **Lector de códigos** (Shawty o cualquiera que escriba como teclado, por Bluetooth o USB): al escanear una etiqueta, la app abre la nota. No hace falta tocar nada antes.
- **Pendiente** (necesita la impresora Phomemo M110 en la mano): impresión directa por Bluetooth sin pasos intermedios (E3.3), y la prueba de equipo (E3.1). Por ahora la etiqueta se descarga o se comparte como imagen.
- **Pendiente:** la imagen de la nota descargable desde el QR (necesita guardarla en Supabase Storage con enlace público).

## Fase 4 (avance): CRM
- **Ficha del cliente** (toca cualquier cliente de la lista; la ven los tres roles): visitas, compras, promedio por visita, saldo por cobrar, máquinas con su último servicio, historial de notas y contactos hechos. El administrador y el operador pueden editar y crear una nota desde ahí.
- **Por contactar esta semana** (arriba de la lista de clientes): seguimiento de 7 a 21 días después de entregar una nota, y aviso de mantenimiento cuando una máquina lleva de 8 a 14 meses sin servicio. El botón WhatsApp abre el chat con el mensaje ya escrito y anota el contacto; «Ya lo contacté» lo anota sin enviar. Los plazos están en `CRM` dentro de `index.html`.
- **Etiquetas**: Empresa, Mayorista, Costurera, Frecuente y «Prospecto». Se asignan al editar el cliente y se filtran con los botones de la lista.
- **Pendiente:** logos de empresas y marcas (falta decidir a quién aplican).


## Seguimiento por QR y garantía (E3.2)
- `seguimiento.html` es la página pública a la que lleva el QR. Lee `seguimiento_qr(token)` (función de base de datos, sin sesión) y muestra estado, nota y garantía. No guarda datos del visitante.
- El token (32 caracteres al azar) se crea en el dispositivo al generar la primera etiqueta y viaja con la nota. Solo un administrador puede desactivarlo o reactivarlo.
- No expone costos, teléfono ni apellidos. SQL: `sql/11_qr_seguimiento_y_garantia.sql` (incluye cómo revertir).
