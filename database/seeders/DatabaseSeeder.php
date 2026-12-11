<?php

namespace Database\Seeders;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Participante;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    public const PASSWORD = 'Demo1234';

    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('DatabaseSeeder solo se ejecuta en local o testing.');
        }

        $this->usuario('admin@demo.test', 'Administrador', '51910000001', '90000001', User::ROL_ADMIN, true);
        $padre = $this->usuario('padre@demo.test', 'Ana Quispe', '51910000002', '90000002', User::ROL_PADRE, false, 1);
        $tc = $this->usuario('tc@demo.test', 'Luis Torres', '51910000003', '90000003', User::ROL_TC);
        $doctor = $this->usuario('doctor@demo.test', 'Elena Ramos', '51910000004', '90000004', User::ROL_DOCTOR);
        $encargado = $this->usuario('encargado@demo.test', 'Pedro Salazar', '51910000005', '90000005', User::ROL_ENCARGADO);

        $cusco = Paquete::firstOrCreate(
            ['nombre' => 'Viaje de estudios a Cusco'],
            ['destino' => 'Cusco', 'descripcion' => 'Paquete de demostración para un viaje de estudios.', 'activo' => true],
        );
        $lima = Paquete::firstOrCreate(
            ['nombre' => 'Full Day en Lima'],
            ['destino' => 'Lima', 'descripcion' => 'Paquete de demostración para una salida de un día.', 'activo' => true],
        );

        // El colegio no tiene tabla propia: el nombre del grupo es el colegio que ve la familia.
        $sanMartin = $this->colegio($cusco, 'COLEGIO-SAN-MARTIN', 'Colegio San Martín', $doctor, Grupo::TIPO_VIAJE_ESTUDIO, true);
        $santaRosa = $this->colegio($lima, 'COLEGIO-SANTA-ROSA', 'Colegio Santa Rosa', $doctor, Grupo::TIPO_VIAJE_FULL_DAY, false);

        $busSanMartin = $this->bus($sanMartin, 'Bus 1', $tc, $encargado);
        $busSantaRosa = $this->bus($santaRosa, 'Bus 1', $tc, null);

        $this->alumnoVinculado($padre, $sanMartin, $busSanMartin, '70000001', 'Lucía Quispe', '2014-05-12', Participante::GENERO_FEMENINO);
        $this->alumnoVinculado($padre, $sanMartin, $busSanMartin, '70000002', 'Mateo Quispe', '2012-09-03', Participante::GENERO_MASCULINO);
        $this->alumnoPendiente($sanMartin, $busSanMartin, '70000003', 'Camila Rojas', '2013-02-20', Participante::GENERO_FEMENINO);
        $this->alumnoPendiente($santaRosa, $busSantaRosa, '70000004', 'Diego Paredes', null, Participante::GENERO_MASCULINO);
    }

    private function usuario(string $email, string $nombre, string $telefono, string $dni, int $rol, bool $admin = false, ?int $parentesco = null): User
    {
        return User::firstOrCreate(
            ['email' => $email],
            [
                'name' => $nombre,
                'phone' => $telefono,
                'tipo_doc' => 1,
                'dni' => $dni,
                'parentesco' => $parentesco,
                'rol' => $rol,
                'is_admin' => $admin,
                'estado' => true,
                'password' => self::PASSWORD,
                'email_verified_at' => now(),
                'privacy_policy_accepted' => true,
                'terms_accepted' => true,
            ],
        );
    }

    private function colegio(Paquete $paquete, string $codigo, string $nombre, User $doctor, int $tipo, bool $verFichas): Grupo
    {
        return Grupo::firstOrCreate(
            ['codigo' => $codigo],
            [
                'paquete_id' => $paquete->id,
                'doctor_id' => $doctor->id,
                'nombre' => $nombre,
                'fecha_inicio' => now()->toDateString(),
                'fecha_fin' => now()->addDays(2)->toDateString(),
                'capacidad' => 20,
                'activo' => true,
                'ver_fichas' => $verFichas,
                'tipo_viaje' => $tipo,
                'kg_cabina' => $tipo === Grupo::TIPO_VIAJE_FULL_DAY ? null : Grupo::KG_CABINA_DEFECTO,
                'kg_bodega' => $tipo === Grupo::TIPO_VIAJE_FULL_DAY ? null : Grupo::KG_BODEGA_DEFECTO,
                'documentos_links' => [],
            ],
        );
    }

    private function bus(Grupo $colegio, string $nombre, User $tc, ?User $encargado): Subgrupo
    {
        return Subgrupo::firstOrCreate(
            ['grupo_id' => $colegio->id, 'nombre' => $nombre],
            [
                'tc_id' => $tc->id,
                'encargado_id' => $encargado?->id,
                'tipo_encargado_principal' => 'otro',
                'nombre_encargado_principal' => $encargado?->name ?? $tc->name,
                'celular_encargado_principal' => $encargado?->phone ?? $tc->phone,
                'capacidad_maxima' => 10,
                'activo' => true,
            ],
        );
    }

    private function alumnoVinculado(User $padre, Grupo $colegio, Subgrupo $bus, string $documento, string $nombre, string $nacimiento, string $genero): void
    {
        $hijo = Hijo::firstOrCreate(
            ['doc_numero' => $documento],
            [
                'user_id' => $padre->id,
                'nombres' => $nombre,
                'doc_tipo' => 'DNI',
                'fecha_nacimiento' => $nacimiento,
                'genero' => $genero,
                'grado' => '5',
                'seccion' => 'A',
            ],
        );

        $inscripcion = Inscripcion::firstOrCreate(
            ['hijo_id' => $hijo->id, 'grupo_id' => $colegio->id],
            [
                'paquete_id' => $colegio->paquete_id,
                'subgrupo_id' => $bus->id,
                'usuario_id' => $padre->id,
                'confirmado' => true,
            ],
        );

        Participante::firstOrCreate(
            ['grupo_id' => $colegio->id, 'doc_numero' => $documento],
            [
                'paquete_id' => $colegio->paquete_id,
                'subgrupo_id' => $bus->id,
                'doc_tipo' => 'DNI',
                'nombres' => $nombre,
                'fecha_nacimiento' => $nacimiento,
                'genero' => $genero,
                'grado' => '5',
                'seccion' => 'A',
                'estado' => Participante::ESTADO_VINCULADO,
                'hijo_id' => $hijo->id,
                'usuario_id' => $padre->id,
                'inscripcion_id' => $inscripcion->id,
                'vinculado_at' => now(),
            ],
        );
    }

    private function alumnoPendiente(Grupo $colegio, Subgrupo $bus, string $documento, string $nombre, ?string $nacimiento, string $genero): void
    {
        Participante::firstOrCreate(
            ['grupo_id' => $colegio->id, 'doc_numero' => $documento],
            [
                'paquete_id' => $colegio->paquete_id,
                'subgrupo_id' => $bus->id,
                'doc_tipo' => 'DNI',
                'nombres' => $nombre,
                'fecha_nacimiento' => $nacimiento,
                'genero' => $genero,
                'grado' => '4',
                'seccion' => 'B',
                'estado' => Participante::ESTADO_PENDIENTE,
            ],
        );
    }
}
