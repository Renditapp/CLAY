# Arcilla 06 · Punto de venta

Adaptación de [Pronto](https://github.com/SGrappelli/pronto) (licencia MIT) para Arcilla 06, café donde los clientes pintan cerámica en bizcocho.

## Qué agrega sobre Pronto

| Pantalla | Qué hace |
|---|---|
| **Caja** (`/pos`) | Pestañas Barra, Cerámica, Paquetes, Mini Clay y Extras, con buscador por nombre o clave. Cuentas abiertas por mesa o nombre que se guardan solas. El ticket separa barra y cerámica. Cobro con efectivo y cambio, tarjeta por Mercado Pago Point, QR o link de Mercado Pago, transferencia y pago mixto. Propina 0, 10, 15 o 20%. Al cobrar crea un folio por pieza y avisa si la celebración está a menos de 15 días. Ticket por WhatsApp. Funciona sin internet y sube las ventas y los folios al volver la conexión. |
| **Piezas y folios** (`/piezas`) | Tablero Pintada → En horno → Lista → Entregada. Folio `ARC-AAAAMMDD-NNN`. Entrega interna a 15 días (al cliente se le dice 15 a 20). Guarda de 30 días desde que está lista. Botón para avisar por WhatsApp (manual) y para meter piezas a una quema ($815). |
| **Cotizador** (`/cotizador`) | Busca la pieza y muestra el precio. Con el PIN de la dueña muestra costo, utilidad y margen real (sin IVA ni comisión de Mercado Pago de 3.5%). Cotiza grupos con anticipo y lo manda por WhatsApp. |
| **Fotos de piezas** | En cada pieza, botón **Fotos**: tomar foto con la cámara de la tableta o el celular, o subirla de la galería, por etapa (pintada, en horno, lista, entregada). Al cambiar de etapa se abre la ficha para fotografiarla. Al cobrar, cada folio tiene su botón de foto. Cada foto queda ligada a la pieza, su folio, el cliente y el ticket, con fecha y quién la tomó, y se ve como historial en la ficha. Se comprimen en la tableta (JPEG, 1600 px) antes de subir. |
| **Caja: fotos, leche y comanda** | Las piezas de cerámica salen con su foto en bizcocho (`public/piezas/<clave>.jpg`, del cotizador). Las bebidas con leche preguntan entera, deslactosada o vegetal (+$12, se cambia en `businesses.plant_milk_extra`). *Mandar comanda a barra* imprime solo lo de barra que falta mandar, sin precios y con la leche en grande; al cobrar, *Imprimir ticket del cliente* saca el ticket con precios, pago y folios. |
| **Foto al terminar de pintar** | Al cobrar, cada pieza muestra su número de orden de quema (ORD-0042), la entrega (15 días internos; al cliente se le dice del día 15 al 20) y en qué quema de la cola va. **Imprimir tarjetas** saca la tarjeta en la impresora de tickets para ponerla junto a la pieza. La foto se guarda con esos datos escritos en una franja abajo de la imagen. Días y piezas por quema se cambian en Piezas y folios → *Entrega y quema*. |
| **Cola de quema** | La columna Pintada va en orden de quema. *Elegir las siguientes N* marca las que caben en la próxima quema para meterlas al horno. |
| **Servicio al cliente** (`/servicio`) | Queja, comentario o felicitación ligada al ticket (desde la venta cobrada) o a la pieza, con foto opcional. Lista de abiertas y resueltas, con cómo se resolvió y botón de WhatsApp. |
| **Personal · checador** (`/personal`) | Cada persona checa con su PIN en la tableta: entrada, salir a descanso, regreso y salida (el sistema solo ofrece lo que toca). Foto opcional al checar. Con el PIN de la dueña: reporte semanal por persona con horas trabajadas contra su horario, descansos, retardos (tolerancia ajustable, 10 min), faltas y días sin salida; fotos de cada checada; exportar a Excel (CSV); alta de personal, horario por día y PIN de cada quien. |
| **Corte de caja** (`/corte`) | Apertura con fondo, entradas y salidas, ventas por forma de pago, barra y cerámica, propinas y comisión estimada. Conteo por billete, esperado contra contado, diferencia con nota obligatoria e impresión del corte Z. |

## Cómo ponerlo a funcionar

1. **Supabase**: crea un proyecto en supabase.com (plan gratis). En *Authentication → Providers → Email* desactiva "Confirm email".
2. **Variables**: copia `.env.example` a `.env` y llena las de Supabase. Mercado Pago es opcional (ver abajo).
3. **Base de datos**: las migraciones (la `039_arcilla06_fotos.sql` crea también el bucket privado `arcilla-fotos` de Storage, máx. 5 MB por foto, solo visible para tu negocio) de `supabase/migrations/` se aplican solas con `docker-compose up` (o una por una en el SQL Editor de Supabase, en orden).
4. **Hosting**: Vercel (gratis para empezar) o Docker en cualquier servidor. En Vercel solo hay que importar el repositorio y pegar las variables.
5. **Tu negocio**: entra a la app, regístrate y crea el negocio.
6. **Catálogo inicial**: en Supabase → SQL Editor corre `supabase/seed/arcilla06_catalogo.sql` una sola vez. Carga la carta del 17-nov y las 163 piezas del cotizador vigente del 12-nov (con clave, tamaño, precio y costo), los paquetes Escuelas ($299, mín. 15) y Peque (mín. 8, **precio pendiente: quedó en $1**), y pone la moneda en pesos y la zona horaria de México.
   - **Mini Clay** (niños 3 a 8 años, acrílico, **no se hornea**): después de la migración 043 corre `supabase/seed/arcilla06_mini_clay.sql`. Carga 15 productos (con jugo, merienda, hermanos y cumpleaños desde 8 niños, sin oso en cumpleaños). No crean folio ni orden de quema; la bebida del paquete sale en la comanda de barra y al cobrar se imprimen stickers "MINI CLAY · NO HORNEAR".
7. **PIN de dueña**: entra a Cotizador y crea tu PIN la primera vez.

## Mercado Pago (opcional)

Sin credenciales, la caja funciona igual: se cobra en la terminal Point o con tu QR, y en pantalla se confirma "Pago aprobado" o "Ya pagó".

Para que la caja mande el cobro a la terminal sola:

- `MP_ACCESS_TOKEN`: Mercado Pago → Tu negocio → Credenciales de producción.
- `MP_POINT_TERMINAL_ID`: la terminal debe estar en modo PDV. Su id sale de `GET https://api.mercadopago.com/terminals/v1/list`.

Usa la API de Órdenes (`POST /v1/orders`, tipo `point`) y Checkout Pro para los links. Hay que probarla con tu terminal antes de abrir.

## Límites conocidos de este MVP

- El reporte del checador se protege con el PIN de la dueña en pantalla, como el cotizador. Los PIN del personal se guardan cifrados en una tabla a la que la app no tiene acceso directo.
- Las fotos necesitan internet. Sin conexión, la venta se guarda pero la foto se toma después desde Piezas y folios.
- Espacio: cada foto pesa unos 200 a 400 KB. El plan gratis de Supabase trae 1 GB de Storage, unas 3,000 fotos.

- Una sola cuenta de acceso en la tableta. La vista de costo y margen se protege con el PIN de la dueña en la pantalla. No es un permiso de base de datos.
- Los avisos por WhatsApp son manuales (abren WhatsApp con el mensaje listo), como se decidió mientras la automatización está en pausa.
- Fase 2: inventario con recetas, compras, estado de resultados, balance y tablero.
