# Diseño lógico de PostgreSQL para LawWare

**Revisión** 4 de diciembre de 2026. **Estado** El diseño lógico se incorporó en la migración hacia delante v2.2 y pasó validación local en PostgreSQL 18.1. No equivale a aprobación para producción ni a integración del backend.

El modelo cubre los datos persistentes de las 16 rutas activas del frontend original, incluido el creador docente embebido. Distingue datos guardados, cálculos y contenido editorial. El SQL físico vigente es la secuencia baseline + v2.1 + v2.2; el baseline histórico se conserva sin alterar. La interfaz continúa en modo demo y el backend no conecta aún estas estructuras.

[Reporte de validación](VALIDACION_MODELO_DATOS_FRONTEND.md), [enrutador del frontend original](<../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/(Rutas)/[[...ruta]]/page.tsx>), [vistas del frontend original](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas), [migración v2.2](../../LawWare-database/sql/migrations/v2.2/01_migracion_modelo_logico_v2_2.sql), [DBML v2.2](../../LawWare-database/diagrams/modelo_dbdiagram_v2_2.dbml).

## Identidad, perfil y autorización

| Entidad | Campos obligatorios | Campos opcionales o condicionales |
|---|---|---|
| `usuario` | `id_usuario` UUID, `nombres`, `apellidos`, `correo`, `tipo_usuario`, `estado`, `fecha_registro` | `auth0_id` único al vincular, `ultimo_acceso_exitoso_en` desde el primer inicio válido y `fecha_activacion` cuando se active. El último acceso es nulo hasta una autenticación confirmada. |
| `perfil_usuario` | `id_usuario` como clave y referencia a la cuenta | `institucion_educativa` para tipos educativos, `matricula` solo para Estudiante y `foto_perfil_ref` nullable. El perfil puede estar incompleto mientras la cuenta esté pendiente; no se activa con los datos educativos requeridos ausentes. |
| `institucion` | Catálogo opcional si se decide normalizar las instituciones, con identificador, nombre visible y estado | La interfaz actual acepta texto libre; por ello el diseño base propone guardar el nombre en `perfil_usuario` y no inventar un catálogo. |
| `foto_perfil` | No requiere tabla independiente para una única imagen actual; `foto_perfil_ref` identifica el objeto almacenado | Referencia opcional, nunca bytes en la tabla de perfil. Tipo, tamaño, propietario y fecha de actualización pueden conservarse como metadatos si el almacenamiento los necesita. |
| `rol`, `permiso`, `usuario_rol`, `rol_permiso` | Identificadores, códigos, estado y referencias. La asignación de rol incluye fecha y actor cuando corresponda | Fecha de fin para asignaciones retiradas. Las relaciones usuario–rol y rol–permiso son de muchos a muchos. |

| Tipo de usuario | Institución | Matrícula |
|---|---|---|
| Estudiante | Obligatoria | Obligatoria, solo para este tipo |
| Maestro | Obligatoria | Ausente |
| Maestro TI | Obligatoria | Ausente |
| Público general | Ausente | Ausente |

Público general es una cuenta registrada con correo personal y sin afiliación institucional; no representa visitantes anónimos. La migración v2.2 aplica las reglas de institución/matrícula y mantiene matrícula como texto; no comprueba que el dominio del correo sea personal ni propone unicidad global de matrícula. Si una persona cambia de tipo, el backend debe aplicar una transición definida y no conservar matrícula en tipos no estudiante. `fecha_registro`, `fecha_activacion` y `ultimo_acceso_exitoso_en` son instantes UTC. El esquema permite guardar el último acceso, pero el backend debe actualizarlo solo tras autenticar correctamente y conservar el instante más reciente ante inicios simultáneos. El tipo controla los datos de perfil aplicables, pero no concede permisos: la autorización depende de roles/permisos verificados por el backend. La contraseña y su confirmación permanecen en el flujo del proveedor de identidad.

**Regla temporal global:** el SQL v2.2 persiste los instantes (registro, acceso, publicación, aceptación, actividad y progreso) como `timestamptz`, normalizados a UTC por los triggers/servidor. No guardar timestamps locales ni ambiguos. La interfaz puede convertir UTC a la zona de presentación sin alterar la evidencia guardada.

