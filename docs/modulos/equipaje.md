# Equipaje

## Objetivo

Registrar e identificar el equipaje del estudiante, confirmar su información y consultar su seguimiento o exportarlo a PDF.

## Descripción general

La pantalla `Equipaje/Index.jsx` distingue el formulario familiar y la operación del TC. El grupo define los kilos de cabina y de bodega. El padre registra las opciones que ese grupo tenga: solo cabina, solo bodega o ambas. Se admite una maleta de cada tipo por hijo; no una cantidad ilimitada de piezas.

## Flujo familiar

1. Elegir hijo y tipo(s) de equipaje.
2. Para cada maleta: descripción de 20–500 caracteres, estado con/sin daños, una foto y si tiene comprobante de compra.
3. Si tiene comprobante, adjuntar su imagen. Aceptar conformidad y guardar.
4. POST `/equipaje` con `maletas[]` → `storeFamilyLuggage` → transacción con bloqueo del hijo → registros y vínculo NFC de bodega.
5. Revisar el resumen y confirmar su información antes de exportar.

La carga familiar acepta entre una y dos maletas, de tipos distintos. Imágenes JPEG/PNG/JPG/WebP, hasta 2048 KB cada una en servidor. La interfaz prepara/comprime las imágenes.

## Flujo individual y TC

El alta sin `maletas[]` conserva el formulario individual. El TC opera sobre hijos gestionables de sus subgrupos. En alta individual del TC se exigen las tres fotos; eso no es un requisito del nuevo formulario familiar. Al editar pueden conservarse imágenes existentes. Las acciones show/edit redirigen a Index.

## Rutas

| Método | Ruta | Función |
| --- | --- | --- |
| GET/POST | `/equipaje` | Lista y alta familiar/individual |
| PUT/DELETE | `/equipaje/{equipaje}` | Editar/borrar |
| GET/POST | `/equipaje/hijo/{hijo}` | Lista/alta para hijo |
| POST | `/equipaje/{equipaje}/confirmar` | Confirmar resumen |
| GET | `/equipaje/export-pdf` | PDF de ficha(s) confirmada(s) |
| GET | `/equipaje/seguimiento-pdf` | Reporte de seguimiento |
| GET | `/tag/{dni_hijo}` | Consulta pública por documento numérico |
| GET | `/ficha/maleta/{token}` | Ficha pública NFC |

Las rutas de gestión requieren sesión y autorización sobre el hijo mediante `canManageHijoEquipaje`. Las consultas públicas son flujos separados.

## Reglas de negocio

- Una cabina y una bodega por hijo; alta/edición rechazan repetir tipo. Los kilos salen del grupo (`kg_cabina`, `kg_bodega`). Bodega vacía significa que ese grupo no lleva maleta de bodega.
- Al guardar se copia el kilo en `equipajes.peso_kg`. Cambiar después el grupo no reescribe las maletas ya registradas. No se puede quitar un rol que ya tiene maletas en el grupo.
- La etiqueta NFC de maleta es única por alumno y corresponde a la bodega, sea cual sea su kilo. Puede existir antes del formulario. Cabina no participa.
- `linkUniquePendingTag` une la bodega cuando hay una etiqueta pendiente y una bodega sin chip. Cabina no participa.
- Registrar el lote familiar es transaccional; un error elimina las imágenes nuevas guardadas.
- Editar invalida `resumen_confirmado_at`. Confirmar resumen es distinto de aceptar conformidad al crear.
- Exportar ficha requiere resumen confirmado; el reporte de seguimiento requiere que termine el primer día del viaje.
- Eliminar equipaje limpia sus imágenes. La etiqueta conserva el destino alumno si lo tenía y pierde el vínculo de ficha.
- El viaje Full Day no requiere equipaje en el flujo familiar.
- El seguimiento usa GPS del grupo y puntos NFC visibles para equipaje.

### Notificaciones

El alta individual conserva el aviso directo de equipaje al padre, dentro de un try/catch; su fallo no revierte el registro.

El lote familiar usa otro flujo: al registrar el primer equipaje comprueba si las fichas requeridas están completas y encola `SendFichasCompletasEmailJob` y `SendFichasCompletasWhatsAppJob` cuando corresponde. No debe prometerse el mismo WhatsApp individual para cada pieza del lote. Para viajes que requieren equipaje, el aviso final espera fichas y equipaje.

## Archivos importantes

`app/Http/Controllers/EquipajeController.php`, `app/Models/Equipaje.php`, `app/Actions/AssignPulseraMaleta.php`, `app/Services/ImageStorageService.php`, `resources/js/Pages/Equipaje/Index.jsx`, `resources/js/Components/EquipajeStatusModal.jsx`, `tests/Feature/FamilyLuggageRegistrationTest.php`, `tests/Feature/EquipajePdfExportTest.php`.

## Tablas relacionadas

`equipajes` (tipo, descripción, estado, imágenes, comprobante, conformidad y confirmación), `hijos`, `pulseras_nfc`, `inscripciones`, `grupos`, `subgrupos`, `nfc_mode_scans`.

## Decisiones técnicas

El formulario familiar reúne una o dos piezas en una petición. Se conserva la gestión individual del TC y se separan conformidad de registro, confirmación del resumen y seguimiento del viaje.

## Posibles errores

Falta de foto/comprobante/conformidad, descripción corta, tipo duplicado, hijo no autorizado, resumen sin confirmar, PDF solicitado demasiado pronto o ficha NFC de bodega todavía sin vincular.

## Relación con otros módulos

[Pulseras NFC](pulseraNFC.md), [asignación](asignar-alumnos.md), [modos NFC](modos-nfc.md), [GPS rápido](gps-rapido.md).
