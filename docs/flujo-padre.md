# El viaje del padre en Viajes Roxana

Documento para marketing, colegios y comunicación con familias.  
Describe **todo lo que hace un padre o apoderado**, desde crear su cuenta hasta el día del viaje, y **qué datos debe completar** en cada paso.

Al escribirle (pantalla, correo o WhatsApp): usa pocas palabras, un solo paso, letra que se lea fácil y ortografía correcta. Muchos padres tienen poco manejo de tecnología, vista corta y desconfían si el mensaje no dice con claridad qué pasó.

---

## En una frase

El padre crea su cuenta, vincula a su hijo con el documento y la fecha de nacimiento, completa las fichas del estudiante y registra las maletas. Durante el viaje recibe avisos por WhatsApp y puede consultar la ubicación.

---

## Quién hace qué (para no confundir)

| Quién | Qué hace |
| --- | --- |
| **Colegio / Viajes Roxana** | Carga al alumno en el viaje (nombre, documento, fecha de nacimiento, colegio, grado y paquete). Entrega al padre el **código de institución**. |
| **Padre o apoderado** | Crea su cuenta, vincula al hijo, completa fichas y registra maletas. |
| **Coordinador del viaje (TC)** | Acompaña al grupo en el destino. El padre **no lo elige**. |
| **Doctor del viaje** | Consulta las fichas de salud y nutrición de su grupo. |
| **Sistema** | Envía correos y WhatsApp de bienvenida, vinculación, ubicación y alertas. |

El padre **no elige** el viaje, el grupo ni el subgrupo. Eso ya viene asignado cuando el colegio carga la lista.

La sección de **Pagos** (vouchers y cuotas del padre) aparece en el panel, pero todavía está marcada como **Próximamente**.

---

## El recorrido completo

```
1. Recibe el código de su institución
2. Crea su cuenta
3. Vincula a su hijo (documento + fecha de nacimiento)
4. Completa el perfil del estudiante
5. Completa la ficha médica
6. Completa la ficha nutricional
7. Registra las maletas
8. Durante el viaje: ubicación, WhatsApp y pulsera NFC
```

```mermaid
flowchart TD
    A[Recibe código de institución] --> B[Crea su cuenta]
    B --> C[Vincula al estudiante]
    C --> D[Datos personales y emergencias]
    D --> E[Ficha médica]
    E --> F[Ficha nutricional]
    F --> G[Registra maletas]
    G --> H[Viaje en curso]
    H --> I[WhatsApp, ubicación y pulsera]
```

---

## Paso 0 — Antes de entrar a la web

El padre necesita **tres cosas** que no se inventan en la pantalla:

1. El **código de institución** que le dio el colegio o Viajes Roxana.
2. El **documento del menor** (DNI, carnet o pasaporte) tal como está en la lista del viaje.
3. La **fecha de nacimiento** del menor.

Si el alumno no está en la lista previa, el padre no puede “crearlo” a mano. Debe escribir a soporte.

---

## Paso 1 — Crear la cuenta

Pantalla: **Registro**.

### 1.1 Verificar la institución

| Dato | Obligatorio | Qué se pide |
| --- | --- | --- |
| Código de tu institución | Sí | El código que entregó el colegio o la agencia |

Sin este código no se abre el formulario de cuenta.

### 1.2 Información personal

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| Nombre completo | Sí | Del padre o apoderado, no del alumno |
| Correo electrónico | Sí | Será el usuario para entrar. No puede repetirse. Si ya existe, el aviso aparece al pulsar **Continuar** |
| Tipo de documento | Sí | DNI, carnet de extranjería o pasaporte |
| Documento de identidad | Sí | No puede repetirse. Si ya existe, el aviso aparece al pulsar **Continuar** |
| Parentesco con el alumno | Sí | Padre, Madre, Apoderado, Tutor(a), Abuelo(a), Tío(a), Hermano(a) u Otros |
| Fecha de nacimiento | Sí | Del padre o apoderado, no del alumno. Debe ser anterior a hoy |
| Teléfono | Sí | Código de país + número. Ejemplo Perú: `51` + `987654321`. No puede repetirse. Si ya existe, el aviso aparece al pulsar **Continuar** |