**Validación de interfaz:** Registro presenta dos casillas obligatorias e independientes con «Acepto» para Aviso y Términos. Esto valida el texto expreso, no una escritura: el formulario sigue identificado como demo y no persiste el usuario ni las aceptaciones. Registro aún rotula institución y matrícula como opcionales aunque las reglas cerradas las hacen obligatorias para tipos educativos. La foto se puede omitir; si se carga, el modelo guarda una referencia administrada y no una ruta local del navegador.

## Aviso, términos y derechos ARCO

| Entidad | Campos obligatorios | Relaciones y validación |
|---|---|---|
| `aviso_privacidad` | Identificador, tipo, versión, título, contenido o referencia inmutable, hash y estado | Conservar el catálogo existente. Una versión publicada tiene fecha de publicación y vigencia. Código de versión único por tipo de aviso. |
| `terminos_condiciones_version` | Identificador, versión, título, contenido o referencia inmutable, hash y estado | Código de versión único. Una versión publicada tiene fecha de publicación y fecha de vigencia. |
| `aceptacion_aviso_privacidad` | Identificador de evento, `id_usuario` no nulo, documento `AVISO_PRIVACIDAD`, FK a `id_aviso` de versión exacta, `aceptado_en` UTC generado por servidor y mecanismo expreso | Registro independiente e inmutable. La FK identifica tanto el documento aceptado como su versión exacta; hay un registro por usuario y versión. |
| `aceptacion_terminos_condiciones` | Identificador de evento, `id_usuario` no nulo, documento `TERMINOS_CONDICIONES`, FK a `id_terminos_version` exacta y `aceptado_en` UTC generado por servidor | Registro independiente e inmutable. La FK identifica documento y versión aceptados; hay un registro por usuario y versión. Repetir la misma versión no sobrescribe la evidencia ni crea otra fila. |
| `solicitud_privacidad` | Identificador o folio, usuario titular asociado o referencia verificada para atención, tipo ARCO, estado, canal y fecha de recepción | Puede vincular evidencias por referencia a sus eventos. Fecha de respuesta y personal responsable cuando se atiende. Las evidencias adicionales requieren acceso restringido. |

El registro debe presentar **«Acepto el Aviso de Privacidad»** y **«Acepto los Términos y Condiciones»** como dos acciones explícitas e independientes, inicialmente desmarcadas. El frontend actual cumple el requisito de presentación expresa con dos casillas `required`; sigue siendo demo y no demuestra persistencia. Crear primero la cuenta interna en estado pendiente permite asociar cada aceptación a un `id_usuario` obligatorio sin fingir que una sesión provisional es una persona identificada. La confirmación de ambas aceptaciones y su asociación a las versiones presentadas se escribe de manera transaccional; si falla, no se comunica éxito. La fecha se genera en el servidor. Si cambia una versión antes de confirmar, se presenta la nueva y se solicita otra aceptación.

La migración v2.2 implementa aceptaciones independientes e inmutables con usuario, FK a la versión exacta, sello UTC y mecanismo de casilla expresa; la activación requiere ambas. Presentación, aceptación expresa y consentimiento o revocación por finalidad siguen siendo eventos distintos. El texto y el hash de una versión publicada identifican exactamente qué aceptó la persona. La interfaz no envía las aceptaciones al backend, por lo que la estructura SQL no demuestra persistencia de extremo a extremo.

El flujo ARCO debe poder localizar la cuenta, las dos aceptaciones, sus documentos, los consentimientos por finalidad y los datos de perfil y actividad que correspondan. Siguen por definir el método de verificación de titularidad, los permisos de atención y la política de conservación de evidencias. [Registro del frontend original](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Registro.tsx), [Aviso](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Aviso-Privacidad.tsx), [Términos](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Terminos-Condiciones.tsx).

## Mundos, versiones, secciones y casos

