# Documentación: Intranet Viajes Roxana

## 1. Arquitectura del Sistema

Sistema web para la gestión de viajes escolares y acceso de padres de familia.

Funciona como una aplicación web centralizada.

---

## Flujo del Sistema

---

## Tecnologías Utilizadas

### Frontend

- Blade
- Tailwind CSS
- JavaScript

### Backend

- PHP
- Laravel

### Base de Datos

- MySQL

### Infraestructura

- VPS DigitalOcean
- Ubuntu Server

### Control de Versiones

- GitHub Privado

---

# 2. Base de Datos

## Entidades Principales

- Usuarios
- Padres de familia
- Hijo
- Grupo
- Subgrupo
- Paquetes turísticos
- Equipaje
- Ficha médica
- Ficha nutricional
- Notificaciones
- Historial de actividades(no hay)
- pulsera nfc
- Documentación pendiente

---



## Documentación de Base de Datos Pendiente

- Diagrama Entidad Relación (DER)
- Diccionario de datos de todas las tablas
- Backup SQL
- Migraciones Laravel
- Seeders
- Manual de restauración

---



# 3. Integraciones Externas



## WhatsApp API



### Objetivo

Utilizar WhatsApp para:

- Registro de usuarios.
- Confirmaciones.
- Recordatorios de viaje.
- Alertas.
- Comunicación con padres.



### Proveedor

- **json.pe** — `POST https://api.whatsapp.json.pe/send/text`
- Servicio: `App\Services\WhatsAppService`
- Variables: `WHATSAPP_TOKEN`, `WHATSAPP_API_URL` en `.env`



### Documentación del módulo

- Registro de usuarios: `[docs/modulos/whatsapp-registro.md](modulos/whatsapp-registro.md)`



### Documentación Pendiente

- Costos y límites del plan json.pe.
- Política de reintentos y cola para todos los envíos.

---



## Correos Electrónicos



### Tecnología

- Laravel Mail(se cambiara ya q el servidor lo bloquea)



### Problemas Pendientes

- Recuperación de contraseña.
- Creación de cuenta.
- Confirmación de registro.
- Notificaciones automáticas.



### Documentar

- Configuración SMTP.
- Variables `.env`.
- Plantillas de correo.
- Flujo de envío.

---



# 4. Backups



## Información a Respaldar

- Código fuente.
- Base de datos.
- Archivos importantes.
- Configuración del servidor.

---



## Documentación Pendiente

- Frecuencia de backups.
- Ubicación de respaldos.
- Proceso de restauración.
- Responsable del mantenimiento.

---



# 5. Tareas Pendientes

- [x] Resolver módulo Salud.
- [ ] Documentar campos médicos.
- [ ] Corregir sistema de correos.
- [ ] Verificar integración WhatsApp.
- [ ] Crear README técnico.
- [ ] Generar DER.
- [ ] Crear diccionario de datos.
- [ ] Implementar backups automáticos.
- [x] Subir todo el sistema a GitHub oficial.