# Sistema de diseño de Viajes Roxana

En pantallas familiares, prioriza la lectura en móvil: buen contraste, etiquetas cortas y una acción clara por paso. El mensaje debe indicar qué ocurrió y cómo continuar. Ver [flujo familiar](flujo-sistema.md#familia).

## Tokens y componentes

Los tokens viven en [`tailwind.config.js`](../tailwind.config.js): rojo de marca `brand` (`#E53935`), variante oscura `brand-dark` (`#D32F2F`) y barra `brand-navbar` (`#d52e27`); fondos `surface-cream` (`#F9F7F2`) y `surface-input` (`#F5F5F5`); radios `rounded-auth` (1,5 rem) y `rounded-input` (0,75 rem), y sombra `shadow-auth-card`. Se aplican como clases de Tailwind, por ejemplo `bg-brand` o `text-brand-dark`.

- [`Components/ui`](../resources/js/Components/ui/index.js) exporta `Button`, `Input`, `Select`, `Label`, `Checkbox`, `FormError` y `TextLink`. Importar desde `@/Components/ui`. `Label` usa `text-lg` (18 px con el tamaño base habitual).
- [`Button`](../resources/js/Components/ui/Button.jsx) tiene las variantes `primary`, `secondary`, `outline`, `ghost` y `danger`; admite `size`, `fullWidth`, `loading` y `loadingText`. `loading` deshabilita el botón y muestra un indicador. Por defecto es `type="button"`: para enviar un formulario declarar `type="submit"`.
- [`Components/auth`](../resources/js/Components/auth) contiene `AuthCard`, `AuthBrandHeader`, `AuthSectionDivider`, `AuthSecurityBadge`, `PasswordInput`, `OtpCodeInput` y `StepIndicator`. Login y registro usan [`AuthLayout`](../resources/js/Layouts/AuthLayout.jsx) y `lucide-react`. El campo OTP contempla avance, retroceso y pegado en seis casillas.
- Los selectores con lógica de viaje, como `HijoTypeahead`, `GrupoTypeahead` y `PulseraTypeahead`, quedan en el dominio, igual que mapas y fichas. Ampliar primitivas existentes con variantes claras y migrar pantallas gradualmente; aún hay componentes anteriores como `PrimaryButton` y `TextInput`.

## Mensajes y acciones

[`utils/swal.js`](../resources/js/utils/swal.js) centraliza SweetAlert2. `showSuccess` y `showToast` muestran avisos en la esquina (`top-end` por defecto), con barra de tiempo y estilos de éxito, error y advertencia. Para una acción que pide confirmación, usar `showConfirm`; `showWarning` es un diálogo, no un aviso de esquina. La confirmación posterior a la eliminación de cuenta en [Login](../resources/js/Pages/Auth/Login.jsx) usa el diálogo centrado `showSuccessModal`.

Registro, vinculación y login por OTP reutilizan los avisos; [Inicio](../resources/js/Pages/Welcome.jsx) muestra confirmaciones al registrar una cuenta o guardar fichas a partir de datos temporales de sesión. El WhatsApp manual de la ficha NFC usa un diálogo propio de selección del itinerario y un aviso de resultado. [`AutomaticModeResult`](../resources/js/Pages/FichaPublicaNfc/AutomaticModeResult.jsx) distingue en un recuadro el resultado del modo automático: en cola, ya procesado o no programado. La pantalla de respuesta de [autorizaciones](modulos/autorizaciones.md) compone sus propios controles y el servidor restringe el HTML admitido.

## Elementos compartidos fuera de `ui`

- [`WhatsAppFloatButton`](../resources/js/Components/WhatsAppFloatButton.jsx) se monta una vez en [`app.jsx`](../resources/js/app.jsx). Es un acceso flotante arrastrable, con posición inicial inferior derecha y `z-40`; se oculta si la propiedad compartida `whatsapp_contact_phone` no contiene dígitos. El servidor obtiene esa propiedad de la configuración de servicios (`WHATSAPP_CONTACT_PHONE`, con valor predeterminado en el código). Ver [Operación](operacion.md) para configurarlo.
- El [PDF de la ficha del estudiante](../resources/views/fichas/completas-pdf.blade.php) se genera con Blade y Dompdf, no con React. Incluye datos personales, ficha médica, nutrición y equipaje cuando corresponde. Usa tablas para la composición y el espaciado de página se aplica con `padding` en `body` porque el margen de `@page` no se aplica en este diseño.
