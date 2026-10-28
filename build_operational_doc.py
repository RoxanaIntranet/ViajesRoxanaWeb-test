from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_BREAK
from pathlib import Path

OUT = Path('entregables') / 'Flujo_Operativo_Punta_Cana_Buen_Pastor_2026.docx'
OUT.parent.mkdir(exist_ok=True)

RED='D71920'; BLUE='063781'; LIGHT='EAF3FF'; GOLD='F7C948'; DARK='17223B'; GRAY='F3F5F7'

def shade(cell, color):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'), color); tcPr.append(shd)
def borders(cell, color='D9D9D9'):
    tcPr=cell._tc.get_or_add_tcPr(); b=tcPr.first_child_found_in('w:tcBorders')
    if b is None: b=OxmlElement('w:tcBorders'); tcPr.append(b)
    for e in ('top','left','bottom','right','insideH','insideV'):
        x=OxmlElement('w:'+e); x.set(qn('w:val'),'single'); x.set(qn('w:sz'),'6'); x.set(qn('w:color'),color); b.append(x)
def cell_text(cell,text,bold=False,color=None,size=8.5):
    cell.text=''; p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(2); r=p.add_run(text); r.bold=bold; r.font.size=Pt(size); r.font.name='Aptos';
    if color:r.font.color.rgb=RGBColor.from_string(color)
    cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; borders(cell)
def add_heading(d,text,level=1):
    p=d.add_paragraph(style=f'Heading {level}'); p.paragraph_format.space_before=Pt(13); p.paragraph_format.space_after=Pt(6); r=p.add_run(text); r.font.name='Aptos Display'; r.font.color.rgb=RGBColor(0,0,0); return p
def add_para(d,text,boldlead=None):
    p=d.add_paragraph(); p.paragraph_format.space_after=Pt(5); p.paragraph_format.line_spacing=1.08
    if boldlead and text.startswith(boldlead):
        r=p.add_run(boldlead); r.bold=True; r.font.name='Aptos'; r.font.size=Pt(9.5); r=p.add_run(text[len(boldlead):])
    else:r=p.add_run(text)
    for r in p.runs: r.font.name='Aptos'; r.font.size=Pt(9.5)
    return p
def bullet(d,text,level=0):
    p=d.add_paragraph(style='List Bullet' if level==0 else 'List Bullet 2'); p.paragraph_format.space_after=Pt(2); r=p.add_run(text); r.font.name='Aptos'; r.font.size=Pt(9.3)
