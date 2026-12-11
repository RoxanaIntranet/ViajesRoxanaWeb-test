# Equipaje

## Resumen

Registrar e identificar el equipaje del estudiante, confirmar su información y consultar su seguimiento o exportarlo a PDF.

La pantalla distingue el formulario familiar de la operación del TC. Se admite una maleta de cada tipo por hijo (cabina y bodega), si el grupo lo ofrece.

## Acceso

Las rutas de gestión usan `auth` y `nocache`. La familia gestiona a sus hijos; el TC, a los inscritos en sus subgrupos. El permiso de administrador por sí solo no amplía ese alcance. `/tag/{dni_hijo}` y las fichas NFC por token son consultas públicas separadas, no rutas de edición.

## Flujo

### Registro familiar

1. Elegir hijo y tipo(s) de equipaje.
2. Para cada maleta: descripción de 20–500 caracteres, estado con/sin daños, una foto y si tiene comprobante de compra.
3. Si tiene comprobante, adjuntar su imagen. Aceptar conformidad y guardar.
4. POST `/equipaje` con `maletas[]` → `storeFamilyLuggage` → transacción con bloqueo del hijo → registros y vínculo NFC de bodega.
5. Revisar el resumen y confirmar su información antes de exportar.

La carga familiar acepta entre una y dos maletas, de tipos distintos. Imágenes JPEG/PNG/JPG/WebP, hasta 2048 KB cada una en servidor. La interfaz prepara/comprime las imágenes.

### Registro individual y TC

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
| GET | `/ficha/maleta/{token}/pdf` | PDF de la ficha NFC disponible |

## Reglas de negocio

- Una cabina y una bodega por hijo; alta/edición rechazan repetir tipo. Los kilos salen del grupo de la inscripción más reciente (`kg_cabina`, `kg_bodega`); un tipo sin configuración no está disponible. Si no hay grupo, el controlador conserva los valores de respaldo de 8 y 23 kg.
- Al guardar se copia el kilo en `equipajes.peso_kg`. Cambiar después el grupo no reescribe las maletas ya registradas. No se puede quitar un tipo que ya tiene maletas en el grupo.
- La etiqueta NFC de maleta es única por alumno y corresponde a la bodega, sea cual sea su kilo. Puede existir antes del formulario. Cabina no participa.
- `linkUniquePendingTag` une la bodega cuando hay una etiqueta pendiente y una bodega sin chip. Cabina no participa.
- Registrar el lote familiar es transaccional; un error elimina las imágenes nuevas guardadas.
- Editar invalida `resumen_confirmado_at`. Confirmar resumen es distinto de aceptar conformidad al crear.
- Los PDF de ficha individual (`equipaje_id`) y resumen familiar (`resumen=1`) exigen confirmación de la pieza o de todas las piezas, respectivamente. La exportación general sin esos parámetros no aplica esa condición. El reporte de seguimiento requiere que termine el primer día del viaje, en hora de Lima.
- Eliminar equipaje limpia sus imágenes. La etiqueta conserva el destino alumno si lo tenía y pierde el vínculo de ficha.
- Full Day no ofrece tipos de equipaje; el formulario familiar no se exige para completar fichas.
- El seguimiento usa GPS del grupo y puntos NFC visibles para equipaje.

### Notificaciones

El alta individual conserva el aviso directo de equipaje al padre, dentro de un try/catch; su fallo no revierte el registro.

El lote familiar usa otro flujo: al registrar el primer equipaje comprueba si las fichas requeridas están completas y encola `SendFichasCompletasEmailJob` y `SendFichasCompletasWhatsAppJob` cuando corresponde. No hay un WhatsApp individual prometido por pieza: cuando se requiere equipaje, el aviso de fichas completas espera que exista al menos un registro, no que se confirmen ambos resúmenes.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [gestión de equipaje](../../app/Http/Controllers/EquipajeController.php), [alcance en User](../../app/Models/User.php), [modelo](../../app/Models/Equipaje.php), [asignación NFC](../../app/Actions/AssignPulseraMaleta.php), [pantalla](../../resources/js/Pages/Equipaje/Index.jsx) y [confirmación de resumen](../../resources/js/Components/EquipajeStatusModal.jsx).
- [Pruebas familiares](../../tests/Feature/FamilyLuggageRegistrationTest.php): lote atómico, confirmación y plazos de PDF; [pruebas de TC](../../tests/Feature/EquipajeTcAccessTest.php): alcance y registro individual; [kilos del grupo](../../tests/Feature/GrupoEquipajeConfigTest.php), [PDF](../../tests/Feature/EquipajePdfExportTest.php) y [ficha NFC de maleta](../../tests/Feature/FichaPublicaEquipajeNfcTest.php).

Tablas: `equipajes`, `hijos`, `pulseras_nfc`, `inscripciones`, `grupos`, `subgrupos`, `nfc_mode_scans`.

## Límites

Falta de foto/comprobante/conformidad, descripción corta, tipo duplicado, hijo no autorizado, resumen sin confirmar, PDF solicitado demasiado pronto o ficha NFC de bodega todavía sin vincular.

## Relación con otros módulos

[Pulseras NFC](pulseraNFC.md), [asignación](asignar-alumnos.md), [modos NFC](modos-nfc.md), [GPS rápido](gps-rapido.md).
