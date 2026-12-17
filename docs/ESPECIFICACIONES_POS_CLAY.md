# Punto de venta CLAY: especificaciones

Versión 7 de diciembre de 2026. Aquí están todas las reglas que Raquel decidió para la maqueta. Esta lista es la guía para pasarlas al sistema real.

Maqueta: https://claude.ai/artifact/2Bz2BVwsxtMsndiwN8rsyH. La copia de la maqueta está en la carpeta del proyecto: clay/punto_de_venta/.maqueta_pos_2026-12-07.html y .maqueta_pos_piezas.json.

## 1. Perfiles y acceso

- Hay dos perfiles: Personal y Dueña. Para entrar como Dueña se pide un PIN; en la maqueta es 1234.
- El personal puede usar Caja, Piezas y folios, Servicio al cliente, Personal (checador) y Corte del día.
- El personal NO puede editar productos. El botón "Editar productos" solo aparece en el perfil de la dueña.
- Solo la dueña ve el Perfil, con Inventario, Compras y requisiciones, Catálogo de caja, Datos del ticket y Reportes del personal.

## 2. Caja

### Cuentas abiertas

- Se pueden tener varias cuentas abiertas al mismo tiempo, una por mesa o por cliente.
- Se puede cambiar de una cuenta a otra y seguir agregando productos.
- Una cuenta se cobra cuando el cliente termina.

### Barra

- La carta de la barra es la vigente del 17 de noviembre.
- Bebidas con leche: entera o deslactosada no tienen cargo extra; la leche vegetal cuesta +$12.
- Las papas locas preguntan por limón, salsa botanera, salsa inglesa y tajín. Los cuatro vienen marcados de inicio, ninguno tiene costo, y van en la comanda y en el ticket. Del inventario solo se descuentan los que se eligieron.

### Cerámica

- Cada pieza muestra su foto en bizcocho y su código, y se puede buscar por nombre o por código.

### Edición de productos (solo la dueña)

- Desde la misma Caja se puede cambiar el nombre, el precio, el costo, la foto (con la cámara o desde la galería), el código y la nota personal.
- También se pueden ocultar, eliminar, restaurar y agregar productos.

### Comanda a barra

- La comanda se imprime aparte del ticket.
- No lleva precios y solo incluye lo que todavía no se ha mandado a barra.

## 3. Cobro

- Formas de pago: efectivo, tarjeta (Mercado Pago Point), QR o link de pago, transferencia, y pagos mixtos.
- La propina es opcional: 0, 10, 15 o 20 %, u otra cantidad.
  - No lleva IVA.
  - En el ticket aparece debajo del TOTAL como "Propina voluntaria", seguida de "Total pagado".
  - En el corte se lleva por separado, porque es para el equipo.
- Regla de Raquel: si la venta incluye una pieza o un paquete, es obligatorio poner el nombre del cliente y su WhatsApp a 10 dígitos. Si faltan, no se puede cobrar.
- Al terminar la venta, en "Venta cobrada" cada pieza tiene tres botones: Tomar foto, Galería y Tarjeta. También está el botón "Imprimir tarjetas de registro".

## 4. Ticket del cliente

- Cumple con la regla 2.7.1.24 del SAT:
  - nombre comercial, RFC, régimen fiscal y dirección;
  - lugar y fecha;
  - folio;
  - cantidad y descripción de cada producto;
  - total.
- Los precios ya incluyen IVA. El ticket muestra el subtotal (total ÷ 1.16), el IVA desglosado y el total.
- Además lleva:
  - el nombre y el WhatsApp del cliente;
  - la propina voluntaria;
  - la leyenda para pedir factura;
  - la política de entrega de piezas.
- Los datos del negocio se editan en Catálogo › Datos del ticket. PENDIENTE: el RFC, el régimen y la dirección reales.

## 5. Piezas y folios

- Formato de folio: ARC-AAAAMMDD-NNN.
- Cada pieza recibe un número de orden de quema (ORD) según el orden en que llega.
- Entrega: 15 días normal, 20 como máximo. Capacidad del horno: 40 piezas. Las tres cifras se pueden editar.
- Fotos: solo se toman dos, "recién pintada" y, si se quiere, "al entregar". En el horno NO se toman fotos.
- La foto lleva una banda con el ORD y el folio, la pieza y el cliente, la fecha en que se pintó y la de entrega, y la quema.
- Tarjeta de registro: se imprime en 58 mm. No se escribe ni se pega nada sobre la pieza.
- Las piezas se ven ordenadas por fecha de entrega:
  - Atrasadas;
  - Críticas: faltan 3 días o menos;
  - Esta semana: faltan de 4 a 7 días;
  - Con tiempo;
  - Listas para recoger: primero las que todavía no se le avisaron al cliente; el recordatorio aparece después de 7 días;
  - Entregadas.
- Mensajes al cliente:
  - Al tocar "Marcar lista" se abre un mensaje que se puede editar. Lleva nombre, pieza, folio, horario y fecha límite para recoger.
  - La fecha límite es el día en que la pieza quedó lista más 40 días (regla de Raquel).
  - Hay un recordatorio con los días que quedan.
  - Cada pieza guarda un registro de los mensajes que se le mandaron.
  - Las plantillas, el horario y los días se editan en Piezas › cambiar.
  - El envío automático necesita la API de WhatsApp Cloud. Queda en pausa hasta antes de abrir.
- PENDIENTE: el horario real. En la maqueta es de martes a domingo, de 10 a 20.

## 6. Inventario (solo la dueña)

- Barra:
  - Los insumos y las recetas vienen del maestro.
  - Cada venta descuenta su receta según la leche que se eligió.
