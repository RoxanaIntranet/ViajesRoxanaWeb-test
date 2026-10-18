import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import axios from 'axios';

export default function BulkMessage() {
    const { grupos } = usePage().props;
    const { data, setData, post, processing, errors, reset } = useForm({
        phones: '',
        message: ''
    });

    const [selectedGroups, setSelectedGroups] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [userCount, setUserCount] = useState(0);

    const handleGroupChange = (groupId, checked) => {
        let newSelectedGroups;
        if (checked) {
            newSelectedGroups = [...selectedGroups, groupId];
        } else {
            newSelectedGroups = selectedGroups.filter(id => id !== groupId);
        }
        setSelectedGroups(newSelectedGroups);
        
        if (newSelectedGroups.length > 0) {
            fetchUsersByGroups(newSelectedGroups);
        } else {
            setData('phones', '');
            setUserCount(0);
        }
    };

    const fetchUsersByGroups = async (groupIds) => {
        setLoadingUsers(true);
        try {
            const response = await axios.post(route('send-message.bulk.users-by-groups'), {
                grupo_ids: groupIds
            });
            
            const phoneNumbers = response.data.phone_numbers.join(', ');
            setData('phones', phoneNumbers);
            setUserCount(response.data.count);
        } catch (error) {
            console.error('Error fetching users:', error);
        }
        setLoadingUsers(false);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('send-message.bulk.send'));
    };

    return (
        <AuthenticatedLayout>
            <Head title="Envío Masivo" />

            <div className="py-6 lg:py-8">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    {/* Header */}
                    <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] px-6 py-7 text-white shadow-[0_16px_40px_rgba(143,37,42,0.2)] lg:px-8 lg:py-8">
                        <div className="absolute -right-12 -top-20 h-48 w-48 rounded-full border border-white/20 bg-white/5" />
                        <div className="relative">
                            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-red-50">
                                Comunicación administrativa
                            </span>
                            <h1 className="mb-2 text-2xl font-bold lg:text-3xl">Envío masivo de mensajes</h1>
                            <p className="text-sm text-red-50/90 lg:text-base">Comunícate con varios grupos desde un solo lugar.</p>
                        </div>
                    </div>

                    {/* Main Form */}
                    <div className="mb-6 rounded-2xl border border-red-100 bg-white/95 p-5 shadow-[0_10px_30px_rgba(85,25,28,0.08)] sm:p-8">
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Group Selection */}
                            <div>
                                <InputLabel value="Seleccionar Grupos" />
                                <div className="mt-2 max-h-60 space-y-2 overflow-y-auto rounded-xl border border-red-100 bg-red-50/30 p-4">
                                    {grupos && grupos.length > 0 ? (
                                        grupos.map((grupo) => (
                                            <div key={grupo.id} className="flex items-center rounded-lg px-3 py-2 transition hover:bg-white">
                                                <input
                                                    id={`grupo-${grupo.id}`}
                                                    type="checkbox"
                                                    className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                                                    checked={selectedGroups.includes(grupo.id)}
                                                    onChange={(e) => handleGroupChange(grupo.id, e.target.checked)}
                                                />
                                                <label htmlFor={`grupo-${grupo.id}`} className="ml-3 text-sm text-gray-700">
                                                    {grupo.nombre} {grupo.paquete && `- ${grupo.paquete.nombre}`}
                                                </label>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-gray-500 text-sm">No hay grupos disponibles</p>
                                    )}
                                </div>
                                {selectedGroups.length > 0 && (
                                    <p className="text-sm text-green-600 mt-2">
                                        ✅ {selectedGroups.length} grupo(s) seleccionado(s)
                                        {userCount > 0 && ` - ${userCount} usuarios encontrados`}
                                    </p>
                                )}
                                {loadingUsers && (
                                    <p className="mt-2 flex items-center gap-2 text-sm text-[#b9272d]">
                                        <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-[#b9272d]"></div>
                                        Cargando usuarios...
                                    </p>
                                )}
                            </div>

                            {/* Phone Numbers Input */}
                            <div>
                                <InputLabel htmlFor="phones" value="Números de Teléfono" />
                                <div className="mt-2">
                                    <textarea
                                        id="phones"
                                        className="w-full resize-none rounded-xl border border-gray-300 px-4 py-3 shadow-sm focus:border-red-500 focus:ring-red-200"
                                        rows={4}
                                        placeholder={selectedGroups.length > 0 ? "Los números se cargarán automáticamente al seleccionar grupos" : "Ejemplo: 987654321, 912345678, 976543210"}
                                        value={data.phones}
                                        onChange={(e) => setData('phones', e.target.value)}
                                        required
                                        readOnly={loadingUsers}
                                    />
                                    <p className="text-sm text-gray-500 mt-2">
                                        💡 Selecciona grupos arriba o ingresa números manualmente separados por comas. No incluyas el código de país (+51).
                                    </p>
                                </div>
                                <InputError message={errors.phones} className="mt-2" />
                            </div>

                            {/* Message Input */}
                            <div>
                                <InputLabel htmlFor="message" value="Mensaje" />
                                <div className="mt-2">
                                    <textarea
                                        id="message"
                                        className="w-full resize-none rounded-xl border border-gray-300 px-4 py-3 shadow-sm focus:border-red-500 focus:ring-red-200"
                                        rows={6}
                                        placeholder="Escriba su mensaje aquí..."
                                        value={data.message}
                                        onChange={(e) => setData('message', e.target.value)}
                                        maxLength={1000}
                                        required
                                    />
                                    <div className="flex justify-between items-center mt-2">
                                        <p className="text-sm text-gray-500">
                                            ✉️ Escribe el mensaje que se enviará a todos los números
                                        </p>
                                        <span className="text-sm text-gray-400">
                                            {data.message.length}/1000
                                        </span>
                                    </div>
                                </div>
                                <InputError message={errors.message} className="mt-2" />
                            </div>

                            {/* Submit Button */}
                            <div className="flex justify-end">
                                <PrimaryButton 
                                    type="submit" 
                                    disabled={processing}
                                    className="w-full bg-[#b9272d] px-8 py-3 hover:bg-[#8f252a] focus:ring-red-300 sm:w-auto"
                                >
                                    {processing ? (
                                        <div className="flex items-center gap-2">
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                            Enviando...
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                            </svg>
                                            Enviar Mensajes
                                        </div>
                                    )}
                                </PrimaryButton>
                            </div>
                        </form>
                    </div>


                    {/* Instructions */}
                    <div className="mt-6 rounded-2xl border border-red-100 bg-gradient-to-r from-red-50 to-orange-50/70 p-6">
                        <h3 className="mb-3 text-lg font-semibold text-gray-900">Antes de enviar</h3>
                        <ul className="space-y-2 text-sm text-gray-700">
                            <li className="flex items-start gap-2">
                                <span className="text-[#b9272d]">•</span>
                                <span>Selecciona uno o más grupos para enviar mensajes a todos sus usuarios inscritos</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-[#b9272d]">•</span>
                                <span>O ingresa números manualmente separados por comas: 987654321, 912345678</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-[#b9272d]">•</span>
                                <span>Los números de teléfono deben ser peruanos sin el código de país (+51)</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-[#b9272d]">•</span>
                                <span>El mensaje puede tener hasta 1000 caracteres</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-[#b9272d]">•</span>
                                <span>Hay una pausa de 1 segundo entre cada envío para evitar saturar la API</span>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
