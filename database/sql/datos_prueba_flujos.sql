-- Datos de prueba para los flujos de padre, TC, doctor y encargado.
-- Cubre paquete → grupo (código de institución) → subgrupo → padrón,
-- y los hijos ya vinculados con su inscripción.
--
-- Contraseña de todas las cuentas: Demo1234
-- Reejecutable: borra antes solo filas marcadas DEMO / @demo.roxana.test.
--
-- Cómo probar
--   Registro nuevo:     código DEMO-PROMO (también DEMO-ESTUDIO, DEMO-FULLDAY, DEMO-CITY)
--   Padre sin hijos:    rosa.quispe@demo.roxana.test  → vincular una plaza pendiente
--   Padre con 1 hijo:   carlos.mendoza@demo.roxana.test
--   Madre con 2 hijos:  ana.torres@demo.roxana.test
--   Viaje de hoy:       luis.herrera@demo.roxana.test   (Full Day, fichas activas)
--   Sin fichas médicas: elena.rojas@demo.roxana.test    (City, ver_fichas = 0)
--   TC:                 tc.demo@demo.roxana.test
--   Doctor:             doctor.demo@demo.roxana.test
--   Encargado:          encargado.demo@demo.roxana.test
--
-- Vincular (tipo, documento, fecha). El padre no elige grupo ni subgrupo.
--   80100011  2012-05-04   pendiente, sin subgrupo (se asigna después)
--   80100012  2011-11-19   pendiente, ya en Bus 2 y habitación 202
--   80100013  cualquier fecha  el padrón no tiene fecha; se guarda la del padre
--   80100021  sin fecha        Full Day: se puede vincular solo con el documento
--   80100001  2012-03-15   ya vinculado a Carlos → el otro padre ve “ya vinculado”
--   80100099  2012-01-01   el mismo documento en dos grupos → “varios resultados”
--   80100030  2010-01-01   cancelado: no aparece para vincular
--   carnet 00801014 / 2012-08-30    y    pasaporte P801015 / 2011-12-01

USE viajesroxana;

-- CHAR(36) es el signo $. DBeaver lo toma como delimitador si va escrito en el hash.
SET @clave = CONCAT(
    CHAR(36), '2y', CHAR(36), '10', CHAR(36),
    'G2oPT.JVcpINsiYtluS0KOe/nO2U4Kutm3Y9z.mRlAlEqooEe9Rvi'
);

START TRANSACTION;

-- Limpieza. Autorizaciones y pagos bloquean el borrado del grupo;
-- las fichas bloquean el borrado del hijo.
DELETE a FROM autorizaciones a
INNER JOIN grupos g ON g.id = a.grupo_id
WHERE g.codigo LIKE 'DEMO-%';

DELETE p FROM pagos p
INNER JOIN grupos g ON g.id = p.grupo_id
WHERE g.codigo LIKE 'DEMO-%';

DELETE sf FROM salud_fichas sf
INNER JOIN hijos h ON h.id = sf.hijo_id
INNER JOIN users u ON u.id = h.user_id
WHERE u.email LIKE '%@demo.roxana.test';

DELETE nf FROM nutricion_fichas nf
INNER JOIN hijos h ON h.id = nf.hijo_id
INNER JOIN users u ON u.id = h.user_id
WHERE u.email LIKE '%@demo.roxana.test';

DELETE pa FROM participantes pa
INNER JOIN grupos g ON g.id = pa.grupo_id
WHERE g.codigo LIKE 'DEMO-%';

DELETE i FROM inscripciones i
INNER JOIN grupos g ON g.id = i.grupo_id
WHERE g.codigo LIKE 'DEMO-%';

DELETE h FROM hijos h
INNER JOIN users u ON u.id = h.user_id
WHERE u.email LIKE '%@demo.roxana.test';

DELETE s FROM subgrupos s
INNER JOIN grupos g ON g.id = s.grupo_id
WHERE g.codigo LIKE 'DEMO-%';

DELETE FROM grupos WHERE codigo LIKE 'DEMO-%';
DELETE FROM paquetes WHERE nombre LIKE '[DEMO]%';
DELETE FROM users WHERE email LIKE '%@demo.roxana.test';