| Entidad | Campos obligatorios | Relaciones y validación |
|---|---|---|
| `modulo` (mundo) | Identificador, título, descripción, autor obligatorio, audiencia objetivo, nivel, orden, estado y fecha de creación | Un autor tiene muchos mundos. Cada mundo tiene una audiencia explícita (`ESTUDIANTES` o `PUBLICO_GENERAL`, según el formulario). Contenido predefinido por el sistema también debe tener autor de sistema, no autor nulo. La publicación conserva actor y fecha. |
| `leccion` (sección) | Identificador, `id_modulo`, orden único dentro del mundo y estado | En el diseño lógico, `leccion` representa la sección que muestra la vista; no se agrega una segunda tabla `seccion_leccion` duplicada. Así se conserva la relación directa mundo → secciones. |
| `leccion_version` (versión de sección) | Identificador, sección, número de versión, título, introducción, idea clave, subtítulo, explicación, autor y estado | Consejo de Warry opcional. Sustituye el único `contenido` opaco por campos que representan los datos editables. Una publicación conserva la versión y sus campos; la secuencia de secciones pertenece al mundo. |
| `dilema` y `dilema_version` (caso de sección) | Identificadores, versión del caso, `id_leccion_version`, título, situación y pregunta | Cada versión de sección admite un caso correspondiente. El caso versionado referencia la sección versionada exacta para no cambiar retroactivamente la ruta. Personaje/cargo, frase y consejo son opcionales; el SQL conserva los campos de frase y consejo y snapshots cuando se reutilizan personajes. |
| `opcion_decision` | Identificador, versión del caso, orden único, texto de alternativa y nodo de resultado destino | La opción y su destino deben pertenecer a la misma versión del caso. La letra visible puede derivarse de su orden. El creador presenta cuatro secciones y cuatro alternativas, pero el SQL no fuerza esas cantidades exactas. |
| `nodo_dilema` de tipo `RESULTADO` | Versión del caso, título de consecuencia y descripción de consecuencia | Cada opción apunta a su resultado asociado. El título y el cuerpo se almacenan por separado; el nodo destino debe ser del tipo resultado y pertenecer a la versión jugada. |
| `sesion_dilema` y `decision_usuario_dilema` | Usuario, versión del caso, inicio y estado del intento. En cada decisión, intento, opción validada, secuencia y fecha | La opción debe pertenecer a la versión jugada; el resultado se conserva como destino de la opción. La migración v2.2 añade el vínculo de cada caso con su sección versionada. Una visita sin cuenta puede evaluarse sin convertirla en progreso de usuario. |

El catálogo muestra mundos publicados según su audiencia. Público general corresponde a usuarios registrados sin afiliación institucional, no a visitantes anónimos. El creador actual presenta cuatro secciones con un caso cada una y cuatro alternativas con título y descripción de consecuencia. Un borrador puede estar incompleto; la publicación valida contenido y opciones, pero no exige esas cardinalidades exactas. Confirmar si el número fijo es regla de negocio antes de depender de él. Las ediciones que afecten una decisión histórica crean nuevas versiones. Siguen por definir la autorización de creación/publicación y los requisitos de desbloqueo. [Creador docente](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Creador-modulo-maestro.tsx), [caso](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Caso-Interactivo.tsx), [resultado](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Resultado.tsx).

## Progreso, XP, rachas e insignias

