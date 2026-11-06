# Design System — Viajes Roxana

Capa visual ligera para mantener consistencia en la interfaz. Los tokens viven en
`tailwind.config.js`.

Quien completa registro y fichas es un padre con poco manejo de tecnología, vista corta y poca confianza ante un texto confuso. Las pantallas familiares priorizan:

- un paso a la vez y etiquetas cortas;
- texto grande y contrastado (el `Label` de auth usa `text-lg`, 18px);
- mensajes con ortografía correcta, que digan qué ocurrió y qué sigue.

El contexto operativo está en [flujo-sistema.md](flujo-sistema.md).

La organización distingue responsabilidades:

- `resources/js/Components/ui/`: primitivas visuales genéricas.
- `resources/js/Components/auth/`: composiciones exclusivas de autenticación.
- `resources/js/Layouts/`: estructura general de las páginas.
- `resources/js/Components/`: componentes legacy o con lógica de dominio.

## Tokens de marca

| Token | Clase Tailwind | Valor | Uso |
|---|---|---|---|
| Brand primary | `bg-brand`, `text-brand` | `#E53935` | Botones, pasos activos |
| Brand dark | `text-brand-dark`, `hover:bg-brand-dark` | `#D32F2F` | Títulos, hover, links |
| Brand navbar | `bg-brand-navbar` | `#d52e27` | Navbar autenticada |
| Surface cream | `bg-surface-cream` | `#F9F7F2` | Fondo de auth |
| Surface input | `bg-surface-input` | `#F5F5F5` | Inputs y selects |
| Radius auth | `rounded-auth` | `1.5rem` | Cards de login/registro |
| Radius input | `rounded-input` | `0.75rem` | Inputs, botones |
| Shadow auth | `shadow-auth-card` | — | Card flotante de auth |

## Componentes UI

Las primitivas genéricas se importan desde `@/Components/ui`:

```jsx
import { Button, Input, Label } from '@/Components/ui';
```

| Componente | Props principales | Cuándo usarlo |
|---|---|---|
| `Button` | `variant`, `size`, `fullWidth`, `loading` | Acciones principales y secundarias |
| `Input` | `leftIcon`, `rightElement`, `isFocused`, `wrapperClassName` | Campos de texto |
| `Select` | — | Listas desplegables |
| `Label` | `required` | Etiquetas de formulario. Tamaño por defecto: `text-lg` (18px), para lectura fácil en móvil. |
| `Checkbox` | — | Casillas de verificación |
| `FormError` | `message` | Mensajes de validación |
| `TextLink` | `href` | Links de marca (Inertia) |

## Componentes de autenticación

Iconos de Login/Registro y componentes `auth/`: `lucide-react` (misma librería que fichas).

- `Components/auth/AuthCard`: card de Login y Register.
- `Components/auth/AuthBrandHeader`: logo y slogan en pantallas de auth.
- `Components/auth/AuthSectionDivider`: separador con círculo central.
- `Components/auth/AuthSecurityBadge`: mensaje de confianza en pie de auth.
- `Components/auth/PasswordInput`: composición de `Input` con control de visibilidad.
- `Components/auth/OtpCodeInput`: seis casillas numéricas accesibles con avance, retroceso y pegado de código.
- `Components/auth/StepIndicator`: indicador del formulario de registro (pasos con etiquetas debajo).
- `Layouts/AuthLayout`: distribución split con imagen promocional.

## Variantes de Button

- `primary` — acción principal (rojo marca)
- `secondary` — acción secundaria (gris, ej. "Volver")
- `outline` — acción secundaria sobre fondo claro
- `ghost` — acción terciaria sin fondo
- `danger` — acción destructiva

## Feedback toast (éxito / error / advertencia)

Los mensajes feedback usan **SweetAlert2 toast** vía `resources/js/utils/swal.js`
(`showSuccess`, `showToast`):

- Posición: esquina (`top-end`)
- Barra de tiempo inferior (timer progress)
- Éxito: fondo verde, franja izquierda, check circular (`.swal-toast-success`)
- Error: mismo layout en rojo, ícono X (`.swal-toast-error`)
- Advertencia: mismo layout en ámbar, ícono de alerta (`.swal-toast-warning`)