-- Cuentas. rol: 1 padre, 3 TC, 4 doctor, 5 encargado.
-- parentesco: 1 padre, 2 madre, 3 apoderado.
INSERT INTO users (
    name, email, phone, tipo_doc, dni, parentesco, fecha_nacimiento,
    email_verified_at, password, is_admin, rol, estado,
    privacy_policy_accepted, terms_accepted, marketing_accepted,
    created_at, updated_at
) VALUES
('Carla Benavides', 'tc.demo@demo.roxana.test', '51981000001', 1, '70000001', NULL, '1990-04-12', NOW(), @clave, 0, 3, 1, 1, 1, 0, NOW(), NOW()),
('Jorge Salazar', 'doctor.demo@demo.roxana.test', '51981000002', 1, '70000002', NULL, '1985-09-03', NOW(), @clave, 0, 4, 1, 1, 1, 0, NOW(), NOW()),
('Pedro Huamán', 'encargado.demo@demo.roxana.test', '51981000003', 1, '70000003', NULL, '1988-01-20', NOW(), @clave, 0, 5, 1, 1, 1, 0, NOW(), NOW()),
('Carlos Mendoza', 'carlos.mendoza@demo.roxana.test', '51981000011', 1, '40111222', 1, '1982-06-10', NOW(), @clave, 0, 1, 1, 1, 1, 0, NOW(), NOW()),
('Ana Torres', 'ana.torres@demo.roxana.test', '51981000012', 1, '40222333', 2, '1984-11-02', NOW(), @clave, 0, 1, 1, 1, 1, 0, NOW(), NOW()),
('Rosa Quispe', 'rosa.quispe@demo.roxana.test', '51981000013', 1, '40333444', 3, '1979-02-28', NOW(), @clave, 0, 1, 1, 1, 1, 0, NOW(), NOW()),
('Luis Herrera', 'luis.herrera@demo.roxana.test', '51981000014', 1, '40444555', 1, '1986-07-19', NOW(), @clave, 0, 1, 1, 1, 1, 0, NOW(), NOW()),
('Elena Rojas', 'elena.rojas@demo.roxana.test', '51981000015', 1, '40555666', 2, '1983-12-05', NOW(), @clave, 0, 1, 1, 1, 1, 0, NOW(), NOW());

INSERT INTO paquetes (nombre, destino, descripcion, activo, created_at, updated_at) VALUES
('[DEMO] Promoción Cusco', 'Cusco, Perú', 'Viaje de promoción. El padre completa fichas y registra maletas.', 1, NOW(), NOW()),
('[DEMO] Estudio Arequipa', 'Arequipa, Perú', 'Viaje de estudio. Sirve para probar una fecha de nacimiento vacía en el padrón.', 1, NOW(), NOW()),
('[DEMO] Full Day Lunahuaná', 'Lunahuaná, Perú', 'Jornada de un solo día. No exige maletas y permite vincular sin fecha si el padrón no la tiene.', 1, NOW(), NOW()),
('[DEMO] City Lima', 'Lima, Perú', 'Paseo urbano con fichas médicas apagadas: el padre solo completa datos personales.', 1, NOW(), NOW());

-- tipo_viaje: 1 promoción, 2 estudio, 3 full day, 4 city.
-- La suma de capacidad_maxima de los subgrupos no supera grupos.capacidad.
INSERT INTO grupos (
    paquete_id, doctor_id, nombre, tipo_viaje, codigo, codigo_vuelo, aerolinea,
    fecha_inicio, fecha_fin, capacidad, activo, ver_fichas,
    url_mapa_gps, gps_activo, created_at, updated_at
)
SELECT p.id, d.id, 'Promoción Cusco 2027', 1, 'DEMO-PROMO', 'LA2041', 'LATAM',
       '2027-03-15', '2027-03-22', 16, 1, 1,
       'https://www.google.com/maps?q=-13.531950,-71.967463', 1, NOW(), NOW()
FROM paquetes p
JOIN users d ON d.email = 'doctor.demo@demo.roxana.test'
WHERE p.nombre = '[DEMO] Promoción Cusco';