| Entidad o fuente | Datos que conserva | Dato que entrega a las vistas |
|---|---|---|
| `evento_aprendizaje` (fuente canónica común) | Usuario, tipo (`ACTIVIDAD_COMPLETADA`, `MODULO_COMPLETADO` o `INSIGNIA_OTORGADA`), instante UTC de servidor, clave idempotente, referencias FK tipadas a actividad/módulo/insignia/evento origen cuando apliquen y XP calculado por servidor para actividades completadas | Ledger append-only común para actividad diaria, XP, módulos completados e historial de insignias. La fecha UTC del evento `INSIGNIA_OTORGADA` es la fecha de obtención. La insignia y el módulo del evento deben corresponder. No aceptar puntos, completados ni resultados como autoridad desde el navegador. |
| `avance_mundo` (proyección reconstruible) | Usuario, mundo, `id_ultima_seccion_version_visitada`, estado resumido y fecha de actualización | Guarda el punto explícito para reanudar. El puntero debe pertenecer a una sección versionada del mismo mundo. Se deriva de `evento_aprendizaje` y puede reconstruirse; no es una segunda fuente de eventos. |
| `avance_leccion` o `avance_seccion` (proyección reconstruible) | Usuario, sección versionada, estado y fechas calculadas desde eventos | Facilita consultas por sección. El registro no compite con el ledger: es una proyección recalculable y cada estado debe poder reconstruirse desde eventos de actividad. |
| XP, módulos, racha y porcentaje | No se mantienen como contadores editables independientes. XP se acredita al completar actividades y se suma desde eventos; módulos completados y rachas se derivan del mismo ledger; porcentaje usa secciones completadas sobre secciones publicadas visibles | Panel, Perfil y Logros consumen la misma fuente/resumen. Un día de racha cuenta si existe al menos un evento de aprendizaje válido registrado ese día UTC; abrir la app o autenticarse no cuenta como actividad académica. |
| `insignia` | Catálogo con identificador, título, descripción, icono y `id_modulo` obligatorio | Cada insignia corresponde a un módulo específico. La regla cerrada es otorgarla al completar ese módulo. El evento de obtención conserva usuario, módulo, insignia y fecha UTC; no requiere una segunda fuente de progreso. |
| `objetivo_diario_usuario` | Si es configurable, usuario, unidad, cantidad y vigencia | Meta y tiempo restante. Si es fijo, es suficiente un objetivo común, sin crear un registro por usuario. |
| `evaluacion_version`, `intento_evaluacion` y `respuesta_intento` | Preguntas, opciones, texto libre, orden, versión, estados, fechas, puntaje obtenido y máximo disponible por versión | Resultado de cada evaluación y promedio cuando se apruebe su regla. Para combinar escalas diferentes, definir una normalización común antes de mostrar el promedio. |

Panel, Perfil, Logros e Inicio de usuario deben consumir **una misma lectura/resumen** desde `evento_aprendizaje`, las proyecciones reconstruibles y el catálogo de insignias. La migración v2.2 implementa ese ledger append-only, la vista común `v_progreso_usuario`, la vista de insignias y emisión automática al completar un módulo. XP acreditado, módulos completados, fecha de insignia, actividad diaria y porcentaje cuentan con una representación única; la racha considera solo eventos `ACTIVIDAD_COMPLETADA` en días UTC. La fórmula implementada para porcentaje es secciones publicadas visibles completadas / secciones publicadas visibles. Los porcentajes actuales de ejemplo (68 %, 74 % y 24 %) no se derivan de esa regla y deben seguir identificados como sintéticos. Falta definir puntos de XP por actividad, umbrales de nivel, criterio de próximo logro, métrica del gráfico semanal, normalización/ventana del promedio, meta diaria configurable y reglas de desbloqueo.

## Segunda revisión de cobertura

