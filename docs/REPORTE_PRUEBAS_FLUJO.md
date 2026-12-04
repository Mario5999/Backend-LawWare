# LawWare · Reporte de pruebas del flujo

**Fecha de verificación** 4 de diciembre de 2026.

**Resultado** El recorrido educativo de demostración funciona de extremo a extremo. El flujo de inicio de sesión por rol, publicación de mundos y acceso al contenido publicado sigue incompleto.

## Entorno de prueba

- Vista previa del frontend en `http://127.0.0.1:3002` y backend local en `http://127.0.0.1:3000`.
- Formularios probados en navegador con datos ficticios. La API protegida se verificó también con tokens firmados por un emisor de prueba que simula Auth0.
- Las pruebas se hicieron en una vista previa aislada mientras el frontend principal tenía un `git rebase` pendiente.

## Resultados observados

| Flujo | Resultado | Evidencia |
|---|---|---|
| Registro e inicio de sesión de Estudiante | Demo visual | Se muestran institución y matrícula. El registro y el acceso abren `/panel` sin enviar una solicitud de sesión. |
| Registro e inicio de sesión de Maestro | Demo visual | Se muestra institución. El registro y el acceso abren el mismo panel. |
| Registro e inicio de sesión de Maestro TI | Demo visual | Se muestra institución. El acceso abre `/panel` y la vista docente se probó entrando directamente a `/inicio-maestro`. |
| Registro e inicio de sesión de Público general | Demo visual | El formulario omite los campos educativos y abre el mismo panel. |
| Sesión del backend | Parcial | `GET /api/v1/auth/me` respondió `401` sin token y `200 {"authenticated":true}` con cada token de prueba. La respuesta no identifica un rol interno. |
| Crear un mundo para Público general | Solo en la pantalla docente | El formulario aceptó las cuatro secciones. El mundo apareció en la página, no se envió un `POST` y se perdió al recargar. Con un token de prueba, la creación y publicación del backend respondieron `501 FEATURE_NOT_IMPLEMENTED`. |
| Abrir el mundo creado como visitante | Pendiente | En un contexto nuevo del navegador, el mundo no apareció en `/modulos` ni en `/aprendizaje`. El catálogo protegido respondió `401` sin token y `501` con un token de prueba válido. |
| Ruta, lección, caso y resultado de ejemplo | Verificado | El frontend cargó el contenido desde el backend. La opción `b` produjo «El riesgo sigue presente» y una opción inválida devolvió `400 INVALID_DECISION`. |

La suite automatizada del backend terminó con **30 pruebas aprobadas**. Las pruebas de acceso usaron un emisor simulado, así que la sesión con un tenant real de Auth0 y la persistencia en PostgreSQL quedan pendientes de comprobar.

## Criterios para completar el flujo

1. El backend verifica la sesión y resuelve el rol de cada cuenta. El frontend abre la vista que corresponde a ese rol.
2. Maestro TI puede crear y publicar un mundo con permisos verificados en el servidor. El mundo sigue disponible al recargar.
3. El público general puede encontrar y abrir ese mismo mundo publicado desde un navegador independiente.

Para repetir las solicitudes, consulta [Rutas de Postman](api/RUTAS_POSTMAN.md).
