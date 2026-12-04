# LawWare · Rutas para probar en Postman

La colección [LawWare.postman_collection.json](LawWare.postman_collection.json) incluye **23 endpoints y 24 solicitudes**, contando una prueba adicional con una opción inválida.

## Preparación

1. Abre Postman, selecciona **Import** y carga la colección JSON.
2. En **Variables**, usa como `baseUrl` la dirección del backend. En la prueba fue `http://127.0.0.1:3000`. Si arrancas el backend en el puerto 3001, usa `http://127.0.0.1:3001`.
3. Envía `GET {{baseUrl}}/health`. Debe devolver `200` y `{"status":"ok"}`. La vista previa del frontend en el puerto 3002 sirve para probar desde el navegador.

## Recorrido que funciona en desarrollo

En la colección, ejecuta **Estado del servidor** y después **Aprendizaje de demostración**. Estas solicitudes funcionan sin token.

| Paso | Método | Ruta relativa a `{{baseUrl}}` | Respuesta esperada |
|---|---|---|---|
| 1 | `GET` | `/` | `200` y el texto «Backend funcionando correctamente». |
| 2 | `GET` | `/health` | `200` y `{"status":"ok"}`. |
| 3 | `GET` | `/api/v1/demo/aprendizaje/ruta` | `200` con los mundos de ejemplo. |
| 4 | `GET` | `/api/v1/demo/aprendizaje/leccion` | `200` con las secciones de la lección. |
| 5 | `GET` | `/api/v1/demo/aprendizaje/caso` | `200` con cuatro opciones. |
| 6 | `POST` | `/api/v1/demo/aprendizaje/resultado` | `200` con la consecuencia calculada por el servidor. |

En el paso 6, elige **Body → raw → JSON** y envía una opción devuelta por el caso. Con la opción `b`, el resultado esperado es «El riesgo sigue presente».

```json
{
  "optionId": "b"
}
```

Si envías `{"optionId":"inexistente"}`, la respuesta esperada es `400` con `INVALID_DECISION`. La colección incluye esta comprobación en **Validar una opción inexistente**.

## Acceso, creación de mundos y catálogo

Para comprobar el rechazo de solicitudes sin sesión, deja vacía la variable `accessToken`. Para comprobar la ruta con sesión, configura un access token válido para la API de Auth0 en esa variable local. Sin token, las rutas de la tabla responden `401 UNAUTHENTICATED`. Si el backend no tiene Auth0 configurado y recibe un token, responde `503 AUTH_UNAVAILABLE`.

| Flujo | Método | Ruta relativa a `{{baseUrl}}` | Respuesta actual con token válido |
|---|---|---|---|
| Comprobar sesión | `GET` | `/api/v1/auth/me` | `200` con `{"authenticated":true}`. No devuelve el tipo de usuario. |
| Listar mundos del docente | `GET` | `/api/v1/teacher/modules` | `501 FEATURE_NOT_IMPLEMENTED`. |
| Crear mundo | `POST` | `/api/v1/teacher/modules` | `501 FEATURE_NOT_IMPLEMENTED`. |
| Editar mundo | `PATCH` | `/api/v1/teacher/modules/{{moduleId}}` | `501 FEATURE_NOT_IMPLEMENTED`. |
| Publicar mundo | `POST` | `/api/v1/teacher/modules/{{moduleId}}/publish` | `501 FEATURE_NOT_IMPLEMENTED`. |
| Listar catálogo | `GET` | `/api/v1/modules` | `501 FEATURE_NOT_IMPLEMENTED`. |
| Consultar un mundo | `GET` | `/api/v1/modules/{{moduleId}}` | `501 FEATURE_NOT_IMPLEMENTED`. |

El acceso por tipo de usuario y el recorrido **crear → publicar → abrir como público general** todavía no pueden completarse con estos endpoints. El `501` confirma que la ruta está registrada, pero su servicio de negocio está pendiente.

## Otras rutas protegidas

Las siguientes rutas siguen el mismo comportamiento. Devuelven `401` sin token y `501` con token válido. Usa identificadores ficticios en `moduleId`, `lessonId` y `caseId` para comprobar esos estados.

| Método | Ruta relativa a `{{baseUrl}}` |
|---|---|
| `GET` | `/api/v1/me/profile` |
| `PATCH` | `/api/v1/me/profile` |
| `GET` | `/api/v1/me/learning-path` |
| `GET` | `/api/v1/me/achievements` |
| `GET` | `/api/v1/me/dashboard` |
| `GET` | `/api/v1/modules/{{moduleId}}/lessons` |
| `GET` | `/api/v1/lessons/{{lessonId}}` |
| `PUT` | `/api/v1/lessons/{{lessonId}}/progress` |
| `GET` | `/api/v1/cases/{{caseId}}` |
| `POST` | `/api/v1/cases/{{caseId}}/decisions` |
