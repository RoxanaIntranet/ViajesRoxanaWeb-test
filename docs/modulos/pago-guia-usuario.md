# Guía de usuario — Pagos a proveedores

Guía práctica para administradores. Detalle técnico: [pago.md](./pago.md).

---

## ¿Para qué sirve?

Registrar lo que la agencia debe pagar a un proveedor (bus, aerolínea, etc.) por un grupo de viaje, y llevar el control de abonos parciales hasta cubrir el total.

---

## Paso a paso

### 1. Ver la lista

En el menú admin abre **Pagos**. Verás cada obligación con grupo, proveedor, monto, vencimiento, prioridad y estado (Pagado / No pagado).

Puedes filtrar por prioridad, estado, creador o buscar por texto.

### 2. Crear un pago

1. Pulsa crear / nuevo pago.
2. Elige el **grupo** y el **proveedor** (debe existir en el catálogo).
3. Indica monto, moneda, fecha de vencimiento y número de cuota del plan.
4. Opcional: usuario asignado, banco, observaciones y **voucher** (JPG, PNG o PDF, máx. 5 MB).
5. Guarda.

La **prioridad** (alta / media / baja) se calcula sola según los días que faltan para el vencimiento.

### 3. Registrar abonos (cuotas)

1. En la fila del pago, pulsa el botón verde **Cuotas**.
2. Revisa el resumen: **Total**, **Pagado**, **Falta**.
3. Ingresa fecha, monto y descripción del abono.
4. Guarda. El monto no puede superar lo que falta.

Cuando lo pagado alcanza el total, el pago pasa a **Pagado** automáticamente. Si eliminas un abono y baja el saldo cubierto, vuelve a **No pagado**.

### 4. Editar o eliminar

- Puedes editar los datos del pago (incluido un nuevo voucher).
- Puedes eliminar un abono desde el modal de cuotas.
- Al eliminar un pago se borran también sus abonos.

---

## Conceptos que suelen confundirse

| Concepto | Significado |
| --- | --- |
| Número de cuota del plan | Posición de esa obligación (ej. cuota 2 de 5). Campo del pago. |
| Cuotas / abonos | Pagos parciales que van cubriendo el monto. Tabla aparte. |

---

## Problemas frecuentes

| Qué ves | Qué hacer |
| --- | --- |
| «No hay proveedores activos» | Pedir que carguen proveedores en la base (aún no hay pantalla de catálogo). |
| No deja registrar abono | El pago ya está cubierto (Falta = 0) o el monto supera el saldo. |
| Voucher rechazado | Usa JPG, PNG o PDF y no pases de 5 MB. |
| Sin acceso al módulo | Solo usuarios admin. |
