# Práctica 3.3: consumo de una API externa

## Qué hace la pantalla

`PublicacionesAPI.jsx` consulta `https://jsonplaceholder.typicode.com/posts?_limit=5` con `fetch()` y muestra las cinco publicaciones en una lista. El botón "Volver a consultar" repite la petición.

| Estado | Qué se ve | Captura |
|---|---|---|
| Carga | Un indicador y el texto "Consultando publicaciones..." | `1-carga.jpg` |
| Éxito | Las cinco publicaciones | `2-exito-arriba.jpg` y `3-exito-abajo.jpg` |
| Error | El motivo de la falla y el botón para reintentar | `4-error-conexion.jpg` |

## Simulación de la falla de conexión

Se hizo que la consulta apuntara a un servidor que no existe. La aplicación no se cerró ni quedó cargando: mostró el mensaje "No hay conexión con el servidor" y mantuvo disponible el botón. Al restablecer la dirección correcta y volver a consultar, aparecieron otra vez las cinco publicaciones.

## Cómo se adaptaría al proyecto

Nuestra aplicación administra una tienda. Hoy, para agregar un producto, hay que escribir su nombre y tomarle una foto.

Con la API pública Open Food Facts se podría escribir el código de barras y obtener esos datos automáticamente. Por ejemplo, esta dirección devuelve el nombre, la marca y la imagen de un producto:

`https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=product_name,brands,image_url`

El flujo sería el mismo: carga, éxito, error y reintento. Cambiarían la dirección consultada y los datos que se muestran. El precio y el stock los seguiría ingresando la tienda.
