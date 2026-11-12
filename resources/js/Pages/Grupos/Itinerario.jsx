import ProgramaMensajes from './ProgramaMensajes';

const ITINERARIO = {
  titulo: 'Itinerario',
  conTitulo: true,
  bajada: 'El título es lo que ve el padre en su itinerario. El mensaje es el WhatsApp. Interno oculta el punto en su recorrido; el check de plantilla decide si el aviso lleva saludo, hijo y mapa.',
  placeholder: 'Sr {padre}, su hijo {hijo} ya va en camino.',
  vacio: 'Aún no hay mensajes en este día. Agrégalos abajo, en orden de hora.',
  agregado: 'El mensaje se agregó al itinerario.',
  actualizado: 'El mensaje se actualizó.',
  eliminarTitulo: '¿Eliminar este mensaje?',
  eliminarTexto: 'Se quitará del itinerario. Esta acción no se puede deshacer.',
  eliminado: 'El mensaje se quitó del itinerario.',
  eliminarError: 'No se pudo eliminar el mensaje.',
  singular: 'mensaje',
  plural: 'mensajes',
  routeStore: 'grupos.itinerario.store',
  routeUpdate: 'grupos.itinerario.update',
  routeDestroy: 'grupos.itinerario.destroy',
};

export default function Itinerario(props) {
  return <ProgramaMensajes {...props} programa={ITINERARIO} />;
}