En registro (paso 1: vacíos, formato y unicidad de correo/DNI/teléfono al Continuar; errores de envío) y en vinculación de hijo se reutilizan estos toasts.
El login OTP también los usa para código enviado, verificado, incorrecto, expirado, intentos agotados y errores del proveedor.
La ficha pública NFC (alumno y maleta) usa `showToast` para el aviso manual a padres que envían admin, TC o doctor. El botón verde «Enviar WhatsApp a Apoderado» abre el mismo modal con el select de itinerario. Si un administrador o TC abre cualquiera de las dos fichas con un modo NFC activo, `AutomaticModeResult` muestra el resultado automático en un recuadro: verde si entró a la cola, ámbar si ya fue procesado y rojo si no pudo programarse.
Mensajes a alumnos usa el mismo `Select` por día para el cronograma del grupo: al elegir un aviso, el texto se copia al recuadro.
Al guardar una ficha del hijo, Welcome muestra el toast de éxito (`flash.ficha_toast`) en el inicio, igual que el toast post-registro. El texto dice que esa ficha quedó guardada correctamente.
No crear toasts ad hoc con `Swal.fire` en páginas: reutilizar `showSuccess` / `showToast` / `showConfirm`.
`showWarning` sigue siendo un modal; la advertencia en esquina usa `showToast(..., 'warning')`.
Cuando el padre confirma la eliminación de su cuenta, el login no usa el toast de esquina. Muestra `showSuccessModal`: un SweetAlert2 centrado, con el check verde, el título «Cuenta eliminada exitosamente» y el texto de que la cuenta y los datos de su hijo ya no están.

## Botón flotante de WhatsApp

Componente de chrome global, no una primitiva de `ui/`:

- `Components/WhatsAppFloatButton`: círculo verde oficial (`#25D366`), esquina inferior derecha, `z-40` para quedar debajo de modales (`z-50`).
- Se monta en `app.jsx` (no en cada layout) para cubrir login, fichas públicas y sesión autenticada.
- El número llega como prop compartida `whatsapp_contact_phone` desde `WHATSAPP_CONTACT_PHONE`. Si está vacío, el botón no se renderiza.

## PDF de fichas

El PDF que se adjunta al WhatsApp al completar las fichas (`resources/views/fichas/completas-pdf.blade.php`) lleva el logo, el título «FICHA DEL ESTUDIANTE» y tres bloques: datos personales en rojo `#E23B32`, ficha médica en azul y ficha nutricional en verde. El margen de la hoja es el `padding` del `body` (16 mm arriba, 14 mm a los lados): en este DomPDF `@page { margin }` queda en cero y el contenido se pega al canto. El layout son tablas, porque no aplica flexbox. No es un componente React y no vive en `ui/`.

## Qué va y qué no va en `ui/`

**Sí:** botones, inputs, labels, mensajes de error y otros controles sin lógica de negocio.

**No:** layouts, componentes exclusivos de una funcionalidad o componentes con lógica de
negocio (`HijoTypeahead`, `GrupoTypeahead`, `PulseraTypeahead`, `MapboxMap`, `FichaSalud`). Los typeaheads de dominio reutilizan `TextInput` y filtran en el cliente; no se añade una primitiva genérica de combobox hasta que varios módulos necesiten la misma API.

## Migración gradual

Login y Register ya usan el Design System. El resto continúa temporalmente con componentes
legacy (`PrimaryButton`, `TextInput`, `Card`, etc.) para evitar una migración riesgosa de toda
la aplicación. Se migrarán módulo a módulo cuando sean modificados.

Durante la migración no se deben crear nuevas versiones duplicadas. Primero se amplía la
primitiva existente mediante una variante o una prop clara.

La pantalla en la que el padre autoriza una actividad usa letra grande, una tarjeta blanca y dos botones de pastilla. El texto puede llevar negrita y títulos. Si la autorización es para eliminar la cuenta, hay un solo botón y, debajo, un recuadro ámbar con la confirmación: el padre lee su nombre y el de su hijo antes del código. Ese formato no vive en `ui/`: lo arma el módulo de autorizaciones y el servidor es quien decide qué etiquetas se conservan.
