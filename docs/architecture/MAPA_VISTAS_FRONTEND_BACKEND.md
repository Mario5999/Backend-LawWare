# Mapa de vistas y propuesta de backend

**Estado:** propuesta para el rediseño; no describe APIs ni tablas ya implementadas.  
**Fecha de revisión:** 2026-12-04.

## Alcance y evidencia

Se revisaron los 18 archivos de `src/app/Vistas` y el enrutador `src/app/(Rutas)/[[...ruta]]/page.tsx` del frontend. Este enrutador asigna 16 rutas explícitas. `Creador-modulo-maestro.tsx` se presenta dentro de `Inicio-Maestro.tsx`, y `not-found.tsx` no está en el mapa de rutas.

Las vistas revisadas son una demostración: no se encontraron llamadas del frontend a servicios HTTP del backend. Los datos de perfil, progreso, logros, módulos y casos son de ejemplo o locales/en memoria. El backend tiene `GET /health`, `GET /api/v1/auth/me` (valida Auth0 y solo confirma la sesión) y las rutas de negocio registradas como estructura. Estas últimas requieren un token válido y responden `501 FEATURE_NOT_IMPLEMENTED`; no consultan PostgreSQL ni simulan datos.

## Inventario: vista, ruta, módulo y API propuesta

| Vista frontend | Ruta/uso actual | Módulo backend asociado | API/estado |
|---|---|---|---|
| `Inicio.tsx` | `/` | `inicio` | Ninguna: contenido de presentación estático. |
| `Inicio-usuario.tsx` | `/inicio-usuario` | `inicio` | Ninguna mientras siga siendo una portada de demostración. |
| `Inicio-Sesion.tsx` | `/acceso` | `auth` | Auth0 se verifica en servidor; `GET /api/v1/auth/me` devuelve solo `{ authenticated: true }`. No hay login propio ni conexión con esta vista. |
| `Registro.tsx` | `/registro` | `auth`, `perfil`, `privacidad` | La vista es demo; no hay endpoint de registro. Perfil futuro: `GET/PATCH /api/v1/me/profile` (actualmente 501). Una selección visual de tipo no concede permisos. |
| `Perfil.tsx` | `/perfil` | `perfil` | `GET /api/v1/me/profile`. |
| `Editar-Perfil.tsx` | `/editar-perfil` | `perfil` | `PATCH /api/v1/me/profile`; la carga de imagen requiere decidir almacenamiento y límites antes de definir endpoint. |
| `Modulos.tsx` | `/modulos` | `modulos` | `GET /api/v1/modules`; `GET /api/v1/modules/:moduleId` para el detalle. |
| `Leccion.tsx` | `/leccion` | `lecciones` | `GET /api/v1/modules/:moduleId/lessons`; `GET /api/v1/lessons/:lessonId`; `PUT /api/v1/lessons/:lessonId/progress`. |
| `Ruta-Aprendizaje.tsx` | `/aprendizaje` | `rutas-aprendizaje` | `GET /api/v1/me/learning-path`. |
| `Caso-Interactivo.tsx` | `/caso` | `casos` | `GET /api/v1/cases/:caseId`; `POST /api/v1/cases/:caseId/decisions`. El servidor debe validar la opción y calcular la consecuencia, nunca confiar en un resultado calculado por el navegador. |
| `Resultado.tsx` | `/resultado` | `casos` | Puede presentar la respuesta de una decisión ya evaluada por el backend. El parámetro local `opcion` no es evidencia de una decisión persistida ni debe ser autoridad para conceder progreso. |
| `Logros.tsx` | `/logros` | `logros` | `GET /api/v1/me/achievements`. |
| `Panel.tsx` | `/panel` | `panel` | `GET /api/v1/me/dashboard`; resumir datos autorizados y existentes, no inventar actividad. |
| `Aviso-Privacidad.tsx` | `/privacidad` | `privacidad` | Ninguna para mostrar el aviso. Mostrar el aviso, recoger una decisión por finalidad, confirmar una escritura transaccional y revocar una decisión son operaciones distintas. No se debe registrar consentimiento por mostrar esta página. |
| `Terminos-Condiciones.tsx` | `/terminos-y-condiciones` | `privacidad` (contenido legal) | Ninguna para contenido estático. Si se requiere aceptación registrable, primero acordar versión, efecto legal y flujo de confirmación. |
| `Inicio-Maestro.tsx` | `/inicio-maestro` | `administracion` | El panel podría necesitar endpoints de módulos propios, solo si el backend confirma la autorización. No tratar la ruta o un rol indicado por el cliente como autorización. |
| `Creador-modulo-maestro.tsx` | Componente embebido en `Inicio-Maestro.tsx`; no tiene ruta independiente en el enrutador | `administracion`, `modulos`, `lecciones`, `casos` | `GET/POST /api/v1/teacher/modules`; `PATCH /api/v1/teacher/modules/:moduleId`; `POST /api/v1/teacher/modules/:moduleId/publish`. Validar permisos y contenido en el backend. |
| `not-found.tsx` | No aparece en el mapa explícito; el enrutador llama `notFound()` para rutas desconocidas | Sin módulo de negocio | Ninguna. Es un resultado de navegación del frontend. |

