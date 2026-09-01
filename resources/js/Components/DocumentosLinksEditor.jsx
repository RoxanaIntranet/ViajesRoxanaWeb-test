import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import DocumentoIconSelect from '@/Components/DocumentoIconSelect';
import { emptyDocumento, isPdfFile, nombreDocumento } from '@/utils/documentoIcons';

export { emptyDocumento };

export default function DocumentosLinksEditor({ documentos, errors = {}, onAdd, onRemove, onChange }) {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-100">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Documentos Necesarios para Descargar</h3>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Agregar Documento
        </button>
      </div>

      {documentos.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p>No hay documentos agregados. Haz clic en "Agregar Documento" para subir archivos PDF.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {documentos.map((doc, index) => {
            const pdfError = doc.archivo && !isPdfFile(doc.archivo)
              ? 'Solo se permiten archivos PDF.'
              : errors[`documentos_links.${index}.archivo`];
            const archivoActual = nombreDocumento(doc);

            return (
              <div key={index} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <InputLabel htmlFor={`doc_titulo_${index}`} value="Título del Documento" />
                      <TextInput
                        id={`doc_titulo_${index}`}
                        type="text"
                        value={doc.titulo}
                        onChange={(e) => onChange(index, 'titulo', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: Documento de Identidad"
                      />
                      <InputError message={errors[`documentos_links.${index}.titulo`]} className="mt-2" />
                    </div>
                    <DocumentoIconSelect
                      id={`doc_icono_${index}`}
                      value={doc.icono}
                      onChange={(icono) => onChange(index, 'icono', icono)}
                      error={errors[`documentos_links.${index}.icono`]}
                    />
                    <div className="md:col-span-2">
                      <InputLabel htmlFor={`doc_archivo_${index}`} value="Archivo PDF" />
                      <input
                        id={`doc_archivo_${index}`}
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => onChange(index, 'archivo', e.target.files?.[0] ?? null)}
                        className="mt-1 block w-full text-sm text-gray-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-blue-700"
                      />
                      {archivoActual && (
                        <p className="mt-1 text-xs text-gray-600">
                          Archivo actual: <span className="font-medium">{archivoActual}</span>
                        </p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        Sube un PDF de hasta 10 MB.
                        {doc.path && !doc.archivo ? ' Si no eliges otro archivo, se conserva el actual.' : ''}
                      </p>
                      <InputError message={pdfError} className="mt-2" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(index)}
                    className="mt-7 p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                    title="Eliminar documento"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
