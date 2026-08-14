<style>
  .entregable h2 { color: #8B1A1A; font-size: 1.25rem; margin-top: 2rem; margin-bottom: 0.25rem; }
  .entregable .instruccion { color: #888; font-style: italic; font-size: 0.9rem; margin-bottom: 0.75rem; }
  .entregable table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; font-size: 0.95rem; }
  .entregable th { background-color: #8B1A1A; color: #fff; font-weight: bold; text-align: left; padding: 8px 12px; border: 1px solid #ccc; }
  .entregable td { padding: 8px 12px; border: 1px solid #ccc; vertical-align: top; }
  .entregable .tabla-meta td:first-child { background-color: #fdf2f2; color: #8B1A1A; font-weight: bold; width: 28%; }
  .entregable .tabla-kv td:first-child { background-color: #fdf2f2; color: #8B1A1A; font-weight: bold; width: 28%; }
  .entregable tr:nth-child(even) td:not(:first-child) { background-color: #fafafa; }
</style>

<div class="entregable">

# DOCUMENTACIÓN DE INTRANET SISTEMA ADMINISTRATIVO

<!-- Encabezado del entregable -->

<table class="tabla-meta">
  <tr>
    <td>Nombre del módulo</td>
    <td>[Nombre del módulo]</td>
  </tr>
  <tr>
    <td>Responsable</td>
    <td>[Nombre del responsable]</td>
  </tr>
  <tr>
    <td>Fecha</td>
    <td>13/08/2026</td>
  </tr>
  <tr>
    <td>Versión</td>
    <td>[1.0]</td>
  </tr>
  <tr>
    <td>Estado</td>
    <td>☐ Pendiente &nbsp; ☐ En desarrollo &nbsp; ☐ En revisión &nbsp; ☐ Aprobado</td>
  </tr>
</table>

---

## 1. Objetivo del módulo

<p class="instruccion">Explique en palabras simples para qué existe este módulo.</p>

<table class="tabla-kv">
  <tr>
    <td>¿Qué problema resuelve?</td>
    <td>[Describir el problema principal]</td>
  </tr>
  <tr>
    <td>¿Quién lo utiliza?</td>
    <td>[Tipo de usuario o rol]</td>
  </tr>
  <tr>
    <td>¿Qué permite hacer?</td>
    <td>[Acciones principales]</td>
  </tr>
  <tr>
    <td>Resultado esperado</td>
    <td>[Qué debe ocurrir al finalizar]</td>
  </tr>
</table>

---

## 2. Descripción general

<p class="instruccion">Resumen corto del funcionamiento. Evite términos técnicos innecesarios.</p>

<table class="tabla-kv">
  <tr>
    <td>Descripción</td>
    <td>[Explicar el módulo en 3 a 5 líneas]</td>
  </tr>
  <tr>
    <td>Entrada principal</td>
    <td>[Desde dónde ingresa el usuario]</td>
  </tr>
  <tr>
    <td>Salida o resultado</td>
    <td>[Qué pantalla, dato o proceso obtiene]</td>
  </tr>
</table>

---

## 3. Flujo del módulo

<p class="instruccion">Use este flujo como referencia y complete la función de cada capa.</p>

<table>
  <tr>
    <th>Paso</th>
    <th>Componente</th>
    <th>¿Qué ocurre?</th>
  </tr>
  <tr>
    <td>1</td>
    <td>Usuario</td>
    <td>[Realiza una acción]</td>
  </tr>
  <tr>
    <td>2</td>
    <td>Ruta</td>
    <td>[Recibe la solicitud]</td>
  </tr>
  <tr>
    <td>3</td>
    <td>Controller</td>
    <td>[Valida y coordina]</td>
  </tr>
  <tr>
    <td>4</td>
    <td>Service</td>
    <td>[Aplica la lógica del negocio]</td>
  </tr>
  <tr>
    <td>5</td>
    <td>Modelo</td>
    <td>[Consulta o modifica datos]</td>
  </tr>
  <tr>
    <td>6</td>
    <td>Base de datos</td>
    <td>[Guarda o devuelve información]</td>
  </tr>
</table>

---

## 4. Archivos importantes

<p class="instruccion">Registre solo los archivos clave. Indique la ruta completa y para qué sirve cada uno.</p>

<table>
  <tr>
    <th>Archivo o componente</th>
    <th>Ruta</th>
    <th>Función</th>
  </tr>
  <tr>
    <td>[Archivo 1]</td>
    <td>[app/...]</td>
    <td>[Responsabilidad principal]</td>
  </tr>
  <tr>
    <td>[Archivo 2]</td>
    <td>[resources/...]</td>
    <td>[Responsabilidad principal]</td>
  </tr>
  <tr>
    <td>[Archivo 3]</td>
    <td>[routes/...]</td>
    <td>[Responsabilidad principal]</td>
  </tr>
  <tr>
    <td>[Otro]</td>
    <td>[ruta]</td>
    <td>[Responsabilidad principal]</td>
  </tr>
</table>

---

## 5. Tablas relacionadas

<p class="instruccion">Incluya únicamente las tablas que el módulo consulta o modifica.</p>

<table>
  <tr>
    <th>Tabla</th>
    <th>Uso dentro del módulo</th>
    <th>Campos clave</th>
  </tr>
  <tr>
    <td>usuarios</td>
    <td>[Cómo se utiliza]</td>
    <td>[id, correo, estado...]</td>
  </tr>
  <tr>
    <td>inscripciones</td>
    <td>[Cómo se utiliza]</td>
    <td>[id, usuario_id...]</td>
  </tr>
  <tr>
    <td>grupos</td>
    <td>[Cómo se utiliza]</td>
    <td>[id, nombre...]</td>
  </tr>
  <tr>
    <td>[Otra tabla]</td>
    <td>[Cómo se utiliza]</td>
    <td>[Campos principales]</td>
  </tr>
</table>

---

## 6. Reglas de negocio

<p class="instruccion">Escriba reglas concretas que siempre deben cumplirse.</p>

<table>
  <tr>
    <th>N.º</th>
    <th>Regla</th>
    <th>¿Qué pasa si no se cumple?</th>
  </tr>
  <tr>
    <td>1</td>
    <td>Un usuario no puede registrarse dos veces.</td>
    <td>[Mensaje o bloqueo]</td>
  </tr>
  <tr>
    <td>2</td>
    <td>Un pago debe conservar su historial.</td>
    <td>[Acción esperada]</td>
  </tr>
  <tr>
    <td>3</td>
    <td>Una pulsera solo puede pertenecer a una persona.</td>
    <td>[Acción esperada]</td>
  </tr>
  <tr>
    <td>4</td>
    <td>[Nueva regla]</td>
    <td>[Acción esperada]</td>
  </tr>
</table>

---

## 7. Decisiones técnicas

<p class="instruccion">Deje registro del motivo de las decisiones importantes para evitar dudas futuras.</p>

<table>
  <tr>
    <th>Fecha</th>
    <th>Decisión tomada</th>
    <th>¿Por qué?</th>
    <th>Alternativas evaluadas</th>
  </tr>
  <tr>
    <td>[dd/mm]</td>
    <td>[Decisión]</td>
    <td>[Motivo]</td>
    <td>[Opciones descartadas]</td>
  </tr>
  <tr>
    <td>[dd/mm]</td>
    <td>[Decisión]</td>
    <td>[Motivo]</td>
    <td>[Opciones descartadas]</td>
  </tr>
</table>

---

## 8. Futuras mejoras

<p class="instruccion">Separe lo pendiente de las ideas nuevas. Así será más fácil priorizar.</p>

<table>
  <tr>
    <th>Tipo</th>
    <th>Mejora o funcionalidad</th>
    <th>Prioridad</th>
    <th>Responsable</th>
    <th>Estado</th>
  </tr>
  <tr>
    <td>Mejora pendiente</td>
    <td>[Detalle]</td>
    <td>Alta / Media / Baja</td>
    <td>[Nombre]</td>
    <td>Pendiente</td>
  </tr>
  <tr>
    <td>Nueva funcionalidad</td>
    <td>[Detalle]</td>
    <td>Alta / Media / Baja</td>
    <td>[Nombre]</td>
    <td>Por evaluar</td>
  </tr>
  <tr>
    <td>[Tipo]</td>
    <td>[Detalle]</td>
    <td>[Prioridad]</td>
    <td>[Nombre]</td>
    <td>[Estado]</td>
  </tr>
</table>

---

## 9. Aprobación

<table class="tabla-kv">
  <tr>
    <td>Revisado por</td>
    <td>[Nombre y cargo]</td>
  </tr>
  <tr>
    <td>Fecha de revisión</td>
    <td>[dd/mm/aaaa]</td>
  </tr>
  <tr>
    <td>Resultado</td>
    <td>☐ Aprobado &nbsp; ☐ Aprobado con observaciones &nbsp; ☐ Requiere ajustes</td>
  </tr>
  <tr>
    <td>Observaciones</td>
    <td>[Comentarios finales]</td>
  </tr>
</table>

</div>
