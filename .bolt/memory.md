# Project memory

## Product intent & audience

- PWA móvil responsive para barbería "El Nuevo Estilo" (Perú, usuario barbero).
- Vistas: panel del barbero (PIN 4 dígitos, default 1234), ruta pública `/reservar` para clientes, y nueva vista pública de solo lectura `/tarjeta/:id` para cada cliente (accedida por QR/enlace).
- Núcleo: programa de fidelización con sellos y premios escalonados + sistema de reservas con confirmación por WhatsApp.
- Auth por `signInAnonymously()` automático; sin login visible para clientes.

## Brand personality & voice

- Barbería local, cercana y práctica; español informal pero profesional.
- Textos de fidelización tipo "EN CAMINO A corte gratis"; estados de premios "desbloqueado/bloqueado".

## Visual design & UX direction

- Paleta: crema #faf5f0, blanco, naranja vibrante #f97316 (CTAs principales en naranja).
- Barra de navegación inferior fija (móvil-first).
- Tarjeta de fidelidad (componente reutilizable compartido por panel, vista previa y vista pública): foto de barbería arriba; bloque "EN CAMINO A" + texto de recompensa debajo sobre fondo crema/blanco con acentos naranja; cuadrícula de sellos (default 10, 2 filas de 5) con el ícono elegido (poste, tijeras, máquina, estrella) en color vivo en sellos completados; sellos pendientes como círculos con línea punteada (los que otorgan premio muestran ícono de regalo tenue como pista).
- Indicadores de premios en la tarjeta: sello con premio marcado con ícono de regalo; lista de beneficios con estado desbloqueado/bloqueado.
- Regla fuerte del usuario: sin scroll horizontal ni elementos cortados en móviles estrechos; botones/campos apilados a ancho completo cuando no caben en fila.
- Enlace "TAMBORUTAS ↗" → https://tamborutas.vercel.app, integrado pero oculto por defecto; no aparece en la vista pública.

## Decisions, constraints & rationale

- Firebase (elegido por el usuario sobre Supabase); config hardcodeada en `src/firebase.ts` (proyecto `jersonbarberia`).
- Colecciones Firestore: `clientes`, `reservas`, `configuracion`; sincronización en tiempo real.
- Cliente: nombre, apellido, dirección; buscador en vivo por esos campos.
- Canje de premio reinicia sellos a 0 y suma 1 al contador de premios.
- Premios escalonados en `configuracion`: premio intermedio (texto editable, default "Descuento", opcional — si vacío solo hay premio final) con sello de desbloqueo configurable (opciones 2/3/5/7) y premio final en la meta (ej. "Corte gratis" en sello 10).
- Reserva: servicio (Corte Clásico / Corte + Barba / Servicio VIP), fecha, hora (horas reservadas bloqueadas), nombre; guarda en Firestore y abre `wa.me/{numero_barbero}` con mensaje prellenado; WhatsApp formato Perú `51XXXXXXXXX`.
- Personalización en `configuracion`: ícono del sello, color de fondo, meta (4/6/8/10), nombre del negocio, texto de recompensa, premios escalonados; con vista previa en vivo.
- Enlace TAMBORUTAS controlado por `showTamborutasLink` (bool, default `false`) en `configuracion`, interruptor en Ajustes. Posible campo legado con otro nombre; si el interruptor no funciona, revisar el documento.
- Pestaña Ajustes: cambio de PIN (valida PIN actual y nuevo de 4 dígitos), interruptor TAMBORUTAS, enlace a `/reservar` con abrir/copiar.
- Vista `/tarjeta/:id`: solo lectura, muestra tarjeta, sellos, premios y visitas registradas; incluye generación de QR (librería instalada para esto) y botón "Descargar mi tarjeta" como imagen (librería instalada); sin botones para modificar sellos ni acceso al panel. Rutas registradas en `App.tsx` junto a `/reservar`.
- Requisito externo: Auth anónima habilitada y reglas Firestore que permitan a anónimos autenticados leer/escribir.

## Open questions & assumptions

- Posible campo legado distinto a `showTamborutasLink` en `configuracion`; verificar en Firestore si el interruptor no muestra el enlace.
- Se asume reglas de Firestore ya permiten acceso anónimo; pendiente verificar si algo no persiste.
- La vista pública `/tarjeta/:id` se asume accesible sin autenticación (el ID del cliente actúa como token); pendiente considerar si requiere protección adicional.
- PIN por defecto 1234; configurable desde Ajustes.
- Disponibilidad de horas: lista fija de bloques horarios por día definida en el código.
- "Contadores del día" calculados por fecha de hoy en las colecciones correspondientes.