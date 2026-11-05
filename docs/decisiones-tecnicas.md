# Decisiones técnicas

Índice de decisiones de diseño vigentes en Viajes Roxana. El detalle por módulo vive en cada documento de `docs/modulos/`.

**Última revisión:** Octubre 2026

---

## Transversales

| Decisión | Por qué | Dónde se aplica |
| --- | --- | --- |
| Monolito Laravel + Inertia + React | Una sola app desplegable; CRUD sin API REST duplicada para la web | [arquitectura.md](./arquitectura.md) |
| Roles por flags/campos en `users` | Padres (`rol=1`), admin (`is_admin`), TC (`rol=3`), doctor (`rol=4`) sin tablas de rol separadas | Arquitectura, flujo-sistema |
| WhatsApp vía jobs / try-catch | Fallos de json.pe no deben impedir altas ni flujos críticos. Trazabilidad y el WhatsApp de la ficha NFC encolan el envío para no esperar la red | Registro, reset, vinculación, [trazabilidad.md](./modulos/trazabilidad.md), [pulseraNFC.md](./modulos/pulseraNFC.md) |
| `queue:work` bajo Supervisor en DigitalOcean | En campo la señal es baja y el uso tiene que ser rápido. El POST guarda y sigue; el worker envía correo y WhatsApp. Sin Supervisor, los jobs quedan en `jobs` | [flujo-sistema.md](./flujo-sistema.md), arquitectura |
| Pantallas de padre: simples, letra grande, ortografía cuidada | El apoderado tiene poco manejo tecnológico, vista corta y desconfía de un texto ambiguo o mal escrito. Un paso a la vez y confirmación clara | [design-system.md](./design-system.md), [flujo-padre.md](./flujo-padre.md) |
| Design System gradual (`Components/ui` + `auth/`) | Consistencia en auth sin migrar toda la app de golpe | [design-system.md](./design-system.md) |
| Toasts SweetAlert2 unificados (`swal.js`) | Mismo feedback en registro, login OTP y vinculación | Design system |
| Botón WhatsApp en `app.jsx` | Visible en toda la intranet sin repetirlo en cada layout | Design system, flujo-sistema |

---

## Autenticación y cuentas

| Decisión | Resumen | Doc |
| --- | --- | --- |
| Código de grupo solo en sesión | Habilita registro sin persistir el grupo en `users` | [register.md](./modulos/register.md) |
| Wizard de registro: un POST de alta + check de unicidad al Continuar | UX de 2 pasos sin borradores; el aviso de correo/DNI/teléfono ya usados aparece en el paso 1 | register |
| OTP de login con hash en `login_otps` | Acceso sin contraseña; un código vigente por usuario | [login.md](./modulos/login.md) |
| `PostLoginRedirector` compartido | Misma redirección por rol para password, OTP y middleware `guest` | login |
| `guest` en GET login + POST sin `guest` | GET redirige si hay sesión; POST permite cambiar de cuenta si Atrás restauró el formulario | login, arquitectura |
| Reset sin auto-login + respuesta ambigua | Estándar Breeze + anti-enumeración de correos | [recuperacion-contrasena.md](./modulos/recuperacion-contrasena.md) |
| WhatsApp de reset/bienvenida en job | No bloquea la respuesta HTTP | recuperacion, [whatsapp-registro.md](./modulos/whatsapp-registro.md) |

---

## Dominio operativo