INSERT INTO grupos (
    paquete_id, doctor_id, nombre, tipo_viaje, codigo,
    fecha_inicio, fecha_fin, capacidad, activo, ver_fichas,
    url_mapa_gps, gps_activo, created_at, updated_at
)
SELECT p.id, d.id, 'Estudio Arequipa 2027', 2, 'DEMO-ESTUDIO',
       '2027-04-06', '2027-04-10', 12, 1, 1,
       'https://www.google.com/maps?q=-16.409047,-71.537451', 1, NOW(), NOW()
FROM paquetes p
JOIN users d ON d.email = 'doctor.demo@demo.roxana.test'
WHERE p.nombre = '[DEMO] Estudio Arequipa';

INSERT INTO grupos (
    paquete_id, doctor_id, nombre, tipo_viaje, codigo,
    fecha_inicio, fecha_fin, capacidad, activo, ver_fichas,
    url_mapa_gps, gps_activo, created_at, updated_at
)
SELECT p.id, d.id, 'Full Day Lunahuaná', 3, 'DEMO-FULLDAY',
       '2026-11-18', '2026-11-18', 10, 1, 1,
       'https://www.google.com/maps?q=-12.998000,-76.150000', 1, NOW(), NOW()
FROM paquetes p
JOIN users d ON d.email = 'doctor.demo@demo.roxana.test'
WHERE p.nombre = '[DEMO] Full Day Lunahuaná';

INSERT INTO grupos (
    paquete_id, doctor_id, nombre, tipo_viaje, codigo,
    fecha_inicio, fecha_fin, capacidad, activo, ver_fichas,
    url_mapa_gps, gps_activo, created_at, updated_at
)
SELECT p.id, d.id, 'City Lima', 4, 'DEMO-CITY',
       '2026-11-16', '2026-11-20', 8, 1, 0,
       'https://www.google.com/maps?q=-12.046374,-77.042793', 1, NOW(), NOW()
FROM paquetes p
JOIN users d ON d.email = 'doctor.demo@demo.roxana.test'
WHERE p.nombre = '[DEMO] City Lima';