El caso pequeño mostrado en `Inicio.tsx`, si se conserva como interacción real, debe usar el mismo contrato de `casos`; actualmente es contenido local/de demostración.

## Módulos retirados y motivo

Se retiraron handlers, rutas, servicios y repositorios ligados a tablas y contratos del esquema anterior. Los módulos de destino indicados arriba son estructura/documentación, no APIs listas para uso.

| Módulo o lógica anterior | Motivo |
|---|---|
| Módulos `academic`, `users` y sus repositorios/servicios | Consultaban el esquema anterior y no coincidían con las vistas de perfil ficticio o datos locales. |
| Módulos `authorization`, `audit` y `evaluations` | Sus consultas y reglas dependían del modelo de permisos, auditoría y evaluaciones anterior; no hay contratos de reemplazo aprobados. |
| Módulo `dilemmas` y persistencia de casos anterior | Estaban acoplados a tablas y respuestas del modelo anterior; el nuevo módulo `casos` es solo un destino documentado. |
| Resolución de identidad y repositorio antiguo de `auth` | Dependían de la tabla de usuarios anterior. Se conserva `auth` como carpeta objetivo, no sus endpoints ni repositorios previos. |
| Handlers anteriores de `administration` | Dependían de usuarios, módulos y dilemas del esquema viejo; la autoría nueva está propuesta, no implementada. |
| Validación y repositorios anteriores de `privacy` | Las vistas actuales presentan contenido/formularios de demo, sin confirmación transaccional del backend. |
| Contexto compartido específico para pools/servicios del esquema previo | La infraestructura se redujo a conexión/transacción PostgreSQL genérica, no a conexiones por dominio heredadas. |
| Fixtures, runners e integraciones de laboratorio dependientes del esquema | No son reutilizables con una base rediseñada; no deben crear objetos ni roles antiguos. |

La configuración de Express, TypeScript, PostgreSQL, middleware genérico, shutdown y verificación de salud se conserva. Auth0 se conserva como infraestructura opcional del servidor, no como prueba de que el flujo de sesión del frontend ya esté conectado.

## Scripts retirados y conservados

Se eliminaron scripts que inicializaban, sembraban, vinculaban o ejercitaban bases/roles del modelo anterior:

- `academic-disposable-session.mjs`
- `activate-integrated-user.mjs` y `lib/activate-integrated-user.mjs`
- `cargar-dilemas-lab.mjs`, `catalogo-provisional.mjs` y `fixtures/dilemas-provisionales.mjs`
- `enable-operator-dilemmas-lab.mjs`, `link-admin-lab.mjs` y `link-existing-operator-extended.mjs`
- `init-integrated-registration.mjs`, `init-local-lab.mjs` y `provision-local-user.mjs`
- `load-approved-academic-catalog.mjs`, `transferir-catalogo-integrado.mjs` y `publish-approved-notice-local.mjs`
- `seed-usuario-pendiente-lab.mjs`
- `test-local-db.mjs` y `test-local-provision.mjs`
- `start-local-lab.ps1`, que mezclaba perfiles de bases anteriores y opciones de pruebas ligadas a ellas.