### 1.3 Contraseña y permisos

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| Contraseña | Sí | Mínimo 8 caracteres, una mayúscula y un número |
| Repetir contraseña | Sí | Debe coincidir |
| Política de privacidad | Sí | Debe aceptarla |
| Términos y condiciones | Sí | Debe aceptarlos |
| Recibir promociones | No | Si lo marca, el mensaje de bienvenida menciona novedades |

Al crear la cuenta, el padre **entra automáticamente** y ve un mensaje de éxito. Recibe:

- un **correo de bienvenida**, y
- un **WhatsApp de bienvenida** al teléfono que registró, con su primer nombre y la indicación de seguir en la misma pantalla para vincular al hijo.

Si el correo o el WhatsApp fallan, la cuenta igual queda creada.

---

## Paso 2 — Entrar de nuevo (cuando ya tiene cuenta)

Pantalla: **Iniciar sesión**.

Puede entrar de dos formas:

**Con contraseña**

| Dato | Obligatorio |
| --- | --- |
| Correo electrónico | Sí |
| Contraseña | Sí |
| Recordarme | No |

**Con código temporal (sin recordar la contraseña)**

1. Escribe su correo.
2. Elige si el código de 6 dígitos llega por **correo** o por **WhatsApp**.
3. El código dura **5 minutos**.
4. Puede equivocarse hasta **5 veces**.
5. Debe esperar **60 segundos** para pedir otro.

Si olvidó la contraseña:

1. Pulsa **Olvidé mi contraseña**.
2. Ingresa su correo.
3. Recibe un enlace por correo y, si tiene teléfono, también por WhatsApp.
4. El enlace dura **60 minutos**.
5. Define una contraseña nueva (mismas reglas: 8 caracteres, mayúscula y número).
6. Vuelve a iniciar sesión. **No entra solo** después de cambiarla.

---

## Paso 3 — Vincular al estudiante

En la pantalla de inicio aparece **Vincular Estudiante**. El padre no escribe el nombre del hijo: el sistema lo busca en la lista que ya cargó el colegio.

### Datos que escribe el padre

| Dato | Obligatorio | Opciones |
| --- | --- | --- |
| Tipo de documento | Sí | DNI, carnet de extranjería o pasaporte |
| Número de documento | Sí | El del menor |
| Fecha de nacimiento | Sí | Como está en la lista. Si el colegio no la cargó, el padre la ingresa y queda guardada |

### Qué ve al confirmar

Si hay **una sola coincidencia**, revisa estos datos (ya vienen del colegio) y confirma:

- Nombre
- Género
- Colegio
- Grado
- Sección
- Viaje asignado

Al confirmar, el hijo queda asociado a su cuenta y se crea la inscripción al viaje. Recibe **correo y WhatsApp** de vinculación; el WhatsApp saluda al padre por su primer nombre y menciona el nombre del estudiante.

### Si algo no cuadra

| Situación | Qué decirle al padre |
| --- | --- |
| No aparece el alumno | Revisar documento y fecha. Si el colegio no cargó la fecha, igual se puede vincular con la que indiques. Si el documento está bien y no aparece, escribir a soporte. |
| Varios resultados iguales | Escribir a soporte. |
| Ya está vinculado a otra cuenta | Ese documento ya tiene un apoderado. Soporte debe revisar. |

Puede vincular **más de un hijo** si varios viajan.

---

## Paso 4 — Panel familiar (después de vincular)

En el inicio ve el viaje de su hijo:

- Grupo
- Destino
- Nombre del coordinador (TC)
- Fechas

Y cinco accesos:

| Acceso | Para qué sirve | Estado |
| --- | --- | --- |
| **Perfil** | Datos personales, ficha médica y ficha nutricional | Activo |
| **Ubicación** | Última posición durante el viaje | Activo |
| **Mis viajes** | Itinerario, documentos y comunicados | Activo |
| **Equipaje** | Registrar y controlar maletas | Activo |
| **Pagos** | Vouchers y comprobantes | Próximamente |

El perfil muestra un **porcentaje de avance**. El objetivo de comunicación: *“Completa las fichas antes del viaje para que el equipo médico y el coordinador tengan todo listo.”*