- Cerámica:
  - Cada pieza vendida descuenta un bizcocho.
  - Cada pieza descuenta también su pintura: los ml de color y los gramos de transparente del cotizador del 4 de diciembre, columnas N y O.
  - Hay buscador y columna de código.
- Esmaltes Stroke & Coat:
  - Cada uno de sus 13 colores se lleva por separado: SC-95, 9, 76, 73, 35, 3, 26, 16, 15, 13, 12, 11 y 10.
  - El mínimo es 7.5 oz por color.
  - El gasto de color de cada pieza se reparte por partes iguales entre los colores.
- Lo que se puede hacer:
  - Sacar: registra una merma con su motivo.
  - Entrada: registra una compra directa.
  - Nuevo insumo.
  - Movimientos: el historial.
  - Contar inventario: es el conteo semanal. Corrige las existencias y muestra en pesos lo que faltó o sobró.
- PENDIENTE: el color de los 2 frascos de 2 oz.

## 7. Compras y requisiciones (solo la dueña)

- La lista de compras se arma sola con todo lo que está por debajo del mínimo. El mínimo equivale a 3 días de uso, y se compra el mínimo más una semana.
- La lista se agrupa por proveedor.
- Las requisiciones van separadas: las de Barra se numeran REQ-B-nnn y las de Cerámica REQ-C-nnn.
- Cada requisición pasa por tres estados: pendiente, comprada y recibida. Al marcarla como recibida, suma al inventario.
- Se puede generar el texto para mandar el pedido por WhatsApp.
- La cerámica incluye el esmalte de color (frasco de 16 oz a $510.80) y el transparente (kg a $500).

## 8. Corte del día

- Ventas por forma de pago, con la propina aparte.
- Salidas de efectivo, cada una con su motivo.
- Mercado Pago: se compara lo que dice su reporte con lo que registró el sistema.
- Efectivo (regla de Raquel, 7 de diciembre):
  - Se cuenta UN solo total que incluye el fondo. No se cuenta por billetes ni monedas, para que el corte sea rápido.
  - Debe haber = fondo + ventas en efectivo + propinas en efectivo − salidas.
  - El resultado se muestra como "Cuadra", "Falta $X" o "Sobra $X".
- El empleado que entrega se elige de una lista. También hay un campo de notas.
- Se imprime una hoja con firma de quien entrega y de la dueña. Al imprimirla se cierra el día y el corte queda en el historial.

## 9. Impresión

- Hay UNA sola impresora térmica de 58 mm para todo: la comanda a barra, el ticket del cliente, las tarjetas de registro y el corte.
- Debe conectarse a la tableta por Bluetooth o por red.

## 10. Personal (checador)

- Cada persona tiene su propio PIN, que no le da acceso a la app.
- Se registran cuatro momentos: entrada, descanso, regreso y salida. La foto es opcional.
- Reporte semanal, que se ve con el PIN de la dueña:
  - horas trabajadas contra el horario;
  - retardos, con 10 minutos de tolerancia;
  - faltas;
  - exportación a CSV.
- Horarios reales:
  - vespertino: martes a domingo, de 16:00 a 20:30;
  - matutino: jueves a domingo, de 9:30 a 13:00.

## 11. Mercado Pago

- El punto de venta es el "cerebro". Mercado Pago solo se usa para cobrar: con el Point integrado, con QR y con links para los anticipos.
- No hace falta pagar el "Sistema de gestión" de Mercado Pago.
- PENDIENTE: qué plan es el de $190 al año.

## 12. Qué ya está en el código real y qué falta

Lo que ya está en el PR 2 de Renditapp/CLAY:

- fotos con cámara en vivo;
- orden de quema;
- tarjetas;
- checador;
- leche;
- comanda aparte;
- foto en bizcocho.

Lo que falta pasar de la maqueta al código (necesita el OK de Raquel):

- inventario y compras;
- catálogo editable;
- cuentas abiertas;
- propina;
- WhatsApp obligatorio;
- ticket SAT;
- corte con total de efectivo;
- piezas por fecha y mensajes;
- quitar las fotos de la etapa de horno.

Para poner el sistema en línea falta además un proyecto de Supabase aparte. Nunca se debe usar rendit-db.

## Mini Clay (17-dic-2026)

Niños de 3 a 8 años. Pieza de bizcocho pintada con acrílico: **no se hornea** y se la llevan el mismo día. Pestaña propia "Mini Clay" en Caja, con la etiqueta **NO HORNEAR · se entrega hoy** en cada producto y en el ticket.

| Pieza (todas con jugo) | Con jugo | Hermanos (2 iguales + 2 jugos) | Cumpleaños por niño (mín. 8) |
|---|---|---|---|
| Puerco alcancía | $185 | $349 | $329 |
| Muñeco maceta sentado | $185 | $349 | $329 |
| Maceta hexagonal geo | $155 | $289 | $299 |
| Oso geo | $235 | $449 | no aplica |

- No crea folio, ni orden de quema, ni aviso de WhatsApp de pieza lista. La base de datos lo bloquea (migración 043).
- La bebida del paquete sale en la comanda de barra. Sin merienda (quitada el 17-dic).
- El cumpleaños Mini Clay se vende desde la pestaña Paquetes.
- Al cobrar se imprimen stickers "MINI CLAY · NO HORNEAR" (uno por pieza; Hermanos = 2) para ponerlos debajo de la pieza.
- El ticket lleva la leyenda: pieza decorativa, no apta para horno, microondas, lavavajillas ni alimentos.
- Fuente: Word `MINI_CLAY_NINOS_PROPUESTA_2026-12-16.docx`; oso fuera del cumpleaños por decisión del 17-dic.