Se conservan `scripts/smoke-server.mjs` para diagnóstico HTTP genérico y `scripts/start-server.ps1` para arrancar el servidor local sin inicializar PostgreSQL ni crear datos. En `package.json`, `dev:integrado` se reemplazó por `dev:local`, que usa el lanzador genérico; se retiraron comandos npm de pruebas/provisión específicos del esquema anterior y se mantiene `test:smoke`. No quedan referencias activas a los scripts eliminados.

## Módulos destino y alcance actual

Se establecen como destinos de organización los siguientes módulos. Los documentos `README.md` de cada carpeta describen el propósito futuro; no se crearon controladores, modelos persistentes o endpoints de negocio.

| Módulo destino | Vistas relacionadas | Alcance futuro |
|---|---|---|
| `inicio` | Inicio, Inicio-usuario | Entrega de contenido de entrada; presumiblemente estático. |
| `auth` | Inicio-Sesion, Registro | Integración con Auth0 y consulta de identidad de servidor, si se requiere. |
| `perfil` | Perfil, Editar-Perfil | Datos editables del usuario autenticado. |
| `modulos` | Modulos; creación docente | Catálogo y detalle de contenido. |
| `lecciones` | Leccion | Contenido y progreso de lección. |
| `rutas-aprendizaje` | Ruta-Aprendizaje | Secuencia y estado de módulos para el usuario. |
| `casos` | Caso-Interactivo, Resultado y caso de Inicio | Escenario, decisión validada y consecuencia calculada por el backend. |
| `logros` | Logros | Consulta de logros y su obtención verificada. |
| `panel` | Panel | Resumen derivado de datos reales autorizados. |
| `privacidad` | Aviso-Privacidad, Terminos-Condiciones | Solo contenido legal estático por ahora; persistencia requiere requisitos aparte. |
| `administracion` | Inicio-Maestro, Creador-modulo-maestro | Autoría docente con autorización comprobada por el backend. |

## Contratos de API y estado actual

`GET /api/v1/auth/me` está implementado como comprobación mínima de sesión, sin resolver una cuenta interna. Las demás rutas de negocio listadas abajo están montadas y protegidas por verificación de access token, pero sus servicios responden `501 FEATURE_NOT_IMPLEMENTED` hasta diseñar el esquema y los contratos definitivos. No realizan consultas, escrituras, asignaciones de roles ni retornan fixtures. Los endpoints estáticos no son requisito.

| Flujo | Método y ruta propuesta | Propósito/validaciones |
|---|---|---|
| Identidad | `GET /api/v1/auth/me` | Confirmar token verificado con `{ "authenticated": true }`; no devuelve subject, perfil ni access token. No persistir tokens en `localStorage`. |
| Perfil | `GET /api/v1/me/profile` | Obtener solo el perfil asociado a la identidad autenticada. |
| Perfil | `PATCH /api/v1/me/profile` | Validar campos editables y evitar que el cliente asigne su rol o privilegios. |
| Catálogo | `GET /api/v1/modules` | Listar módulos publicados y visibles al usuario. |
| Catálogo | `GET /api/v1/modules/:moduleId` | Devolver detalle autorizado de un módulo. |
| Lecciones | `GET /api/v1/modules/:moduleId/lessons` | Enumerar lecciones accesibles del módulo. |
| Lecciones | `GET /api/v1/lessons/:lessonId` | Devolver contenido permitido de la lección. |
| Progreso | `PUT /api/v1/lessons/:lessonId/progress` | Registrar/actualizar progreso idempotentemente para el usuario autenticado, una vez acordado qué significa completar. |
| Ruta | `GET /api/v1/me/learning-path` | Devolver secuencia y estado calculado a partir de contenido publicado y progreso guardado. |
| Caso | `GET /api/v1/cases/:caseId` | Devolver escenario/opciones sin revelar la consecuencia antes de la decisión, si el diseño del caso lo requiere. |
| Caso | `POST /api/v1/cases/:caseId/decisions` | Validar una opción permitida y calcular el resultado en servidor. Persistir intento solo si esa necesidad se aprueba. |
| Logros | `GET /api/v1/me/achievements` | Listar logros obtenidos y, si la vista lo requiere, los próximos objetivos. |
| Panel | `GET /api/v1/me/dashboard` | Agregar métricas desde progreso/actividad autorizados; no devolver fixtures como si fueran actividad real. |
| Autoría | `GET /api/v1/teacher/modules` | Listar módulos que el usuario puede administrar, según permisos del servidor. |
| Autoría | `POST /api/v1/teacher/modules` | Crear borrador y validar campos/autorización. |
| Autoría | `PATCH /api/v1/teacher/modules/:moduleId` | Editar módulo no publicado o según política aprobada. |
| Publicación | `POST /api/v1/teacher/modules/:moduleId/publish` | Validar contenido y permisos antes de publicar. |