Al guardar una ficha, vuelve al **inicio** (lista de formularios) y ve un aviso de que esa ficha quedó guardada correctamente. Ahí distingue las que ya están en Completado y las que siguen pendientes. El **correo y WhatsApp** de confirmación esperan las fichas requeridas completas y el equipaje si el viaje lo exige; Full Day no requiere equipaje. El WhatsApp incluye un PDF con los datos personales, la ficha médica y la ficha nutricional. Si el grupo no pide fichas médicas, basta con completar los datos personales (ese caso no envía este aviso de las 3 fichas).

Si el viaje cambia una actividad, arriba de las fichas aparece **Falta tu autorización**. No entra en el "4 de 5". El detalle está en la sección siguiente.

---

## Cuando el viaje cambia

A veces el grupo cambia una salida, un horario o un lugar. Cada padre responde por su hijo. Una votación del grupo no reemplaza ese sí o ese no.

En el inicio, arriba de **Llenar formularios** y de **Ver servicios**, ve una tarjeta:

**Falta tu autorización — Salida en bote**  
Para que María participe. Toca aquí para leer y responder.

La pantalla muestra el título, el nombre del alumno, el nombre del apoderado y el texto, con negritas y títulos si Viajes Roxana los usó. Si hay un documento, lo abre ahí mismo, en el celular, y no tiene que imprimirlo ni devolverlo. Si escribió qué pasa al decir que no, esa frase aparece antes de los botones. Marca que lo leyó y elige **Autorizar participación** o **No autorizo la participación**. Si el documento es una constancia, los botones dicen **Doy mi conformidad** y **No doy mi conformidad**.

Si Viajes Roxana pide eliminar la cuenta por privacidad, llega un WhatsApp y un correo con los pasos. La tarjeta no ofrece un no. El padre lee el mensaje, pulsa **Sí, aceptar eliminar cuenta** y ve una confirmación con su nombre y el de su hijo. El código, por WhatsApp o por correo, borra la cuenta y los datos de los hijos vinculados. La pantalla vuelve al inicio de sesión y muestra un aviso centrado: **Cuenta eliminada exitosamente**. En ese momento llega el WhatsApp «Confirmación de eliminación de cuenta» y el mismo aviso por correo. No espera a la cola.

Después llega un código de 6 números por WhatsApp o por correo. Sin ese código la respuesta no queda guardada. Si tiene dos hijos, responde uno y luego el otro.

Al terminar, vuelve al inicio y el comprobante se descarga solo. Queda una sola tarjeta, **Autorizaste** o **No autorizaste**, y al tocarla baja otra vez el PDF. El mismo PDF llega por WhatsApp. Si Viajes Roxana cambia el texto, hay que responder otra vez. La respuesta anterior queda guardada, pero no cubre el texto nuevo.

Quien no responde sigue en **Pendiente**. Nadie queda autorizado por no contestar.

---

## Paso 5 — Datos personales del estudiante

Pantalla: **Perfil → Datos personales**.

### Lo que ya viene lleno (el padre no lo cambia)

El padre ve estos datos como texto, no como campos editables. Identifican al estudiante en el viaje. Si el **nombre o el documento** no coinciden, escribe a soporte por WhatsApp.

- Nombres y apellidos
- Tipo y número de documento
- Fecha de nacimiento

### Lo que puede completar o corregir

Si el colegio dejó estos datos vacíos o mal, el padre los actualiza aquí.

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| Género | No | Masculino, Femenino u Otro |
| País de origen | Recomendado | Perú por defecto. También Argentina, Bolivia, Brasil, Chile, Colombia, Ecuador, España, Estados Unidos, México, Paraguay, Uruguay, Venezuela u Otro |
| Celular del estudiante | No | Solo si tiene un número propio. No debe ser el del padre |
| Un familiar de aviso | Sí, para considerar el perfil completo | Nombre, parentesco y teléfono de WhatsApp. **No** puede ser el mismo número de la cuenta del padre |
| Avisos por WhatsApp a ese familiar | No | Marcado por defecto. Si lo deja activo, ese familiar también recibe avisos **solo cuando el viaje ya empezó**. Guardar la ficha no envía ningún mensaje |
| Indicación para una emergencia | No | Máximo 1000 caracteres. **No** repetir alergias ni medicamentos: eso va en las otras fichas. Ejemplo: “Llamar primero a Rosa, la abuela.” |

### Contactos de emergencia