| Decisión | Resumen | Doc |
| --- | --- | --- |
| Vinculación por pre-inscripción | El padre no crea hijos libres; confirma coincidencia única | [flujo-sistema.md](./flujo-sistema.md) |
| Padrón operable antes de vincular | `participantes.subgrupo_id` y `pulseras_nfc.participante_id` permiten preparar el viaje sin crear hijos ni padres ficticios | [subgrupos.md](./modulos/subgrupos.md), [pulseraNFC.md](./modulos/pulseraNFC.md) |
| Transferencia al vincular | La inscripción hereda el subgrupo y la pulsera conserva el token al pasar del padrón al hijo | flujo-sistema |
| Asignar alumnos por DNI o nombre | Admin resuelve subgrupo, NFC de alumno y etiquetas de maleta en una sola transacción, aunque el padre no haya registrado equipaje | [asignar-alumnos.md](./modulos/asignar-alumnos.md) |
| Pulsera NFC como select buscador | El inventario es largo; filtrar por nombre o token evita recorrer un `<select>` nativo | [asignar-alumnos.md](./modulos/asignar-alumnos.md) |
| Subgrupo como asignación operativa nullable | Puede decidirse antes sobre el padrón o después sobre la inscripción; retirarlo no elimina la plaza del viaje | [subgrupos.md](./modulos/subgrupos.md) |
| Trazabilidad por subgrupo activo | WhatsApp al padre y a contactos de emergencia con opt-in; un registro `trazabilidad` por hijo. El texto sale del itinerario del grupo (por fecha) y el tipo del mensaje decide el molde: seguimiento usa la plantilla fija; en camino, llegada y libre envían el texto con huecos. El POST encola jobs para no esperar a json.pe | [trazabilidad.md](./modulos/trazabilidad.md) |
| Mensajes directos a alumnos | Canal separado que usa `hijos.celular`. El texto se elige del cronograma del grupo (fecha y hora), compartido por todos sus subgrupos, o se escribe a mano. Reemplaza huecos y deduplica números. No usa el itinerario de padres, ni plantilla fija, ni GPS, porque no debe alterar la ubicación mostrada a la familia. Reutiliza la cola de WhatsApp y registra enviado/fallo en `notificaciones` | [mensajes-alumnos.md](./modulos/mensajes-alumnos.md) |
| Ubicación en Redis + job 03:00 | Última posición temporal; historial en MySQL | arquitectura, flujo-sistema |
| Ficha pública en `/ficha/{token}` y `/ficha/maleta/{token}` | Token NFC; vistas alumno vs maleta separadas. La maleta se asigna al alumno aunque aún no haya `equipaje`. El WhatsApp de admin, TC y doctor (ficha de alumno y de maleta) usa itinerario, mapa y la misma plantilla que trazabilidad, y se encola para no esperar a json.pe. Throttle `ficha-whatsapp`: 90/min con sesión para recorrer el bus, 5/min anónimo. El inventario puede liberar en lote las pulseras Asignadas | [pulseraNFC.md](./modulos/pulseraNFC.md) |
| Modo NFC activo al escanear | Un solo modo global. Si un administrador o TC abre la ficha del alumno o la de la maleta, se encola el mensaje de ese modo al padre y al primer contacto, una vez por estudiante y por día. Ambas fichas muestran si quedó en cola, ya estaba registrado o no pudo programarse. Doctor, padre y visitante no disparan el modo | [modos-nfc.md](./modulos/modos-nfc.md) |
| Excel de fichas NFC | Lista del filtro, sin paginar: Nro, nombre físico, destinatario, documento, grupo, subgrupo, estado, token y link público. El Nro es el orden del archivo | [pulseraNFC.md](./modulos/pulseraNFC.md), [asignar-alumnos.md](./modulos/asignar-alumnos.md) |
| Pagos + subtabla `pago_cuotas` | Obligación vs abonos; estado sincronizado por suma | [pago.md](./modulos/pago.md) |
| Fichas del hijo completas → Welcome `/` | Solo al terminar las 3 (o solo datos si el grupo no pide médicas). El padre no sabe qué hacer si se queda en el último formulario; el inicio muestra el siguiente paso | flujo-sistema, flujo-padre |
| Autorización de un cambio, aparte de las fichas | El padre responde sí o no sobre un texto congelado por versión, con código propio y comprobante. El PDF del mensaje es opcional: si va, el padre lo abre en el celular y el archivo entra en la huella. El WhatsApp de "falta tu autorización" sale con un botón, no al publicar. El texto admite negrita y títulos, pero el servidor quita color, tamaño libre y scripts para que no se pueda esconder una frase. No entra en el conteo de fichas y el silencio no autoriza. Cambiar el texto o el archivo pide otra respuesta | [autorizaciones.md](./modulos/autorizaciones.md) |
| 3 fichas al 100% → correo y WhatsApp en jobs | El aviso sale al cruzar a completo por primera vez, no en cada re-guardado. El WhatsApp adjunta el PDF de las 3 fichas en Base64 (`POST /send/media`); no se publica una URL. Si el archivo falla, se envía solo el texto. Fallo de SMTP o json.pe no deshace el guardado | flujo-sistema, flujo-padre |
| PDF de grupo en storage privado | El admin sube el archivo; `documentos_links` guarda `path` (no URL). La descarga pasa por ruta autenticada de Mis viajes | [flujo-sistema.md](./flujo-sistema.md) |
| Proveedores como catálogo mínimo | Select en pagos sin CRUD de proveedores aún | pago |

---

## Limitaciones aceptadas (con seguimiento)

Documentadas también en arquitectura / flujo-sistema:

- Tokens de API móvil construidos manualmente (no Sanctum personales).
- `password_hijo` comparado en texto plano.
- `MustVerifyEmail` no implementado pese a middleware `verified` en dashboards.
- Pantallas Inertia faltantes en `Inscripciones/Show` y `MisViajes/Show`.

---

## Cómo documentar una decisión nueva

1. Añadir sección «Decisiones técnicas» en el módulo correspondiente (usar [plantilla_modulo.md](./modulos/plantilla_modulo.md)).
2. Incluir fecha, por qué, y alternativa descartada.
3. Enlazar o resumir aquí si es transversal o afecta a más de un módulo.