Una respuesta HTTP 401/403 no significa que el usuario necesite registrarse. La autorización debe ser aplicada por el backend y no basarse en nombres de rol, capacidades o IDs enviados por la interfaz.

## Entidades y tablas candidatas

Este es un borrador de modelo lógico para validar con los requisitos; **no es un esquema aprobado ni se ejecuta mediante migraciones**.

| Entidad/tabla candidata | Datos/relaciones principales | Vista/uso |
|---|---|---|
| `app_user` | Identificador interno, sujeto Auth0 único, estado y marcas de auditoría. | Identidad, perfil, progreso. |
| `user_profile` | FK a usuario; nombre visible y datos de perfil aprobados. No incluir contraseñas de Auth0. | Perfil y edición. |
| `role`, `permission`, `user_role`, `role_permission` | Asignaciones y permisos controlados por servidor; solo si el modelo de roles es necesario y se especifica. | Flujo docente/administración. Nunca confiar en un rol propuesto por el navegador. |
| `learning_module` | Título, descripción, estado de publicación, audiencia, orden y autor. | Catálogo y autoría. |
| `lesson` | FK al módulo, título, orden y contenido educativo. | Lecciones/ruta. |
| `case_scenario` | FK a lección o módulo; enunciado, pregunta y metadatos del caso. | Casos interactivos. |
| `case_option` | FK al caso, clave, texto y consecuencia asociada gestionada por servidor. | Selección y resultado. |
| `learning_path`, `learning_path_item` | Ruta, orden y relación a módulos/lecciones. La ruta podría derivarse del catálogo en lugar de persistirse. | Ruta de aprendizaje. |
| `lesson_progress` | FK a usuario/lección, estado, marcas de tiempo y datos mínimos para calcular avance. | Lección, ruta y panel. |
| `case_attempt` (condicional) | FK a usuario/caso, opción validada y fecha; retención definida explícitamente. | Resultado/progreso, solo si hay requisito de persistencia. |
| `achievement`, `user_achievement` | Definición, criterio y vínculo de logro concedido al usuario. | Logros/panel. |
| `daily_learning_activity` (condicional) | Actividad agregada por usuario/fecha y origen verificable. | Gráficos o rachas del panel, solo si se acuerda medición real. |
| `user_daily_goal` (condicional) | Meta diaria configurada y unidad. | Objetivo diario, si deja de ser un valor visual fijo. |

No se propone una tabla de consentimiento o aceptación legal solo por la existencia de las páginas de aviso/términos. Si se aprueba registrar aceptación de una versión legal, definir aparte `legal_document_version` y `user_document_acknowledgement`. Las elecciones opcionales de privacidad requieren decisiones explícitas por finalidad y confirmación de persistencia del backend; su presentación, aceptación, vinculación y revocación no deben confundirse.

El panel no requiere necesariamente una tabla propia: puede ser una lectura agregada. Objetivos diarios, intentos, auditoría, imágenes y reglas de logros siguen pendientes de definición para evitar persistencia innecesaria.

## Escenarios y requisitos verificables

### Escenarios de usuario

