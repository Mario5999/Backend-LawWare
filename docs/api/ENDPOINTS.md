# Endpoints del backend

Las rutas de negocio están conectadas a servicios y repositorios PostgreSQL. Requieren configuración de Auth0 y `DATABASE_URL`; sin base de datos configurada responden `503 DATABASE_UNAVAILABLE`. Las rutas protegidas requieren un access token verificado por el servidor. No se ejecutó SQL ni se probaron conexiones a PostgreSQL.

## Sesión y cuenta

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/v1/auth/me` | Confirma sesión autenticada. |
| `POST` | `/api/v1/auth/register` | Registra la cuenta y aceptaciones independientes de privacidad y términos. |
| `GET` | `/api/v1/legal/current` | Devuelve las versiones vigentes de los documentos legales. |
| `GET`, `PATCH` | `/api/v1/me/profile` | Consulta y actualiza datos del perfil; la foto se guarda como URL HTTPS. |

## Aprendizaje y progreso

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/v1/modules` | Lista mundos publicados y progreso relacionado. |
| `GET` | `/api/v1/modules/:moduleId` | Consulta un mundo, sus secciones, casos y avance. |
| `GET` | `/api/v1/modules/:moduleId/lessons` | Lista secciones de un mundo. |
| `GET` | `/api/v1/lessons/:lessonId` | Consulta una sección y el avance del usuario. |
| `PUT` | `/api/v1/lessons/:lessonId/progress` | Registra o actualiza el avance de una sección. |
| `GET` | `/api/v1/cases/:caseId` | Consulta el caso, sus opciones, resultados y sesión. |
| `POST` | `/api/v1/cases/:caseId/decisions` | Registra una decisión del usuario. |
| `GET` | `/api/v1/me/learning-path` | Consulta la ruta y el progreso del usuario. |
| `GET` | `/api/v1/me/dashboard` | Devuelve métricas compartidas del progreso. |
| `GET` | `/api/v1/me/achievements` | Consulta progreso e insignias. |

Los valores de XP se ajustan mediante `XP_PER_LESSON_COMPLETION`, `XP_PER_CASE_COMPLETION` y `XP_PER_MODULE_COMPLETION`. Por defecto son `0` hasta configurarlos en el entorno del backend.

## Autoría docente

Las operaciones de autoría verifican en el backend que la cuenta sea docente y propietaria del mundo.

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/v1/teacher/modules` | Lista los mundos del autor. |
| `GET` | `/api/v1/teacher/modules/:moduleId` | Recupera el contenido completo de un borrador propio. |
| `POST` | `/api/v1/teacher/modules` | Crea un borrador con secciones y casos. |
| `PATCH` | `/api/v1/teacher/modules/:moduleId` | Actualiza los datos y el contenido de un borrador propio. |
| `POST` | `/api/v1/teacher/modules/:moduleId/publish` | Publica el borrador cuando su contenido está completo. |

Las solicitudes operativas de derechos ARCO siguen pendientes; actualmente el perfil informa que el contacto por correo no registra una solicitud en el sistema.