El padre **ya es el contacto principal**. Le escribiremos por WhatsApp **solo cuando el viaje ya haya empezado**, no al guardar el perfil.

Puede agregar **1 familiar extra** (abuela, tía, hermano u otro familiar):

| Dato | Obligatorio si agrega al familiar |
| --- | --- |
| Nombre y apellido | Sí |
| Parentesco | Sí: Padre, Madre, Apoderado, Tutor(a), Abuelo(a), Tío(a), Hermano(a) u Otros |
| Teléfono | Sí. Código de país + número, igual que en el registro. **No** puede ser el mismo de la cuenta del padre |
| Avisarle por WhatsApp solo cuando el viaje ya haya empezado (no ahora) | No. Viene marcado; puede desmarcarlo. Guardar no envía ningún mensaje |

**El perfil se considera completo** cuando hay un contacto de emergencia extra con nombre y teléfono.

Este familiar **no necesita crear una cuenta**. Si la casilla está activa, recibe avisos solo cuando el viaje ya empezó.

Al guardar con el familiar de aviso, vuelve al **inicio** y ve el aviso de que los contactos quedaron guardados correctamente. Si las tres fichas quedaron completas, recibe correo y WhatsApp.

---

## Paso 6 — Ficha médica (obligatoria)

Pantalla: **Perfil → Ficha médica**.  
La usa el doctor y el personal autorizado durante el viaje (también desde la pulsera, según el caso).

### Tipo de sangre

| Dato | Obligatorio | Opciones |
| --- | --- | --- |
| Grupo sanguíneo | Sí | O, A, B o AB |
| Factor Rh | Sí | Positivo (+) o Negativo (−) |

### Enfermedad y medicamentos

Una sola pregunta de enfermedad y otra de medicamento. No se pide “tratamiento” y “enfermedad preexistente” por separado.

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| ¿Tiene alguna enfermedad o condición? | Sí (Sí / No) | Ejemplo: asma, diabetes, epilepsia |
| ¿Cuál? | Si dijo Sí | — |
| ¿Toma algún medicamento ahora? | Sí (Sí / No) | — |
| Nombre del medicamento | Si dijo Sí | Ejemplo: salbutamol |
| ¿Cada cuánto? | No | Ejemplo: cada 8 horas |

### Alergias

Medicinas, picaduras o **comida con reacción fuerte** (hinchazón, dificultad para respirar). Eso no va en nutrición.

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| ¿Tiene alguna alergia? | Sí (Sí / No) | — |
| ¿A qué? | Si dijo Sí | Ejemplo: penicilina, maní |
| ¿Qué hay que hacer? | No | Medicamento de rescate o a quién avisar |

### Seguro

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| ¿Tiene otro seguro de salud? | Sí (Sí / No) | Además del seguro del viaje |
| Nombre del seguro | Si dijo Sí | Ejemplo: Pacífico o SIS |
| Número de póliza | No | — |
| Teléfono del seguro | No | — |

### Extra (opcional)

| Dato | Obligatorio | Notas |
| --- | --- | --- |
| Vacunas | No | Márcalas si las recuerda. Incluye “No recuerda” |
| Algo más para el doctor | No | Máximo 2000 caracteres. Solo lo que no escribió antes |

Mensaje útil para campañas: *“Cinco minutos ahora evitan dudas el día del viaje.”*

Al guardar, vuelve al **inicio** con el aviso de que la ficha médica quedó guardada correctamente. Si las tres están listas, recibe correo y WhatsApp.

---

## Paso 7 — Ficha nutricional (obligatoria)

Pantalla: **Perfil → Ficha nutricional**.  
Sirve para comidas del viaje y hoteles. Las alergias graves (reacción fuerte) van en la ficha médica.

### Qué puede comer

| Dato | Obligatorio | Ejemplos |
| --- | --- | --- |
| ¿Algún alimento le cae mal? | Sí | Intolerancia: lactosa, gluten |
| ¿Cuál? | Si dijo Sí | Lactosa, gluten |
| ¿Qué come normalmente? | Sí | Come de todo, vegetariana, vegana u otra |

### Para las comidas (opcionales)

| Dato | Obligatorio | Ejemplos |
| --- | --- | --- |
| ¿Hay algo que no deba comer? | No | Picante, mariscos |
| ¿Algo más para las comidas? | No | Horarios, apoyo al comer |