| Vista en el enrutador | Representación de sus datos |
|---|---|
| `/` Inicio | Temas, ejemplos, ilustraciones y caso breve como contenido editorial o referencias a contenido publicado. Conteos de mundos, casos y usuarios activos como métricas derivadas si se muestran como reales. La cifra de certificaciones sigue siendo editorial hasta que exista un servicio de emisión. |
| `/inicio-usuario` | Nombre o iniciales, progreso, XP y racha desde cuenta y resumen compartido. Banner, imágenes y enlaces son interfaz. |
| `/inicio-maestro` | Autor, mundos, títulos, descripciones, audiencia, secciones, casos y alternativas de la versión. Totales y actividad se derivan de sus publicaciones y borradores. |
| `/acceso` | Correo y credenciales gestionadas por Auth0, estado de cuenta, roles y último acceso exitoso. Mensajes de validación son interfaz. |
| `/registro` | Nombres, apellidos, correo, tipo, institución y matrícula según corresponda, fecha de registro, estado y aceptaciones independientes. La contraseña y su confirmación se usan en el flujo del proveedor. |
| `/modulos` | Títulos, descripciones, ejemplos, iconos e imágenes editoriales. El catálogo real obtiene mundo, orden, audiencia y estado publicado. |
| `/privacidad` | Versión, título, contenido, fecha de actualización o vigencia y contacto incorporados al aviso publicado. Los eventos de presentación y aceptación se consultan por separado. |
| `/terminos-y-condiciones` | Versión, título, contenido, fecha de vigencia y contacto incorporados a la versión publicada. |
| `/panel` | Nombre, última lección, porcentajes, módulos, casos, promedio, insignias, gráfico, objetivo diario y próximo logro. Fuentes académicas y resumen compartido. Los porcentajes y demás métricas visibles hoy son ejemplos sintéticos; el consejo de Warry puede ser editorial. |
| `/perfil` | Nombres, apellidos, correo, estado, tipo, institución, matrícula, foto si existe, permisos, métricas y canales ARCO. Los enlaces por correo son interfaz hasta integrar el trámite. |
| `/editar-perfil` | Correo, afiliación, matrícula y cambio o retiro de foto. El selector de previsualización de tipo no cambia permisos. |
| `/aprendizaje` | Mundos ordenados, estado de aprendizaje, progreso del mundo y de la ruta. El bloqueo se calcula con los requisitos definidos. |
| `/leccion` | Título, tema, introducción, idea clave, subtítulo, explicación, consejo y posición. Secciones versionadas y última sección del usuario. |
| `/caso` | Tema, posición, personaje, cargo, frase, situación, pregunta, consejo y opciones. Caso y alternativas de la sección. |
| `/resultado` | Opción seleccionada y su consecuencia. Se usan el resultado de la versión jugada y la decisión del servidor si se conservó el intento. |
| `/logros` | Nombre, descripción, icono, criterio, estado y totales. Catálogo de insignias y concesiones compartidas con Panel y Perfil. |

El **creador embebido** queda cubierto por mundo, sección versionada, caso, opción y resultado. El estado del asistente de creación es local y no se conserva al salir. Las pantallas de **carga y error** solo requieren estado de interfaz. Esta revalidación cubre las 16 rutas del enrutador activo del frontend original; no agrega rutas ni componentes heredados que no estén en ese checkout. La demostración presenta datos sintéticos y no confirma persistencia ni integración con servicios.

## Discrepancias reales pendientes

- **Frontend de registro:** mantiene el aviso de modo demo, no persiste datos y presenta institución/matrícula como opcionales para Estudiante/Maestro/Maestro TI, aunque el modelo y las reglas de negocio las requieren. Las aceptaciones expresas sí tienen presentación correcta.
- **Backend:** los servicios de registro, perfil, progreso, panel, logros, contenido y decisiones siguen devolviendo `501 FEATURE_NOT_IMPLEMENTED`; la interfaz no está integrada con el SQL.
- **Reglas de producto necesarias para datos que hoy son sintéticos:** definir XP por tipo de actividad, umbrales de nivel, criterio de próximo logro, métrica del gráfico semanal, normalización/ventana del promedio, objetivo diario si será configurable y prerrequisitos de desbloqueo. La fórmula de porcentaje, la racha diaria y la insignia por módulo sí están definidas en v2.2.
- **Datos visibles sin entidad confirmada:** Inicio muestra certificaciones como cifra de ejemplo; no existe entidad/flujo de emisión. El creador muestra cuatro secciones y cuatro alternativas, pero el SQL no impone esas cardinalidades; confirmar si ambas son reglas fijas.
- **Correo personal:** el perfil público general no tiene afiliación según las restricciones SQL, pero no hay verificación técnica del dominio personal del correo. Debe definirse e implementarse en el flujo de identidad/backend si es un requisito estricto.
- **ARCO y publicación:** falta implementar en backend la verificación de titularidad, permisos operativos y conservación de evidencia; siguen pendientes autorización de publicación y reglas de desbloqueo. Estos límites no invalidan la representación estructural SQL.

La cobertura estructural de los datos confirmados está representada en v2.2 y fue validada localmente. La consistencia de extremo a extremo no está completa: las vistas permanecen en demo y los servicios backend no usan el esquema. La validación no es una aprobación de producción, no implica despliegue y no acredita cumplimiento legal.