def table(d,headers,rows,widths=None):
    t=d.add_table(rows=1, cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.style='Table Grid'
    for i,h in enumerate(headers): cell_text(t.rows[0].cells[i],h,True,'FFFFFF',8.5); shade(t.rows[0].cells[i],BLUE)
    for ri,row in enumerate(rows):
        cells=t.add_row().cells
        for i,val in enumerate(row):
            cell_text(cells[i],str(val),False,None,8.2)
            if ri%2==1: shade(cells[i],LIGHT)
    if widths:
        for row in t.rows:
            for cell,w in zip(row.cells,widths): cell.width=Inches(w)
    d.add_paragraph().paragraph_format.space_after=Pt(1)
    return t
def page_break(d): d.add_page_break()

d=Document(); sec=d.sections[0]; sec.top_margin=Inches(.55); sec.bottom_margin=Inches(.55); sec.left_margin=Inches(.65); sec.right_margin=Inches(.65)
styles=d.styles; styles['Normal'].font.name='Aptos'; styles['Normal'].font.size=Pt(9.5)
for s in ('Title','Heading 1','Heading 2','Heading 3'):
    styles[s].font.name='Aptos Display'; styles[s].font.color.rgb=RGBColor(0,0,0)
styles['Title'].font.size=Pt(27); styles['Heading 1'].font.size=Pt(16); styles['Heading 2'].font.size=Pt(12); styles['Heading 3'].font.size=Pt(10)

# header/footer
header=sec.header.paragraphs[0]; header.alignment=WD_ALIGN_PARAGRAPH.RIGHT; r=header.add_run('VIAJES ROXANA  |  OPERACIÓN DE VIAJES'); r.font.name='Aptos'; r.font.size=Pt(8); r.font.bold=True; r.font.color.rgb=RGBColor.from_string(RED)
footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=footer.add_run('Documento operativo interno  |  Punta Cana 2026'); r.font.size=Pt(8); r.font.color.rgb=RGBColor.from_string('666666')

# Cover
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before=Pt(55); r=p.add_run('VIAJES ROXANA'); r.bold=True; r.font.size=Pt(18); r.font.color.rgb=RGBColor.from_string(RED); r.font.name='Aptos Display'
p=d.add_paragraph(style='Title'); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run('Flujo Operativo Completo').font.color.rgb=RGBColor(0,0,0)
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run('Viaje de Promoción 2026  |  Colegio Buen Pastor'); r.font.size=Pt(16); r.bold=True; r.font.color.rgb=RGBColor.from_string(BLUE)
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run('Punta Cana  |  30 de octubre al 5 de noviembre de 2026'); r.font.size=Pt(12); r.font.color.rgb=RGBColor.from_string(DARK)
d.add_paragraph('')
t=table(d,['Ruta','Vuelos','Estadía'],[['Lima – Santo Domingo – Punta Cana','DM3761: Lima 02:30 – Santo Domingo 08:45\nDM3760: Santo Domingo 20:50 – Lima 01:00','Meliá Caribe Beach Resort\n7 días / 6 noches']],[2.15,2.15,2.15])
p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before=Pt(25); r=p.add_run('Objetivo: garantizar un viaje seguro, trazable y documentado desde el colegio hasta la entrega del informe final.'); r.font.size=Pt(11); r.italic=True
page_break(d)

add_heading(d,'1. Alcance y criterio de operación')
add_para(d,'Este procedimiento aplica al viaje del Colegio Buen Pastor a Punta Cana. Integra el cronograma contratado con los controles de participantes, equipaje, pulseras NFC, trazabilidad GPS, comunicación a familias y cierre documental.')
add_para(d,'La operación se organiza por subgrupos. Cada subgrupo tiene un Tour Coordinador responsable, pasajeros asignados, canal de seguimiento y registro propio de incidencias. Ninguna salida, embarque, traslado, actividad o retorno se considera cerrado sin conciliación de asistencia y registro del responsable.')
add_heading(d,'1.1 Reglas de control',2)
for x in ['Lista nominal y subgrupos validados antes de cada movimiento.', 'Pulsera NFC de alumno y etiqueta NFC de maleta asignadas, activas y verificadas.', 'Una lectura NFC registra alumno, punto, fecha, hora y responsable; no reemplaza el conteo visual.', 'Las novedades se registran en el momento y se escalan según la matriz de incidencias.', 'Los avisos a familias se envían mediante trazabilidad por WhatsApp y quedan registrados.'] : bullet(d,x)
add_heading(d,'1.2 Roles operativos',2)
table(d,['Rol','Responsabilidad principal','Evidencia'],[
['Director de operación','Autoriza salida, supervisa contingencias y valida el informe final.','Acta de salida, bitácora, informe final.'],
['Tour Coordinador TC','Dirige su subgrupo, realiza conteos, lecturas NFC, parte de incidencias y avisos.','Registro NFC, lista de asistencia, trazabilidad.'],
['Líder de bus / traslado','Controla abordaje, equipaje y permanencia del grupo durante cada traslado.','Checklist de bus y maletas.'],
['Responsable NFC','Verifica pulseras, registra excepciones y consolida lecturas.','Exportación de lecturas y novedades.'],
['Guía / operador local','Recibe grupo, controla actividad y reporta cambios de servicio.','Confirmación de servicio y parte diario.'],
['Back office','Monitorea trazabilidad, cola de mensajes y archivo de evidencias.','Historial de notificaciones y repositorio.'],
],[1.15,3.55,1.8])

add_heading(d,'2. Mapa del flujo operativo')
table(d,['Fase','Resultado requerido','Control de salida'],[
['0. Preparación','Padrón, subgrupos, NFC, rutas y responsables listos.','Mesa de control aprueba la salida.'],
['1. Colegio y buses','Cada alumno y equipaje ingresa al bus correcto.','Conteo físico y lectura NFC.'],
['2. Aeropuerto de Lima','Grupo documentado, equipaje entregado y pasajeros en sala.','Conteo por subgrupo y parte a familias.'],
['3. Vuelo y llegada SDQ','Pasajeros reunidos, migración y maletas controladas.','Lista postmigración y salida en buses.'],
['4. Punta Cana y hotel','Habitaciones entregadas y grupo orientado.','Check-in por habitación y punto de encuentro.'],
['5. Excursiones y vida hotelera','Actividad ejecutada con grupo completo y seguimiento activo.','Lectura al salir y retornar; parte diario.'],
['6. Retorno','Grupo y equipaje llegan a Lima y se entrega a responsables.','Conciliación final y acta de entrega.'],
['7. Cierre','Datos, incidencias, evidencias y resultados consolidados.','Informe final validado y presentado.'],
],[1.35,3.2,1.95])
page_break(d)

add_heading(d,'3. Preparación previa y salida del colegio')
add_para(d,'Ventana operativa: desde 72 horas antes del viaje hasta la salida de los buses el 29 de octubre a las 21:00. El punto de reunión y registro es Plaza Vea de Covida para las secciones A, B, C, D, E y F.')
table(d,['Paso','Procedimiento','Responsable','Registro'],[
['3.1','Congelar padrón por subgrupo: nombre, documento, contacto, habitación, vuelo y necesidades de salud.','Director / back office','Padrón maestro con versión y hora.'],
['3.2','Revisar que cada pulsera de alumno esté asignada y que cada etiqueta de maleta corresponda a su dueño. Registrar dañadas, bloqueadas o perdidas antes de operar.','Responsable NFC','Inventario NFC filtrado por grupo y subgrupo.'],
['3.3','Asignar buses, líder de bus, TC, conductor, ruta y lista impresa de contingencia.','Director de operación','Plan de transportes.'],
['3.4','Montar estación de registro: mesa por sección, lector NFC, cargadores, listas y señalización.','TC y responsable NFC','Checklist de estación.'],
['3.5','En el registro, validar identidad, recibir equipaje y leer pulsera de alumno. Si hay maleta etiquetada, leer NFC de maleta y asociar al bus.','TC / líder de bus','Hora de ingreso y estado de equipaje.'],
['3.6','Antes de mover cada bus, realizar conteo físico por subgrupo, contrastar con lecturas y declarar ausentes o pendientes.','Líder de bus / TC','Acta de salida de bus.'],
],[.55,3.55,1.25,1.15])
add_heading(d,'3.1 Excepción durante el registro',2)
table(d,['Situación','Acción inmediata','Escalamiento'],[
['Alumno sin pulsera','Verificar identidad en padrón. Emitir o asignar pulsera de reemplazo y anotar token anterior.','Responsable NFC y director.'],
['Pulsera no disponible','Usar lista manual con hora y motivo. No bloquear el movimiento si identidad y responsable están validados.','Regularizar lectura al siguiente punto.'],
['Alumno no localizado','Mantener su subgrupo en punto de control. Contactar apoderado. No cerrar el bus hasta que el director determine.','Director de operación.'],
['Equipaje sin etiqueta','Colocar etiqueta física temporal, fotografiar y registrar dueño, bulto y bus.','Líder de bus.'],
],[1.45,3.55,1.5])

add_heading(d,'4. Aeropuerto de Lima y vuelo de ida')
add_para(d,'Vuelo Arajet DM3761: salida Lima 02:30 a. m., llegada Santo Domingo 08:45 a. m. La llegada al aeropuerto no cierra el tramo: el control termina cuando el último subgrupo se encuentra en sala de embarque y el equipaje queda entregado.')
table(d,['Punto','Lectura y registro','Responsable','Criterio de cierre'],[
['Ingreso al aeropuerto','Lectura NFC alumno al bajar del bus. Conteo visual. Registrar bultos por bus.','TC / líder de bus','Bus vacío y todos los pasajeros ubicados.'],
['Check-in','Validar documento, boarding pass y entrega de equipaje. Marcar excepción documental.','TC con soporte de aerolínea','Cada pasajero tiene boarding pass o incidencia abierta.'],
['Seguridad y migración','Reagrupar por subgrupo después de cada filtro. Lectura NFC al completar el último control.','TC','Padrón físico coincide con lectura.'],
['Puerta de embarque','Lectura NFC antes de formar fila y conteo final por subgrupo. Enviar parte de embarque.','TC / responsable NFC','Pasajeros entregados a aerolínea; pendientes reportados.'],
],[1.45,3.1,1.3,1.3])
add_para(d,'Parte a familias: el TC selecciona el mensaje de itinerario correspondiente, confirma GPS o enlace de mapa y envía el aviso de embarque. El sistema registra trazabilidad por alumno y encola los WhatsApp para no detener la operación cuando la señal sea baja.','Parte a familias:')
page_break(d)

add_heading(d,'5. Llegada a Santo Domingo y traslado a Punta Cana')
add_para(d,'El vuelo llega a Santo Domingo a las 08:45 a. m. Tras migraciones y equipaje, el grupo sale hacia Punta Cana aproximadamente a las 10:30 a. m. y llega al hotel entre la 01:00 y 01:30 p. m.')
table(d,['Paso','Acción operativa','Punto de control'],[
['5.1 Desembarque','Reunir subgrupos en zona acordada. Pasar conteo visual y lectura NFC al grupo completo.','NFC Llegada SDQ.'],
['5.2 Migraciones','TC acompaña a su subgrupo. Mantiene lista de pendientes y reporta a director cada 15 minutos si existe demora.','Lista de pasajeros postmigración.'],
['5.3 Equipaje','Ubicar cada bulto por etiqueta. Leer NFC de maleta cuando aplique y registrar piezas faltantes o dañadas.','Checklist de equipaje SDQ.'],
['5.4 Buses destino','Asignar buses con lista cerrada. Leer NFC de alumno al abordar y confirmar que ningún pasajero queda fuera del traslado.','NFC Bus SDQ Punta Cana.'],
['5.5 Ruta','Líder informa salida y llegada mediante trazabilidad. Mantiene punto de reunión y lista de hidratación o paradas.','Parte En camino y GPS.'],
],[1.25,3.9,1.95])
add_heading(d,'6. Hotel Meliá Caribe Beach Resort')
table(d,['Momento','Procedimiento','Responsable','Evidencia'],[
['Llegada','Lectura NFC al bajar de buses. Conteo, equipaje en zona segura y bienvenida del hotel.','TC / líder de bus','Registro de llegada.'],
['Almuerzo','Control de presencia por subgrupo antes y después del buffet.','TC','Lista de alimentación.'],
['Check-in 03:00 p. m.','Entregar habitaciones por subgrupo. Confirmar llaves, ocupación y restricciones.','Director / TC','Rooming list firmada.'],
['Reconocimiento 05:00 p. m.','Mostrar punto de reunión, salida, enfermería, horarios y normas.','TC / guía hotel','Registro de inducción.'],
['Cena 07:00 p. m.','Realizar pase de lista y comunicar agenda del día siguiente.','TC','Parte de cierre Día 1.'],
],[1.25,3.6,1.25,1.0])

add_heading(d,'7. Operación de excursiones y actividades')
add_para(d,'Cada actividad conserva el mismo ciclo de control: reunión, lectura de salida, traslado o embarque, control durante el servicio, lectura de retorno y parte diario. El TC no libera al subgrupo hasta conciliar participantes, responsables y equipaje.')
table(d,['Fecha','Actividad del itinerario','Controles operativos específicos'],[
['31 oct','Isla Saona. Salida 07:30, embarque 09:00 en 3 catamaranes.','Lectura hotel, lectura muelle, manifiesto por catamarán, control playa y lectura al retorno.'],
['1 nov','Party Boat y fiesta de espuma. Salida 07:30 hacia Los Corales.','Lectura hotel, distribución en 3 catamaranes, conteo previo y posterior a actividad.'],
['2 nov','Caribbean Lake Park. Salida 07:30, actividades 09:00.','Lectura salida, lista por turno, control de hidratación, lectura regreso.'],
['3 nov','Olimpiadas y Fiesta Blanca 20:00–22:00 dentro del hotel.','Lectura inicio y cierre, control de área reservada, relevo de TC.'],
['4 nov','Fotos y Maroca. Salida 15:00; discoteca 23:00–01:00.','Lista por sesión, lectura salida y retorno, control de vestimenta y retorno a habitaciones.'],
],[.65,2.1,4.35])
add_heading(d,'7.1 Mínimos de seguridad en cada punto',2)
for x in ['Definir punto de reunión, hora de retorno y responsable de retaguardia antes de dispersar al grupo.', 'Registrar retrasos, atención médica, cambios de operador, pérdida de pertenencias o conductas de riesgo en la bitácora.', 'Si el itinerario cambia, el director autoriza, el TC actualiza el parte y back office emite el aviso a familias.', 'Al retorno al hotel, conciliar alumnos, maletas de mano y responsables antes de la cena o actividad siguiente.']: bullet(d,x)
page_break(d)

add_heading(d,'8. Procedimiento estándar de lectura NFC')
add_para(d,'La lectura NFC confirma el paso de una persona o maleta por un control operativo. El registro debe conservar token, nombre, tipo de pulsera, grupo, subgrupo, modo o punto, fecha, hora y usuario responsable. Los puntos pendientes se convierten en confirmados con el escaneo; el sistema evita duplicar el punto.')
table(d,['Paso','Cómo se ejecuta','Resultado'],[
['1. Preparar','Seleccionar el modo o punto de control correcto: salida, bus, aeropuerto, hotel, excursión o retorno. Verificar conectividad y batería.','Punto visible como pendiente de escaneo.'],
['2. Identificar','Pedir al alumno que acerque su pulsera. Para maletas, usar la etiqueta NFC de equipaje.','Token reconocido o excepción visible.'],
['3. Verificar','Confirmar en pantalla nombre, grupo, subgrupo y estado asignada. Corregir antes de continuar si no coincide.','Identidad validada.'],
['4. Registrar','Confirmar lectura. El sistema guarda evento, responsable y visibilidad configurada.','Punto confirmado con fecha y hora.'],
['5. Conciliar','Comparar total de lecturas con lista física; investigar faltantes o duplicados.','Conteo cerrado o incidencia abierta.'],
['6. Comunicar','Cuando corresponde, enviar parte de trazabilidad y verificar que la cola registre el estado de notificación.','Familias informadas y evidencia disponible.'],
],[.6,4.25,1.55])
add_heading(d,'8.1 Lecturas requeridas por pasajero',2)
table(d,['Etapa','Alumno','Maleta','Evidencia complementaria'],[
['Registro inicial','Sí','Si está etiquetada','Lista de bus y foto de bulto excepcional.'],
['Abordaje de bus','Sí','Control agregado por bus','Conteo físico del líder.'],
['Aeropuerto y embarque','Sí','Entrega y recepción por lote','Boarding pass y manifiesto.'],
['Llegadas y hotel','Sí','Si se mueve en bodega','Rooming list y lista de equipaje.'],
['Excursión / retorno','Sí','Solo si viaja separada','Lista de actividad y bitácora.'],
],[1.4,1.0,1.2,2.8])

add_heading(d,'9. Notificaciones, GPS e incidencias')
table(d,['Evento','Mensaje sugerido','Quién envía','Prueba'],[
['Salida de colegio / bus','En camino al aeropuerto con enlace de seguimiento si aplica.','TC o back office','Registro de trazabilidad y notificación.'],
['Embarque / llegada','Actualización del itinerario con hora y situación del grupo.','TC','Historial WhatsApp por destinatario.'],
['Salida a excursión / retorno','Parte de actividad, ubicación y hora estimada de retorno.','TC','GPS de subgrupo y lectura de control.'],
['Incidencia relevante','Mensaje validado por director, sin divulgar datos sensibles.','Director / back office','Bitácora y constancia de envío.'],
['Cierre diario','Resumen breve: actividad cumplida, asistencia e información del día siguiente.','TC','Parte diario.'],
],[1.4,3.0,1.1,1.4])
add_para(d,'Si un envío falla o no hay señal, el evento operativo se conserva y el job queda en cola para reintento. El TC continúa con el control presencial y reporta al back office. No se expone información de salud o nutrición en comunicaciones generales.','Si un envío falla')
page_break(d)

add_heading(d,'10. Retorno a Lima y entrega a responsables')
add_para(d,'El 5 de noviembre el grupo desayuna a las 07:00, realiza check-out y entrega de habitaciones a las 11:30, recibe snack a las 12:45 y sale hacia Santo Domingo a las 13:00. El vuelo DM3760 sale de SDQ a las 20:50 y llega a Lima a la 01:00 del 6 de noviembre.')
table(d,['Punto','Acción de control','Cierre'],[
['Hotel','Lectura NFC de salida, habitaciones liberadas, equipaje cargado por bus y pase de lista.','Rooming list sin pendientes y buses cerrados.'],
['City tour / traslado','Control al inicio, durante parada y al finalizar. Mantener subgrupos visibles.','Lista completa antes de aeropuerto.'],
['Aeropuerto SDQ','Documentos, equipaje, seguridad, migración y lectura de puerta.','Parte de embarque enviado.'],
['Llegada Lima','Lectura al desembarcar, migraciones, retiro de equipaje y distribución por zona de entrega.','Alumnos y bultos conciliados.'],
['Entrega','Entregar cada alumno al adulto autorizado según lista de entrega. Registrar hora, nombre y firma o confirmación digital.','Acta de entrega total.'],
],[1.35,3.75,1.75])
add_heading(d,'10.1 Incidencias de retorno',2)
table(d,['Caso','Respuesta'],[
['Alumno pendiente de recojo','Mantener bajo supervisión del TC en área segura. Contactar apoderado y registrar nueva hora estimada.'],
['Equipaje faltante','Abrir reporte con aerolínea, asociar etiqueta NFC o descripción, tomar evidencia y comunicar al apoderado.'],
['Demora o reprogramación','Director aprueba el mensaje; back office actualiza a familias con hora y canal de seguimiento.'],
],[1.6,5.25])

add_heading(d,'11. Informe final del viaje')
add_para(d,'El viaje concluye cuando Dirección valida y presenta el informe final. El informe se elabora con los registros de operación, no con memoria verbal. Cada TC entrega su parte y evidencia dentro de las 24 horas posteriores al retorno; back office consolida y Dirección aprueba.')
table(d,['Sección obligatoria','Contenido mínimo','Fuente'],[
['Resumen ejecutivo','Viaje, fechas, participantes, subgrupos, vuelos, hotel y resultado operativo.','Padrón y cronograma.'],
['Actividades realizadas','Cumplimiento por día: traslados, excursiones, hotel, fiestas y retorno.','Itinerario y partes diarios.'],
['Asistencia y controles','Totales por punto de control, ausencias, regularizaciones y entregas.','Lecturas NFC y listas físicas.'],
['Incidencias y respuesta','Hecho, hora, impacto, acción, responsable, estado y aprendizaje.','Bitácora de incidencias.'],
['Comunicación a familias','Partes enviados, destinatarios, fallos y reintentos.','Trazabilidad y notificaciones.'],
['Evidencias','Fotos autorizadas, actas, boarding passes, rooming list, operadores y reportes.','Repositorio del viaje.'],
['Resultados y cierre','Indicadores, pendientes postviaje, devolución de NFC y recomendaciones.','Consolidado de Dirección.'],
],[1.55,3.65,1.45])
page_break(d)

add_heading(d,'12. Formato de parte diario y matriz de cierre')
add_para(d,'Cada TC presenta un parte diario antes de las 10:00 p. m. hora local, o al terminar la última actividad. El director usa esta matriz para verificar que el cierre diario está completo.')
table(d,['Campo','Registro requerido'],[
['Fecha y actividad','Actividad contratada, hora planificada, hora real y operador.'],
['Asistencia','Total asignado, presentes, pendientes, lectura NFC y validación física.'],
['Traslados','Bus o embarcación, líder responsable, salida, llegada y equipaje.'],
['Incidencias','Descripción factual, atención aplicada, responsable, estado y evidencia.'],
['Comunicación','Mensaje enviado, hora, enlace de mapa si aplica y resultado de la cola.'],
['Evidencias','Fotos, listas, actas, comprobantes y enlaces a repositorio.'],
['Firma','TC, líder de operación y validación de dirección cuando corresponda.'],
],[1.45,5.2])
add_heading(d,'12.1 Indicadores del informe final',2)
table(d,['Indicador','Fórmula / criterio','Meta de cierre'],[
['Asistencia conciliada','Participantes entregados / participantes registrados x 100.','100% o explicación documentada por excepción.'],
['Puntos de control completos','Puntos confirmados / puntos planificados x 100.','100% o regularización con evidencia.'],
['Incidencias cerradas','Incidencias con solución o responsable asignado / total.','100% clasificadas y comunicadas.'],
['Partes a familias','Avisos enviados con estado registrado.','Trazabilidad conservada por evento.'],
['NFC recuperado','Pulseras devueltas, perdidas, bloqueadas o dañadas registradas.','Inventario conciliado antes de liberar asignadas.'],
],[1.65,3.3,1.7])

add_heading(d,'13. Checklist de autorización del viaje',1)
table(d,['Control','Responsable','Estado'],[
['Padrón y subgrupos validados','Director de operación','☐'],
['Pulseras NFC y etiquetas de maleta asignadas','Responsable NFC','☐'],
['Listas impresas y medios de respaldo disponibles','Back office','☐'],
['Buses, guías, hotel y operadores confirmados','Director de operación','☐'],
['TC por subgrupo y canales de comunicación activos','Director de operación','☐'],
['Plan de incidencias y contactos de emergencia disponible','Director / TC','☐'],
['Plantillas de trazabilidad e itinerario verificadas','Back office','☐'],
['Repositorio de evidencias habilitado','Back office','☐'],
['Formato de parte diario e informe final compartido','Director de operación','☐'],
],[4.3,1.65,.65])
add_para(d,'Aprobación de salida: ________________________________     Fecha y hora: ________________________________')

d.save(OUT)
print(OUT)