- **P1 — Consultar aprendizaje:** dado un usuario autenticado y módulos publicados, cuando abre el catálogo o su ruta, ve únicamente contenido permitido y el progreso asociado a su propia identidad.
- **P1 — Resolver un caso:** dado un caso y una opción disponible, cuando el usuario decide, el servidor valida la opción y produce la consecuencia; una opción manipulada no altera el cálculo.
- **P1 — Consultar perfil:** dado un usuario autenticado, cuando consulta o edita su perfil, solo lee/actualiza sus propios campos permitidos.
- **P2 — Crear contenido docente:** dado un usuario con permisos asignados por el backend, cuando crea o publica un módulo, el servidor valida el permiso y la estructura del contenido.
- **P2 — Consultar panel/logros:** dado progreso persistido, cuando abre el panel o logros, las cifras se derivan de ese progreso y no se presentan datos de muestra como reales.
- **P3 — Leer contenido legal:** cualquier visitante puede abrir aviso y términos; la lectura no implica que se haya almacenado una aceptación o preferencia.

### Requisitos funcionales

- **REQ-001:** El backend debe exponer únicamente rutas activas que tengan un contrato aprobado; durante esta fase, las rutas de negocio deben seguir sin implementarse.
- **REQ-002:** La identidad autenticada debe obtenerse y validarse en el servidor; nunca se debe confiar en tokens almacenados en `localStorage`.
- **REQ-003:** El backend debe autorizar cada lectura y operación sobre datos usando la identidad y permisos validados del lado servidor.
- **REQ-004:** El perfil de usuario debe obtenerse y actualizarse asociado a la identidad autenticada, sin permitir autoasignación de privilegios.
- **REQ-005:** El catálogo debe devolver solo módulos publicados/visibles de acuerdo con reglas aún por aprobar.
- **REQ-006:** El contenido de una lección y su avance deben poder leerse y registrarse cuando el modelo de progreso se haya definido.
- **REQ-007:** La ruta de aprendizaje debe representar la secuencia aprobada y el avance persistido, no datos ficticios.
- **REQ-008:** El resultado de un caso debe validarse/calcularse en el backend y no aceptarse como resultado confiable suministrado por el cliente.
- **REQ-009:** Los logros y datos del panel deben derivarse de actividad/progreso verificables.
- **REQ-010:** La creación/edición/publicación docente debe requerir autorización efectiva comprobada por el backend.
- **REQ-011:** Mostrar el aviso o los términos no debe afirmar ni registrar aceptación sin una acción explícita y confirmación transaccional; la revocación, si se implementa, debe tener un flujo separado.
- **REQ-012:** Ninguna prueba o script conservado debe crear objetos, roles o datos del esquema anterior.

### Criterios de éxito

1. Las 18 vistas/componentes inspeccionados aparecen en el inventario, con ruta y asociación explícitas o indicación de que no tienen ruta/API.
2. Ningún handler, servicio, repositorio o script del esquema anterior permanece activo como contrato de negocio.
3. `GET /health` y `GET /api/v1/auth/me` tienen respuesta funcional; las rutas de negocio se reconocen y protegen, pero contestan `501` sin consultar o modificar datos.
4. Los módulos listados están marcados claramente como estructura futura; ninguna tabla candidata se presenta como migración aplicada.
5. Se puede ejecutar la suite conservada y el typecheck, lint y build sin depender de un tenant Auth0 ni de PostgreSQL real.
6. La documentación no describe cuentas, progreso, consentimiento o publicación como reales sin confirmación del backend.

## Supuestos y decisiones pendientes

- Se mantiene Auth0 como opción de infraestructura existente, pero la conexión de las vistas al flujo real no está demostrada. La autenticación de usuario no se reemplaza por cuentas/passwords propios.
- La selección visible de perfil/tipo no concede roles docentes ni autorización.
- No se crea ni modifica el esquema PostgreSQL en esta etapa.
- Deben aprobarse contenido, reglas de publicación, permisos docentes, cálculo de progreso/logros, persistencia de intentos, retención y finalidad de datos antes de crear tablas/endpoints.
- Las pantallas sintéticas deben identificarse como demostración hasta que las respalde una respuesta confirmada del backend.

## Lista de verificación

- [x] Inventario de vistas y rutas revisado.
- [x] Separadas capacidades presentes de contratos futuros.
- [x] Propuestas de endpoints asociadas a vistas.
- [x] Entidades/tablas marcadas como candidatas, no implementadas.
- [x] Identidad, autorización y privacidad documentadas sin atribuir poderes al cliente.
- [ ] Aprobar contratos y modelo de datos antes de implementar endpoints/migraciones.