Al guardar, vuelve al **inicio** con el aviso de que la ficha nutricional quedó guardada correctamente. Si las tres fichas ya están listas, recibe correo y WhatsApp.

---

## Paso 8 — Registrar maletas

En **Equipaje**, selecciona las maletas que el grupo tenga configuradas: cabina, bodega o ambas. Los kilos (por ejemplo 6 y 23, u 8 y 23) los define el grupo. Se permite una de cada tipo por estudiante.

Para cada pieza completa descripción de 20–500 caracteres, estado con/sin daños y una foto. Indica si tienes comprobante de compra; si eliges sí, adjunta su imagen. Acepta la conformidad y guarda. El formulario familiar no exige las tres fotos del formulario operativo del TC.

Después revisa y confirma el resumen antes de descargar su PDF. Si editas una maleta, tendrás que confirmar nuevamente. El reporte de seguimiento se habilita al terminar el primer día del viaje.

La única etiqueta NFC de maleta del estudiante corresponde a la bodega. Si estaba asignada sin ficha, se vincula al registrar la bodega cuando existe una sola candidata. Cabina no participa en esa vinculación. Si el grupo no tiene bodega, no hay etiqueta de maleta. La ficha pública identifica al alumno incluso cuando todavía falta el formulario.

El aviso final de fichas completas espera también el equipaje cuando el viaje lo requiere. Detalle en [Equipaje](modulos/equipaje.md).

---
## Paso 9 — Durante el viaje

El padre **ya no completa formularios**. Recibe información y puede consultar.

### Ubicación

Desde el inicio, **Ver mapa** muestra el enlace de seguimiento habilitado de su subgrupo y los avisos registrados del recorrido.

### WhatsApp de trazabilidad

Cuando el equipo envía un parte del viaje (tomado del itinerario del grupo o escrito a mano), el padre recibe un WhatsApp con el mensaje y el enlace de seguimiento configurado cuando el texto lo requiere. Si el parte usa la plantilla fija, dice **hija**, **hijo** o **hijo(a)** según el género guardado del estudiante. Sin género, dice hijo(a).

Si agregó un familiar extra **con notificaciones activas**, esa persona también lo recibe. El mismo número no se avisa dos veces.

Si el estudiante registró un celular propio, el equipo puede enviarle un aviso de actividad (sesión de fotos, baile, reunión). Esos textos se cargan en el cronograma del grupo y se eligen al escribir a los alumnos. El mensaje llega al celular del estudiante. No reemplaza los partes que recibe la familia.

### Pulsera NFC del alumno

En el viaje, el estudiante lleva una pulsera. Al escanearla:

- Un visitante ve datos básicos, contactos de emergencia y datos del viaje.
- El personal autorizado puede ver salud (y nutrición, según su rol).
- Un administrador, un TC o un doctor autenticado puede enviarte un parte del viaje (itinerario + mapa), igual que en trazabilidad.
- Si el equipo activó un mensaje del itinerario en el subgrupo del alumno, el administrador o TC no escribe el mensaje en cada pulsera. Al abrir la ficha del alumno o la de la maleta, el padre recibe el aviso de ese momento (salida, llegada u otro) y, si existe, también el primer contacto de emergencia. El mismo evento no se repite para ese alumno, grupo y día. Se registra en el recorrido según su visibilidad; la vista del hijo muestra los avisos ya registrados.

Mensaje para familias: *“La pulsera no reemplaza al coordinador: es una ficha de apoyo si hay una emergencia.”*

### Consulta pública de maletas

También existe una consulta de equipaje con el DNI del alumno, distinta del escaneo de la pulsera.

---

## Qué recibe el padre por correo y WhatsApp

| Momento | Correo | WhatsApp |
| --- | --- | --- |
| Crea la cuenta | Bienvenida | Bienvenida |
| Vincula al hijo | Confirmación | Confirmación |
| Completa las 3 fichas del hijo | Confirmación (datos, médica y nutricional) | Confirmación breve y PDF con las 3 fichas |
| Olvida la contraseña | Enlace para restablecer | El mismo enlace (si tiene teléfono) |
| Entra con código | Código de 6 dígitos | Código de 6 dígitos (si elige WhatsApp) |
| Registra una maleta | — | Aviso de registro (cuando está activo) |
| Hay un parte del viaje | — | Mensaje + mapa |
| Falta una autorización | — | Enlace para leer y responder, solo si Viajes Roxana pulsa **Avisar por WhatsApp** |
| El padre confirma la autorización | — | Su respuesta y el comprobante en PDF |
| Un administrador o TC escanea la pulsera o la maleta con un modo NFC activo | — | El mensaje de ese modo, una vez ese día |
| Familiar extra con avisos activos | — | Los mismos partes del viaje |

