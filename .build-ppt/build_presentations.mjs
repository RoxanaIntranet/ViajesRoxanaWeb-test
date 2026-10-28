import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Presentation, PresentationFile } from 'file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';

const workspaceDir = process.cwd();
const SKILL_DIR = 'C:/Users/user/.codex/plugins/cache/openai-primary-runtime/presentations/26.1022.11436/skills/presentations';
const RUNTIME_PYTHON = 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const outDir = path.join(workspaceDir,'entregables');
const staging = path.join(workspaceDir,'.build-ppt');
await fs.mkdir(outDir,{recursive:true}); await fs.mkdir(staging,{recursive:true});
const C={red:'#D71920',blue:'#063781',navy:'#17223B',light:'#EAF3FF',sky:'#40B8E8',gold:'#F7C948',white:'#FFFFFF',gray:'#EEF1F5',green:'#0D8B62',purple:'#5B3FA3'};
const font='Aptos';
function box(s,x,y,w,h,fill=C.white,rad='roundRect'){ const spec={geometry:rad,position:{left:x,top:y,width:w,height:h},fill,line:{style:'solid',fill:fill===C.white?'#D8DEE8':fill,width:fill===C.white?1:0}}; if(['rect','textbox','roundRect'].includes(rad)) spec.borderRadius='rounded-lg'; return s.shapes.add(spec); }
function txt(s,text,x,y,w,h,size=20,color=C.navy,bold=false,align='left'){ const z=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{style:'solid',fill:'none',width:0}}); z.text=text; z.text.style={fontFamily:font,fontSize:size,color,bold,paragraphAlignment:align,verticalAlignment:'middle'}; return z; }
function line(s,x,y,w,h,color=C.blue){return s.shapes.add({geometry:'line',position:{left:x,top:y,width:w,height:h},line:{style:'solid',fill:color,width:3}})}
function title(s,kicker,heading,sub=''){txt(s,kicker.toUpperCase(),68,42,500,20,12,C.red,true);txt(s,heading,68,68,1120,54,31,C.navy,true);if(sub)txt(s,sub,68,124,1120,30,15,'#526277',false);line(s,68,160,1144,0,C.red)}
function footer(s,n){txt(s,'VIAJES ROXANA  |  COLEGIO BUEN PASTOR  |  PUNTA CANA 2026',68,686,820,16,9,'#6C7583',true);txt(s,String(n).padStart(2,'0'),1160,682,50,20,11,C.red,true,'right')}
function addSlide(p,k,h,sub,n){const s=p.slides.add();s.background.fill='#F8FAFD';title(s,k,h,sub);footer(s,n);return s}
function processDeck(){
 const p=Presentation.create({slideSize:{width:1280,height:720}});
 // 1 cover
 let s=p.slides.add();s.background.fill=C.navy; txt(s,'VIAJES ROXANA',75,75,420,28,17,C.white,true);line(s,75,113,260,0,C.red);txt(s,'Flujo de trabajo\nPunta Cana 2026',75,165,720,160,48,C.white,true);txt(s,'Colegio Buen Pastor  |  30 de octubre al 5 de noviembre',78,340,690,32,20,'#DCE8FF');box(s,835,150,300,330,C.red);txt(s,'7',865,185,120,100,78,C.white,true);txt(s,'días de operación\ncon control trazable',865,300,220,80,21,C.white,true);txt(s,'Salida del colegio  ·  Aeropuerto  ·  Hotel  ·  Excursiones  ·  Retorno  ·  Informe final',75,600,1050,28,18,'#DCE8FF');footer(s,1);
 // 2 itinerary
 s=addSlide(p,'Base operativa','El itinerario define cada control','El plan operativo acompaña los horarios contratados y añade responsables, evidencia y comunicación.',2);
 const days=[['29 OCT','Registro y buses','20:00 registro · 21:00 salida'],['30 OCT','Lima, SDQ y hotel','02:30 vuelo · 08:45 SDQ · 15:00 check-in'],['31 OCT','Isla Saona','07:30 salida · 09:00 embarque'],['1 NOV','Party Boat','07:30 salida · 08:00–12:00 actividad'],['2 NOV','Caribbean Lake Park','07:30 salida · 09:00 actividades'],['3–4 NOV','Hotel, Olimpiadas y Maroca','Fiesta Blanca · fotos · evento nocturno'],['5 NOV','Retorno a Lima','13:00 salida hotel · 20:50 vuelo']];
 days.forEach((d,i)=>{let y=190+i*63;box(s,74,y,112,46,i===0?C.red:(i===6?C.gold:C.blue));txt(s,d[0],85,y+10,90,20,14,i===6?C.navy:C.white,true,'center');txt(s,d[1],205,y+4,265,20,16,C.navy,true);txt(s,d[2],205,y+25,420,18,12,'#526277');line(s,642,y+23,440,0,'#CBD5E1');txt(s,`Punto ${i+1}`,1100,y+10,80,20,13,C.red,true,'right')});
 // 3 overall process
 s=addSlide(p,'Flujo completo','Seis fases con controles obligatorios','Cada fase termina con una conciliación: personas, equipaje, responsables y registro.',3);
 const phases=[['1','Colegio','Registro\nNFC y buses',C.red],['2','Aeropuerto Lima','Check-in\nEmbarque',C.blue],['3','Santo Domingo','Migración\nEquipaje',C.purple],['4','Punta Cana','Hotel\nHabitaciones',C.green],['5','Actividades','Excursiones\nRetornos',C.sky],['6','Cierre','Entrega\nInforme final',C.gold]];
 phases.forEach((a,i)=>{let x=72+i*193; box(s,x,230,158,210,C.white); box(s,x+46,194,66,66,a[3],'ellipse');txt(s,a[0],x+46,210,66,28,24,i===5?C.navy:C.white,true,'center');txt(s,a[1],x+12,285,134,28,18,C.navy,true,'center');txt(s,a[2],x+12,330,134,56,15,'#526277',false,'center');if(i<5){line(s,x+160,302,31,0,C.red);txt(s,'›',x+165,280,28,28,26,C.red,true,'center')}});
 txt(s,'Control final de cada fase:  lista física + lectura NFC + responsable + evidencia + aviso cuando corresponda',90,500,1100,38,18,C.navy,true,'center');
 // 4 NFC
 s=addSlide(p,'Control de pasajeros','Lectura NFC y conciliación','La lectura confirma un punto del viaje. La presencia se valida también con conteo físico.',4);
 const nfc=[['Preparar','Seleccionar punto\ny comprobar equipo'],['Leer','Acercar pulsera\no etiqueta de maleta'],['Verificar','Confirmar alumno,\ngrupo y subgrupo'],['Registrar','Hora, punto\ny responsable'],['Conciliar','Contrastar con lista\ny abrir incidencias']];
 nfc.forEach((a,i)=>{let x=75+i*223;box(s,x,230,180,180,C.white);box(s,x+58,198,64,64,C.red,'ellipse');txt(s,String(i+1),x+58,212,64,30,24,C.white,true,'center');txt(s,a[0],x+14,280,152,26,18,C.navy,true,'center');txt(s,a[1],x+14,320,152,50,15,'#526277',false,'center');if(i<4)txt(s,'›',x+184,290,34,32,28,C.red,true,'center')});
 txt(s,'Lecturas requeridas: registro inicial · abordaje de buses · puerta de embarque · llegada · salida y retorno de excursiones · entrega final',88,500,1105,34,17,C.blue,true,'center');
 // 5 airport
 s=addSlide(p,'Embarque','Del colegio al asiento del avión','Vuelo Arajet DM3761: Lima 02:30 a. m. · Santo Domingo 08:45 a. m.',5);
 const airport=[['01','Registro','Identidad, pulsera y maleta'],['02','Buses','Lectura al abordar y conteo'],['03','Check-in','Documentos, boarding pass y bodega'],['04','Seguridad','Reagrupar tras cada filtro'],['05','Puerta','Lectura final y parte a familias']];
 airport.forEach((a,i)=>{let y=194+i*76;box(s,78,y,1050,55,C.white);box(s,92,y+8,45,39,i===4?C.red:C.blue);txt(s,a[0],92,y+18,45,16,13,C.white,true,'center');txt(s,a[1],165,y+12,220,21,18,C.navy,true);txt(s,a[2],410,y+13,520,20,16,'#526277');txt(s,i===4?'Cierre de embarque':'Control activo',960,y+15,145,18,13,i===4?C.red:C.green,true,'right')});
 // 6 transfer hotel
 s=addSlide(p,'Destino','Llegada, traslado y hotel','Santo Domingo 08:45 a. m. · Salida hacia Punta Cana 10:30 a. m. aprox. · Hotel 01:00–01:30 p. m.',6);
 const dest=[['Llegada SDQ','Punto de reunión, lectura NFC y conteo por subgrupo'],['Migraciones','TC acompaña al grupo y reporta pendientes'],['Equipaje','Etiqueta NFC, bulto, daño o faltante registrado'],['Buses Punta Cana','Lectura de abordaje y manifiesto por bus'],['Meliá Caribe','Llegada, rooming list, habitaciones e inducción']];
 dest.forEach((a,i)=>{let y=195+i*74;box(s,90,y,1080,52,i===4?'#FFF6D7':C.white);txt(s,String(i+1).padStart(2,'0'),111,y+16,44,20,16,C.red,true);txt(s,a[0],190,y+13,250,20,18,C.navy,true);txt(s,a[1],460,y+14,640,20,15,'#526277')});
 // 7 activities
 s=addSlide(p,'Operación diaria','Excursiones, hotel y eventos','El mismo ciclo se repite en cada actividad: salida, control de servicio, retorno y parte diario.',7);
 const acts=[['31 OCT','Isla Saona','Hotel · muelle · 3 catamaranes · playa · retorno'],['1 NOV','Party Boat','Hotel · Los Corales · 3 catamaranes · retorno'],['2 NOV','Caribbean Lake Park','Hotel · turnos · actividades · retorno'],['3 NOV','Olimpiadas y Fiesta Blanca','Área reservada · inicio · cierre'],['4 NOV','Fotos y Maroca','Sesión · salida · retorno · discoteca']];
 acts.forEach((a,i)=>{let y=190+i*76;box(s,80,y,1090,56,C.white);box(s,92,y+8,115,40,[C.blue,C.green,C.red,C.purple,C.sky][i]);txt(s,a[0],96,y+20,106,16,13,C.white,true,'center');txt(s,a[1],235,y+11,265,21,18,C.navy,true);txt(s,a[2],505,y+13,620,20,15,'#526277')});
 // 8 notifications
 s=addSlide(p,'Comunicación','Seguimiento de alumnos y avisos a familias','El TC reporta el evento. El sistema conserva trazabilidad y procesa los WhatsApp en cola.',8);
 const comm=[['TC registra el punto','Lectura NFC o parte de itinerario','Registro de trazabilidad'],['Sistema consolida','Alumno, subgrupo, hora y ubicación','Historial operativo'],['Cola procesa aviso','Padre y contactos habilitados','Estado enviado o fallo'],['Back office monitorea','Reintentos y excepciones','Evidencia para informe']];
 comm.forEach((a,i)=>{let x=82+i*280;box(s,x,230,235,205,C.white);txt(s,String(i+1),x+20,250,35,25,22,C.red,true);txt(s,a[0],x+20,292,195,40,18,C.navy,true);txt(s,a[1],x+20,342,195,30,14,'#526277');txt(s,a[2],x+20,390,195,24,13,C.blue,true)});
 txt(s,'Si falla la señal, la operación presencial continúa. El evento queda registrado y el aviso puede reintentarse.',118,510,1040,32,18,C.navy,true,'center');
 // 9 incidents
 s=addSlide(p,'Continuidad operativa','Incidencias y respuesta','La operación no se detiene. El equipo controla, documenta, escala y comunica.',9);
 const inc=[['Pulsera sin lectura','Validar identidad, registrar manual y regularizar en el siguiente punto.'],['Alumno no ubicado','Retener cierre del grupo, activar contacto y escalar a Dirección.'],['Equipaje faltante','Registrar etiqueta, descripción y reporte al operador o aerolínea.'],['Cambio de itinerario','Dirección autoriza, TC actualiza parte y back office avisa a familias.']];
 inc.forEach((a,i)=>{let y=195+i*85;box(s,88,y,1090,63,C.white);box(s,104,y+11,42,42,C.red,'ellipse');txt(s,'!',104,y+16,42,24,23,C.white,true,'center');txt(s,a[0],180,y+12,290,22,18,C.navy,true);txt(s,a[1],490,y+13,635,34,15,'#526277')});
 // 10 close
 s=addSlide(p,'Cierre documentado','El viaje concluye con el informe final','La entrega en Lima activa la consolidación de resultados, evidencias, incidencias y recomendaciones.',10);
 const close=[['Retorno Lima','Alumnos y equipaje conciliados'],['Entrega','Adulto autorizado, hora y confirmación'],['Consolidación','Asistencia, NFC, partes, GPS e incidencias'],['Informe final','Resultados, evidencias y pendientes'],['Validación','Dirección presenta cierre al colegio']];
 close.forEach((a,i)=>{let x=88+i*218;box(s,x,230,176,175,i===4?'#FFF6D7':C.white);txt(s,String(i+1),x+18,250,35,24,20,C.red,true);txt(s,a[0],x+18,292,140,34,17,C.navy,true);txt(s,a[1],x+18,342,140,42,14,'#526277');if(i<4)txt(s,'›',x+180,292,30,28,27,C.red,true,'center')});
 txt(s,'Entregable de cierre: informe escrito + presentación de resultados + repositorio de evidencias',115,505,1050,30,19,C.blue,true,'center');
 return p;
}
function coverageDeck(){
 const p=Presentation.create({slideSize:{width:1280,height:720}});
 let s=p.slides.add();s.background.fill=C.red;txt(s,'VIAJES ROXANA',74,75,420,28,17,C.white,true);txt(s,'Coberturas operativas\npor destino',74,170,740,130,48,C.white,true);txt(s,'Punta Cana 2026  |  Colegio Buen Pastor',78,330,560,28,20,'#FFE7E8');box(s,855,160,280,270,C.white);txt(s,'JACK',890,215,210,60,42,C.red,true,'center');txt(s,'presentación de cobertura',880,300,230,40,18,C.navy,true,'center');footer(s,1);
 s=addSlide(p,'Mapa de servicio','Cobertura de punta a punta','Cada destino tiene un responsable, un punto de control, un canal de comunicación y una evidencia.',2);
 const cov=[['Lima','Registro, buses y embarque','TC + líder de bus'],['Santo Domingo','Llegada, migración y maletas','TC + operador local'],['Ruta a Punta Cana','Traslado, GPS y avisos','Líder de traslado'],['Meliá Caribe','Check-in, habitaciones y vida hotelera','Director + TC'],['Excursiones','Isla Saona, Party Boat, Lake Park','TC + proveedor'],['Retorno','SDQ, Lima y entrega','Director + TC']];
 cov.forEach((a,i)=>{let y=190+i*68;box(s,86,y,1090,48,C.white);box(s,99,y+8,160,32,[C.red,C.blue,C.purple,C.green,C.sky,C.gold][i]);txt(s,a[0],100,y+17,158,14,13,i===5?C.navy:C.white,true,'center');txt(s,a[1],295,y+14,470,20,16,C.navy,true);txt(s,a[2],820,y+14,310,20,15,'#526277')});
 s=addSlide(p,'Lima','Cobertura de salida','El equipo inicia el control en el punto de reunión y lo mantiene hasta la puerta de embarque.',3);
 const lim=[['Plaza Vea Covida','Registro desde 20:00 para secciones A a F'],['Buses','21:00 salida con lista, equipaje y NFC'],['Jorge Chávez','Check-in, seguridad, migración y sala'],['Vuelo DM3761','Lectura final antes de embarcar']]; lim.forEach((a,i)=>{let y=205+i*90;box(s,90,y,1080,64,C.white);txt(s,String(i+1),112,y+20,35,20,18,C.red,true);txt(s,a[0],188,y+15,260,22,19,C.navy,true);txt(s,a[1],468,y+17,640,20,16,'#526277')});
 s=addSlide(p,'Santo Domingo','Cobertura de llegada y traslado','La cobertura evita que migración, equipaje y transporte se conviertan en puntos ciegos.',4);
 const sdq=[['Desembarque','Reunión por subgrupo y lectura de llegada'],['Migraciones','Acompañamiento y pendientes visibles'],['Equipaje','Control por etiqueta, bulto y excepción'],['Buses Punta Cana','Manifiesto, NFC y comunicación de salida']]; sdq.forEach((a,i)=>{let x=84+i*276;box(s,x,235,230,200,C.white);txt(s,String(i+1),x+20,255,30,24,20,C.red,true);txt(s,a[0],x+20,300,180,45,19,C.navy,true);txt(s,a[1],x+20,360,180,46,15,'#526277')});
 s=addSlide(p,'Punta Cana','Cobertura de hotel y actividades','El hotel funciona como base de control. Cada salida y retorno se concilia con el subgrupo.',5);
 const pc=[['Hotel','Llegada, almuerzo, habitaciones, inducción'],['Isla Saona','Muelle, 3 catamaranes, playa y retorno'],['Party Boat','Los Corales, actividad y retorno'],['Lake Park','Turnos, actividades, hidratación y retorno'],['Eventos hotel','Olimpiadas, Fiesta Blanca, fotos y Maroca']];pc.forEach((a,i)=>{let y=188+i*69;box(s,87,y,1092,49,i===0?'#FFF6D7':C.white);txt(s,a[0],110,y+14,250,20,17,C.navy,true);txt(s,a[1],405,y+15,700,18,15,'#526277')});
 s=addSlide(p,'Familias','Cobertura de seguimiento','El aviso acompaña el hito operativo. La trazabilidad conserva quién recibió cada comunicación.',6);
 const fam=[['Salida','Aviso de ruta y seguimiento'],['Embarque','Confirmación de vuelo'],['Llegada','Actualización de destino'],['Excursiones','Salida y retorno de actividades'],['Incidencia','Mensaje validado por Dirección'],['Cierre','Entrega y finalización del viaje']];fam.forEach((a,i)=>{let x=75+(i%3)*380,y=205+Math.floor(i/3)*150;box(s,x,y,340,110,C.white);txt(s,a[0],x+22,y+20,295,22,19,C.navy,true);txt(s,a[1],x+22,y+58,295,20,15,'#526277')});
 s=addSlide(p,'Cierre','Cobertura posterior al retorno','La cobertura continúa hasta la presentación del informe final al colegio.',7);
 const end=[['24 h','Partes diarios, evidencias y bitácoras de TC'],['48 h','Consolidación de asistencia, NFC, notificaciones e incidencias'],['Presentación','Informe escrito y PPT de resultados, hallazgos y pendientes']];end.forEach((a,i)=>{let x=115+i*360;box(s,x,250,300,190,i===2?'#FFF6D7':C.white);txt(s,a[0],x+25,275,250,30,27,C.red,true,'center');txt(s,a[1],x+28,335,245,65,16,C.navy,true,'center')});txt(s,'Resultado esperado: un cierre verificable, transparente y útil para el colegio y las familias.',120,515,1040,30,18,C.blue,true,'center');
 return p;
}
async function exportFinal(p,name){
 const candidate=path.join(staging,`${name}.candidate.pptx`); const finalPath=path.join(outDir,`${name}.pptx`);
 await (await PresentationFile.exportPptx(p)).save(candidate);
 await fs.copyFile(candidate, finalPath);
 // render all slides for visual QA
 for (let i=0;i<p.slides.items.length;i++){ const png=await p.export({slide:p.slides.items[i],format:'png',scale:1}); await fs.writeFile(path.join(staging,`${name}-${String(i+1).padStart(2,'0')}.png`),new Uint8Array(await png.arrayBuffer())); }
 return finalPath;
}
console.log(await exportFinal(processDeck(),'Flujo_de_Trabajo_Punta_Cana_Buen_Pastor_2026'));
console.log(await exportFinal(coverageDeck(),'Coberturas_por_Destino_Punta_Cana_2026_Jack'));
