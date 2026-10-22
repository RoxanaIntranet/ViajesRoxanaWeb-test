import ProgramaMensajes from './ProgramaMensajes';

const CRONOGRAMA = {
  titulo: 'Cronograma',
  bajada: 'Estos avisos se eligen en Mensajes a alumnos. Todos los subgrupos de este grupo comparten la lista.',
  placeholder: 'Hola {hijo}, en 5 minutos realizaremos la sesión de fotos.',
  ayuda: 'Al enviar, cada alumno recibe su dato. Si no usas botones, el texto sale tal como lo escribiste.',
  vacio: 'Aún no hay avisos en este día. Agrégalos abajo, en orden de hora.',
  agregado: 'El aviso se agregó al cronograma.',
  actualizado: 'El aviso se actualizó.',
  eliminarTitulo: '¿Eliminar este aviso?',
  eliminarTexto: 'Se quitará del cronograma. Esta acción no se puede deshacer.',
  eliminado: 'El aviso se quitó del cronograma.',
  eliminarError: 'No se pudo eliminar el aviso.',
  singular: 'aviso',
  plural: 'avisos',
  routeStore: 'grupos.cronograma.store',
  routeUpdate: 'grupos.cronograma.update',
  routeDestroy: 'grupos.cronograma.destroy',
};

export default function Cronograma(props) {
  return <ProgramaMensajes {...props} programa={CRONOGRAMA} />;
}