INSERT INTO subgrupos (
    grupo_id, tc_id, encargado_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal, email_encargado_principal,
    tipo_encargado_secundario, nombre_encargado_secundario, celular_encargado_secundario,
    capacidad_maxima, activo, observaciones, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, enc.id, 'Bus 1', 'Primer bus de la promoción.',
       'Colegio', 'Pedro Huamán', '51981000003', 'encargado.demo@demo.roxana.test',
       'directiva', 'Rosa Delgado', '51981000031',
       8, 1, 'Cupo 8. Dos alumnos ya vinculados.',
       'https://www.google.com/maps?q=-13.516000,-71.978000', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
JOIN users enc ON enc.email = 'encargado.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-PROMO';

INSERT INTO subgrupos (
    grupo_id, tc_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal,
    capacidad_maxima, activo, observaciones, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, 'Bus 2', 'Segundo bus de la promoción.',
       'director', 'Marta Quispe', '51981000032',
       8, 1, 'Una vinculada y un pendiente preasignado.',
       'https://www.google.com/maps?q=-13.522000,-71.970000', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-PROMO';

INSERT INTO subgrupos (
    grupo_id, tc_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal,
    capacidad_maxima, activo, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, 'Aula A', 'Primer subgrupo del viaje de estudio.',
       'Colegio', 'Luis Cárdenas', '51981000033',
       6, 1, 'https://www.google.com/maps?q=-16.398000,-71.536000', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-ESTUDIO';

INSERT INTO subgrupos (
    grupo_id, tc_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal,
    capacidad_maxima, activo, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, 'Aula B', 'Segundo subgrupo del viaje de estudio.',
       'Jefe', 'Elena Vargas', '51981000034',
       6, 1, 'https://www.google.com/maps?q=-16.410000,-71.540000', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-ESTUDIO';

INSERT INTO subgrupos (
    grupo_id, tc_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal,
    capacidad_maxima, activo, observaciones, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, 'Grupo único', 'Único subgrupo del full day. El viaje es hoy.',
       'otro', 'Carla Benavides', '51981000001',
       10, 1, 'Viaje en curso: ubicación y monitoreo del día.',
       'https://www.google.com/maps?q=-12.998000,-76.150000', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-FULLDAY';

INSERT INTO subgrupos (
    grupo_id, tc_id, nombre, descripcion,
    tipo_encargado_principal, nombre_encargado_principal, celular_encargado_principal,
    capacidad_maxima, activo, observaciones, url_mapa, gps_activo, created_at, updated_at
)
SELECT g.id, tc.id, 'Van 1', 'Único subgrupo del city. Viaje en curso, sin fichas médicas.',
       'Colegio', 'Nora Flores', '51981000035',
       8, 1, 'ver_fichas del grupo está apagado.',
       'https://www.google.com/maps?q=-12.046374,-77.042793', 1, NOW(), NOW()
FROM grupos g
JOIN users tc ON tc.email = 'tc.demo@demo.roxana.test'
WHERE g.codigo = 'DEMO-CITY';

-- Hijos ya vinculados. porcentaje_perfil = 0: las fichas siguen pendientes a propósito.
INSERT INTO hijos (
    user_id, nombres, doc_tipo, doc_numero, fecha_nacimiento, genero, pais_origen,
    grado, seccion, ver_fichas, porcentaje_perfil, created_at, updated_at
)
SELECT u.id, 'Lucía Mendoza', 'DNI', '80100001', '2012-03-15', 'femenino', 'Perú', '5', 'A', 1, 0, NOW(), NOW()
FROM users u WHERE u.email = 'carlos.mendoza@demo.roxana.test'
UNION ALL
SELECT u.id, 'Mateo Torres', 'DNI', '80100002', '2011-07-08', 'masculino', 'Perú', '5', 'A', 1, 0, NOW(), NOW()
FROM users u WHERE u.email = 'ana.torres@demo.roxana.test'
UNION ALL
SELECT u.id, 'Camila Torres', 'DNI', '80100003', '2013-01-22', 'femenino', 'Perú', '5', 'B', 1, 0, NOW(), NOW()
FROM users u WHERE u.email = 'ana.torres@demo.roxana.test'
UNION ALL
SELECT u.id, 'Emma Herrera', 'DNI', '80100022', '2014-02-02', 'femenino', 'Perú', '2', 'A', 1, 0, NOW(), NOW()
FROM users u WHERE u.email = 'luis.herrera@demo.roxana.test'
UNION ALL
SELECT u.id, 'Bruno Rojas', 'DNI', '80100041', '2012-09-09', 'masculino', 'Perú', '4', 'C', 1, 0, NOW(), NOW()
FROM users u WHERE u.email = 'elena.rojas@demo.roxana.test';

INSERT INTO inscripciones (
    hijo_id, paquete_id, grupo_id, subgrupo_id, usuario_id,
    habitacion, pulsera_puesta, pulsera_puesta_at, confirmado, trip_attendance_status,
    created_at, updated_at
)
SELECT h.id, g.paquete_id, g.id, s.id, h.user_id, '101', 1, NOW(), 1, 'attending', NOW(), NOW()
FROM hijos h
JOIN grupos g ON g.codigo = 'DEMO-PROMO'
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Bus 1'
WHERE h.doc_numero = '80100001'
UNION ALL
SELECT h.id, g.paquete_id, g.id, s.id, h.user_id, '102', 0, NULL, 1, 'attending', NOW(), NOW()
FROM hijos h
JOIN grupos g ON g.codigo = 'DEMO-PROMO'
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Bus 1'
WHERE h.doc_numero = '80100002'
UNION ALL
SELECT h.id, g.paquete_id, g.id, s.id, h.user_id, '201', 0, NULL, 1, 'attending', NOW(), NOW()
FROM hijos h
JOIN grupos g ON g.codigo = 'DEMO-PROMO'
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Bus 2'
WHERE h.doc_numero = '80100003'
UNION ALL
SELECT h.id, g.paquete_id, g.id, s.id, h.user_id, NULL, 0, NULL, 1, 'attending', NOW(), NOW()
FROM hijos h
JOIN grupos g ON g.codigo = 'DEMO-FULLDAY'
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Grupo único'
WHERE h.doc_numero = '80100022'
UNION ALL
SELECT h.id, g.paquete_id, g.id, s.id, h.user_id, NULL, 0, NULL, 1, 'attending', NOW(), NOW()
FROM hijos h
JOIN grupos g ON g.codigo = 'DEMO-CITY'
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Van 1'
WHERE h.doc_numero = '80100041';

-- Padrón. Vinculado apunta al hijo y a la inscripción; pendiente todavía no.
INSERT INTO participantes (
    grupo_id, paquete_id, subgrupo_id, habitacion, pulsera_puesta, pulsera_puesta_at,
    doc_tipo, doc_numero, nombres, fecha_nacimiento, grado, seccion, genero, pasaporte,
    estado, hijo_id, usuario_id, inscripcion_id, vinculado_at, created_at, updated_at
)
SELECT i.grupo_id, i.paquete_id, i.subgrupo_id, i.habitacion, i.pulsera_puesta, i.pulsera_puesta_at,
       h.doc_tipo, h.doc_numero, h.nombres, h.fecha_nacimiento, h.grado, h.seccion, h.genero, h.pasaporte,
       'vinculado', h.id, h.user_id, i.id, NOW(), NOW(), NOW()
FROM hijos h
JOIN inscripciones i ON i.hijo_id = h.id
JOIN users u ON u.id = h.user_id
WHERE u.email LIKE '%@demo.roxana.test';

INSERT INTO participantes (
    grupo_id, paquete_id, subgrupo_id, habitacion,
    doc_tipo, doc_numero, nombres, fecha_nacimiento, grado, seccion, genero, pasaporte,
    estado, created_at, updated_at
)
SELECT g.id, g.paquete_id, NULL, NULL,
       'DNI', '80100011', 'Sofía Ramos', '2012-05-04', '4', 'B', 'femenino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g WHERE g.codigo = 'DEMO-PROMO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, '202',
       'DNI', '80100012', 'Diego Vargas', '2011-11-19', '5', 'B', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Bus 2'
WHERE g.codigo = 'DEMO-PROMO'
UNION ALL
SELECT g.id, g.paquete_id, NULL, NULL,
       'DNI', '80100099', 'Andrés Duplicado', '2012-01-01', '5', 'A', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g WHERE g.codigo = 'DEMO-PROMO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'DNI', '80100013', 'Valentina Cruz', NULL, '3', 'A', 'femenino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Aula A'
WHERE g.codigo = 'DEMO-ESTUDIO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'DNI', '80100099', 'Andrés Duplicado', '2012-01-01', '5', 'A', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Aula A'
WHERE g.codigo = 'DEMO-ESTUDIO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'carnet_extranjeria', '00801014', 'Kenji Sato', '2012-08-30', '4', 'A', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Aula B'
WHERE g.codigo = 'DEMO-ESTUDIO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'pasaporte', 'P801015', 'Emma Collins', '2011-12-01', '5', 'C', 'femenino', 'P801015',
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Aula B'
WHERE g.codigo = 'DEMO-ESTUDIO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'DNI', '80100030', 'Renato Cancelado', '2010-01-01', '5', 'A', 'masculino', NULL,
       'cancelado', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Aula B'
WHERE g.codigo = 'DEMO-ESTUDIO'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'DNI', '80100021', 'Joaquín Paredes', NULL, '2', 'A', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Grupo único'
WHERE g.codigo = 'DEMO-FULLDAY'
UNION ALL
SELECT g.id, g.paquete_id, NULL, NULL,
       'DNI', '80100023', 'Pía Fuentes', '2013-04-18', '2', 'B', 'femenino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g WHERE g.codigo = 'DEMO-FULLDAY'
UNION ALL
SELECT g.id, g.paquete_id, s.id, NULL,
       'DNI', '80100042', 'Alonso Medina', '2012-10-10', '4', 'C', 'masculino', NULL,
       'pendiente', NOW(), NOW()
FROM grupos g
JOIN subgrupos s ON s.grupo_id = g.id AND s.nombre = 'Van 1'
WHERE g.codigo = 'DEMO-CITY';

COMMIT;
