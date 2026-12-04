# Arquitectura actual del backend

## Alcance actual

El frontend define los flujos objetivo, pero sus vistas no consumen el backend: acceso, registro, perfil, panel, lecciones y autoría indican que son demostrativos o mantienen datos en memoria. `GET /health` comprueba el proceso y `GET /api/v1/auth/me` confirma únicamente la sesión Auth0. Las rutas de negocio están montadas por módulo, pero responden `501 FEATURE_NOT_IMPLEMENTED` y no consultan ni modifican datos.

## Estructura

- `src/config`: configuración validada para entorno, CORS, PostgreSQL y Auth0.
- `src/controllers`: adaptadores HTTP delgados por flujo frontend.
- `src/routes`: rutas API versionadas agrupadas por funcionalidad.
- `src/services`: lógica de aplicación; los servicios que requieren datos fallan explícitamente con 501 hasta definir su contrato y persistencia.
- `src/types`: tipos compartidos de respuesta API y sesión Auth0. No hay modelos ORM ni entidades persistentes todavía.
- `src/middleware`: contexto de petición, verificación de access tokens Auth0 y errores HTTP.
- `src/infrastructure/database`: pool PostgreSQL genérico y transacción reusable.
- `src/infrastructure/shutdown.ts`: cierre de servidor y pool.
- `src/modules`: documentación del límite y la vista asociada a cada módulo.
- `src/shared/errors`: errores HTTP compartidos.

## Límites de seguridad

- Auth0 usa el SDK oficial en el servidor. No hay un endpoint de contraseña ni se devuelven tokens al navegador.
- Un token verificado no asigna automáticamente una identidad interna, rol o autorización. La relación con la cuenta y las capacidades se definirá con el nuevo modelo.
- Las rutas de administración también devuelven 501; todavía no aplican autorización de negocio. Antes de habilitarlas se deberá comprobar cada permiso en el backend; un selector o nombre de rol enviado por el cliente no autoriza acciones.
- Las vistas de privacidad son contenido estático. No se registra presentación, decisión por finalidad ni consentimiento; una futura decisión debe ser explícita y confirmada transaccionalmente por el backend.
- `GET /health` no prueba conectividad con PostgreSQL, Auth0 o rutas funcionales.

## Persistencia

`DATABASE_URL` habilita un pool único. Ningún controller/service ejecuta consultas de negocio y no se presupone nombre de esquema, tabla o rol PostgreSQL. Las entidades candidatas están documentadas en [el mapa de vistas](MAPA_VISTAS_FRONTEND_BACKEND.md); no se modificaron repositorios SQL ni se crearon migraciones.
