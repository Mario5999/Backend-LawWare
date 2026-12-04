# LawWare · Compatibilidad entre PostgreSQL y el backend

**Fecha de revisión** 4 de diciembre de 2026.

**Esquema revisado** [LawWare_v2_00_esquema.sql](../../LawWare-database/sql/baseline/LawWare_v2_00_esquema.sql).

## Diagnóstico previo a la prueba

El SQL define 31 tablas en el esquema `lawware` y está preparado para una instalación limpia en PostgreSQL 16 o posterior. El backend actual admite `DATABASE_URL` y crea un pool de PostgreSQL, pero no lo entrega a los servicios de negocio. `GET /health` comprueba que Express responde. Las rutas protegidas de negocio devuelven `501 FEATURE_NOT_IMPLEMENTED` y el recorrido de demostración usa datos en memoria.

| Área | Qué ya existe en el SQL | Qué falta o está disparejo |
|---|---|---|
| Inicio de sesión y roles | `usuario.auth0_id`, `rol`, `usuario_rol`, `permiso` y `rol_permiso` | Auth0 verifica el token; el backend aún no busca la cuenta por su identificador verificado ni consulta sus roles y permisos. |
| Perfil y registro | `usuario` tiene nombre, correo y estado | El esquema base carece de campos para institución educativa y matrícula. Falta acordar su almacenamiento y separar el tipo declarado al registrarse de los permisos concedidos. |
| Creación de mundos por Maestro TI | `modulo` tiene título, descripción, nivel, orden y estado. `leccion` y `leccion_version` registran autor | `modulo` carece de autor y audiencia. El formulario tampoco aporta todos los datos exigidos por la tabla, como nivel y orden. El servicio docente aún no escribe en PostgreSQL. |
| Catálogo para público general | `modulo.estado` distingue borradores de contenido publicado | El estado de publicación no distingue la audiencia. Hace falta definir qué puede ver un visitante sin sesión y cómo se excluyen borradores y mundos destinados solo a estudiantes. |
| Lecciones y avance | `leccion_version` almacena versiones y `avance_leccion` referencia una versión concreta | La ruta HTTP identifica la lección. El backend debe resolver su versión publicada y asociar el avance a la cuenta autenticada. |
| Dilemas y resultados | Hay versiones, nodos, opciones, sesiones y decisiones vinculadas | La demo usa opciones por letra y consecuencias en memoria. El modelo persistente usa UUID y nodos enlazados. Falta mapear las opciones a la versión publicada y resolver la consecuencia desde el nodo destino. |
| Ruta y logros | El orden de módulos y lecciones permite construir un recorrido | La ruta todavía no se deriva del contenido publicado y del avance. El esquema base carece de tablas de logros y reglas de obtención. |
| Privacidad, integridad y acceso a datos | El archivo revisado crea tablas, restricciones e índices. Los scripts complementarios contienen reglas de integridad y políticas de acceso | La prueba del archivo base por sí solo no acredita la seguridad del despliegue completo. Los servicios necesitan permisos mínimos y pruebas de aislamiento entre cuentas. |

## Cambios propuestos

1. Inyectar el pool en los servicios que consulten PostgreSQL y agregar una comprobación explícita de disponibilidad de datos. Mantener `/health` como comprobación del proceso.
2. Resolver `usuario.auth0_id` a partir del sujeto verificado por Auth0 y consultar asignaciones activas. Separar el acceso técnico de identidad y el de aplicación.
3. Acordar el modelo para autor y audiencia de un mundo, además de nivel y orden. Registrar cualquier extensión del esquema mediante una migración candidata separada. Implementar creación, publicación y catálogo con autorización en el servidor y transacciones.
4. Leer lecciones y dilemas publicados desde sus tablas versionadas y registrar el avance cuando se confirme la cuenta. Verificar con dos cuentas ficticias que el mundo publicado se vea en el catálogo previsto y que cada cuenta conserve su propio progreso.

Los cambios anteriores son propuestas. Esta revisión no modifica el SQL canónico ni el backend.

## Plan de verificación

Instalar exclusivamente el archivo indicado en una base local desechable. Usar el controlador `pg`, el pool y la función de transacción del backend para comprobar una lectura de catálogo con permisos limitados. Validar por separado qué responde la API y si ese resultado depende de PostgreSQL.

## Resultados de la verificación

| Comprobación | Resultado observado |
|---|---|
| Instalación limpia | PostgreSQL 18 ejecutó el archivo base y creó 31 tablas en `lawware`. |
| Conexión y consulta desde el código del backend | El pool del proyecto abrió la base de prueba con un rol técnico temporal. Una consulta parametrizada dentro de `withTransaction` leyó el módulo publicado que se había insertado como dato ficticio. |
| Permisos y recuperación de la conexión | El rol temporal tenía permiso de lectura de `modulo`. Leer `usuario` devolvió `42501` por falta de permisos. Después del rollback, una conexión del mismo pool volvió a leer `modulo`. |
| Dependencia de la API | En una instancia de prueba configurada con una base inexistente, `GET /health` y `GET /api/v1/demo/aprendizaje/ruta` devolvieron `200`. La ruta de demostración omitió el módulo cargado en PostgreSQL. |

**Conclusión.** La infraestructura del backend puede conectarse a PostgreSQL y leer el esquema base. La integración de negocio sigue pendiente. Las rutas de la aplicación todavía no consultan las tablas para iniciar sesión por rol, publicar mundos ni mostrar el catálogo real.

Se eliminó la base de prueba. La verificación no aplicó los scripts complementarios de integridad y RLS ni comprobó el aislamiento entre usuarios de la aplicación.