---

## Lista rápida para campañas y piezas

Usar esta checklist en mails, stories o folletos del colegio.

### Para crear la cuenta

- Código de institución
- Nombre, correo, documento y teléfono del padre
- Parentesco
- Contraseña segura
- Aceptar privacidad y términos

### Para vincular al hijo

- Tipo y número de documento del menor
- Fecha de nacimiento

### Para el perfil

- Género y país de origen (completar o corregir si el colegio los dejó mal)
- Celular del estudiante, si tiene (opcional)
- Un familiar extra: nombre, parentesco y teléfono
- Indicación de emergencia (opcional)

### Para la ficha médica

- Grupo sanguíneo y factor Rh
- Enfermedad o condición, y medicamento si toma
- Alergias (medicinas, picaduras o comida con reacción fuerte)
- Otro seguro de salud, si tiene
- Vacunas, si las recuerda (opcional)

### Para la ficha nutricional

- Si algún alimento le cae mal (intolerancia)
- Cómo come normalmente (come de todo, vegetariana, vegana u otra)
- Alimentos que no debe comer y notas para el hotel (opcionales)

### Para cada maleta

- Tipo: cabina y/o bodega, con los kilos del grupo, una de cada tipo
- Descripción de 20–500 caracteres y estado con/sin daños
- Una foto de la maleta
- Comprobante en imagen cuando se indica que tiene uno
- Conformidad al guardar y confirmación del resumen antes del PDF

---

## Preguntas frecuentes (para atención y copy)

**¿Puedo inscribir a mi hijo si el colegio aún no lo cargó?**  
No. Primero debe aparecer en la lista del viaje. Luego lo vinculas con documento y fecha de nacimiento.

**¿Elijo el hotel, el bus o el grupo?**  
No. El colegio y Viajes Roxana ya asignaron el paquete y el grupo. El subgrupo lo organiza el equipo operativo.

**¿Otro familiar puede recibir los avisos sin crear cuenta?**  
Sí. Agrégalo como contacto de emergencia extra y deja las notificaciones activas.

**¿Qué pasa si no completo las fichas?**  
El perfil queda incompleto. El coordinador y el doctor ven el avance. Completarlas es lo que permite un viaje más seguro.

**¿Si no contesto una autorización, mi hijo igual participa?**  
No queda autorizado por no contestar. La fila sigue en Pendiente y el equipo ve quién dijo sí, quién dijo no y quién no respondió.

**¿Puedo registrar más de una maleta?**  
Sí: como máximo una cabina y una bodega por estudiante, con los kilos que configuró el grupo, una foto y los datos de cada pieza.

**¿Los pagos del viaje se hacen aquí?**  
Todavía no. Esa sección está como Próximamente.

**¿Olvidé mi contraseña?**  
Pide el enlace desde “Olvidé mi contraseña” o entra con un código de 6 dígitos al correo o WhatsApp.

---

## Tono sugerido para piezas

- Hablar de **tranquilidad** y **viaje seguro**, no de “sistema” ni “intranet”.
- Pedir **datos exactos** del documento y la fecha: un dígito mal impide vincular.
- Separar lo **obligatorio** (cuenta, vinculación, familiar de aviso, fichas médicas y nutrición, fotos de maleta) de lo **opcional** (promociones, indicación de emergencia, señas de la maleta).
- Recordar que el padre **recibirá los partes durante el viaje**: el familiar extra es un respaldo, no un reemplazo. Completar la ficha no dispara WhatsApp.

Texto corto de ejemplo:

> Crea tu cuenta con el código del colegio, vincula a tu hijo con su documento y fecha de nacimiento, y completa las fichas médica y nutricional. Así el equipo viaja con su información a la mano y tú recibes los avisos por WhatsApp.
