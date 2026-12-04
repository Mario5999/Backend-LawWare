# Validación del modelo de datos de LawWare

**Fecha de revisión** 4 de diciembre de 2026.

**Estado:** el diseño lógico se incorporó en la migración hacia delante v2.2 y pasó validación local en PostgreSQL 18.1. El catálogo comparó 38 tablas, 286 columnas y 69 claves foráneas sin diferencias entre SQL y DBML; la comparación de restricciones declaradas tampoco encontró diferencias. Esto no es aprobación para producción ni certificación legal. La consistencia de extremo a extremo sigue abierta por el frontend de demostración y los servicios backend aún no implementados.

## Alcance

La revalidación cubre las **16 rutas declaradas por el enrutador activo del frontend original**, el creador de mundos embebido en Inicio Maestro, y las pantallas de error y carga. El directorio `src/features` de este checkout no contiene pantallas heredadas implementadas; no se consideran rutas vigentes. La demostración identifica datos sintéticos y no confirma persistencia ni integración con servicios. [Enrutador del frontend original](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/(Rutas)/[[...ruta]]/page.tsx), [vistas del frontend original](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas), [mapa de vistas y backend](architecture/MAPA_VISTAS_FRONTEND_BACKEND.md), [migración v2.2](../../LawWare-database/sql/migrations/v2.2/01_migracion_modelo_logico_v2_2.sql), [DBML v2.2](../../LawWare-database/diagrams/modelo_dbdiagram_v2_2.dbml), [baseline histórico v2.00](../../LawWare-database/sql/baseline/LawWare_v2_00_esquema.sql), [diseño lógico actualizado](DISENO_LOGICO_POSTGRESQL_LAWWARE.md).

**Regla temporal:** todos los instantes del modelo se almacenan normalizados a UTC. El día de actividad para calcular rachas se obtiene en UTC; presentar fechas en hora local no modifica la evidencia.

## Reglas confirmadas y estado de implementación

- Estudiante requiere institución y matrícula; Maestro y Maestro TI requieren institución; Público general es una cuenta registrada con correo personal y sin afiliación institucional; la foto es opcional.
- Aviso de Privacidad y Términos y Condiciones requieren aceptaciones expresas, independientes y asociadas a usuario, documento, versión exacta y hora UTC. Registro ahora muestra dos casillas independientes obligatorias con «Acepto»; la observación previa sobre «He leído» queda cerrada.
- XP se obtiene al completar actividades de aprendizaje. Completar un módulo otorga su insignia específica y se conserva la fecha de obtención. XP, módulos completados e insignias comparten `evento_aprendizaje` como fuente canónica para Perfil, Panel y Logros.
- Todos los instantes se guardan en UTC.
- **Frontend:** `Registro.tsx` sigue marcando institución y matrícula como opcionales para tipos educativos; el formulario es demo, reinicia los datos y redirige sin guardar cuenta ni aceptaciones.
- **Backend:** Auth confirma la sesión, pero registro, perfil, progreso, panel, logros, contenido y decisiones aún no persisten; los servicios de negocio responden `501 FEATURE_NOT_IMPLEMENTED`. Las vistas no están conectadas actualmente a esos servicios.
- **SQL vigente:** la secuencia baseline + v2.1 + v2.2 representa los campos, aceptaciones, relaciones de contenido y ledger requeridos. La prueba local pasó las validaciones estática, de integración y de catálogo; el baseline v2.00 permanece inalterado como historial.

## Revalidación de datos por vista

| Vista | Datos que muestra o captura | Representación en SQL v2.2 y estado real |
|---|---|---|
| `/` Inicio | Temas, descripciones, ejemplos, caso breve, conteos y certificaciones | Catálogos de mundos y casos están representados; las certificaciones no tienen entidad de emisión. Los conteos de la vista son sintéticos, no datos conectados. |
| `/inicio-usuario` | Portada, XP, racha, porcentaje y acceso a lecciones | `v_progreso_usuario` agrega XP, racha y porcentaje desde `evento_aprendizaje`; la interfaz aún no consume el servicio backend. |
| `/acceso` | Correo, credenciales, estado y redirección | `usuario` conserva estado y último acceso exitoso; credenciales corresponden al proveedor de identidad. El backend no implementa aún persistencia de negocio. |
| `/registro` | Nombres, apellidos, correo, tipo, institución, matrícula, aceptaciones, contraseña y confirmación | `usuario`, `perfil_usuario` y las dos tablas de aceptación legal representan los datos; restricciones aplican institución/matrícula según el tipo. La interfaz mantiene esos campos opcionales, es demo y no persiste. |
| `/perfil` | Nombres, apellidos, correo, tipo, institución, matrícula, estado, métricas, opciones docentes y ARCO | Cuenta, perfil, RBAC, solicitudes ARCO y `v_progreso_usuario` están representados. Métricas actuales son sintéticas; el selector de tipo solo previsualiza y no cambia autorización. |
| `/editar-perfil` | Correo, institución, matrícula, foto y selector de tipo de vista previa | `perfil_usuario` tiene referencia opcional de foto y afiliación; la selección de tipo no altera permisos. La vista no guarda cambios. |
| `/modulos` | Temas, títulos, descripciones, ejemplos, iconos e imágenes | `modulo` registra autor y audiencia; las vistas de publicación filtran por audiencia. Recursos editoriales pueden seguir estáticos. |
| `/inicio-maestro` | Conteos, mundos creados, audiencia, secciones, casos y consecuencias | Mundo, sección/versiones, caso/versiones, autoría y audiencia están modelados. Los conteos actuales son locales a la sesión; backend 501. |
| Creador dentro de `/inicio-maestro` | Título, descripción, audiencia, cuatro secciones y casos con personaje, frase, consejo y opciones | La relación mundo → sección versionada → caso versionado → opciones → resultado con título/descripción está modelada, incluida la frase del personaje y el consejo opcional. El SQL no fija que sean exactamente cuatro secciones ni cuatro opciones; confirmar si ambas cantidades son reglas de producto. |
| `/panel` | Nombre, reanudación, progreso, módulos, casos, promedio, insignias, gráfico, meta diaria y logro próximo | Fuente común de XP, módulos, insignias y avance representada; evaluación e intentos también tienen tablas. Falta definir cálculo/ventana del promedio, métrica del gráfico y meta diaria configurable; los valores actuales son demo. |
| `/aprendizaje` | Mundos ordenados, posición, estado, bloqueos y porcentajes | Orden, publicación, audiencia y avance están representados. No existe una entidad/regla para prerrequisitos de desbloqueo; la lógica actual de bloqueo no se persiste. |
| `/leccion` | Título, introducción, idea clave, subsección, explicación, consejo y posición | `leccion_version` contiene los campos estructurados; `avance_mundo` conserva la última versión de sección visitada y el ledger registra actividades completadas. Sin integración backend. |
| `/caso` | Título, tema, personaje/cargo, frase, situación, pregunta, consejo, opciones y selección | Caso versionado ligado a una sección; snapshots de personajes, frase y consejo, opciones y decisiones seleccionadas tienen representación. Backend no persiste las decisiones aún. |
| `/resultado` | Opción elegida, título y explicación de consecuencia | La versión del caso conserva nodos resultado titulados y decisiones enlazadas a opciones de esa versión; falta persistencia desde la interfaz/backend. |
| `/logros` | Catálogo, requisito, icono, estado y total obtenido/disponible | Catálogo de insignias por módulo, emisión al completar el módulo y fecha de obtención desde el ledger. La pantalla sigue mostrando datos demo. |
| `/privacidad` | Versión, contenido, vigencia, contacto y canales ARCO | Versionado del Aviso y la aceptación expresa independiente asociada a usuario, versión exacta y hora están representados. Los flujos de atención ARCO no están conectados a la interfaz. |
| `/terminos-y-condiciones` | Versión, contenido, vigencia y contacto | Versión inmutable de Términos y aceptación expresa independiente están representadas. La interfaz aún no registra la aceptación en backend. |
| Carga, error y ruta desconocida | Estado, mensajes y enlaces | Estado de interfaz; no requiere entidad de negocio. |

El menú académico también muestra iniciales (derivadas de nombres), nivel, XP y racha. Panel, Perfil e Inicio muestran cifras de ejemplo y Logros muestra 2 de 4 insignias; no son métricas conectadas. Si se publican como datos reales, se deben leer de la fuente común `evento_aprendizaje` y del resumen correspondiente. [Panel](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Panel.tsx), [Perfil](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Perfil.tsx), [Logros](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Logros.tsx).

Las menciones siguientes al «SQL base» describen el baseline histórico v2.00 anterior a la migración. Las brechas estructurales enumeradas en esas secciones fueron incorporadas en v2.2 y no son discrepancias actuales del SQL.

## Usuarios, campos y relaciones

| Entidad | Campos obligatorios propuestos | Campos condicionales u opcionales |
|---|---|---|
| Cuenta | Identificador interno, nombres, apellidos, correo personal para Público general, tipo de usuario, estado y fecha/hora de registro | Identificador Auth0 único al vincular, fecha de activación y último acceso exitoso. Este último queda nulo hasta una autenticación confirmada. |
| Perfil | Identificador de cuenta y relación 1:1 | Referencia a foto de perfil nullable; se conserva una clave de almacenamiento, no bytes ni una URL temporal del navegador. |
| Afiliación educativa | Institución obligatoria para Estudiante, Maestro y Maestro TI; matrícula obligatoria solo para Estudiante | Matrícula almacenada como texto para conservar letras y ceros iniciales. Institución y matrícula no aplican a Público general. Catálogo de instituciones pendiente; la vista actual usa texto libre. |
| Rol y permiso | Código, nombre y estado de cada catálogo. Identificadores de usuario y rol, estado y fecha en cada asignación. Identificadores de rol y permiso en cada vínculo | Fecha de fin y actor de la asignación, según corresponda. Usuario–rol y rol–permiso son relaciones de muchos a muchos. |

El diseño lógico separa `nombres` y `apellidos`; enumera `tipo_usuario` con los cuatro valores visibles en Registro. Mantiene autorización RBAC separada del tipo educativo. `institucion_educativa` es obligatoria para Estudiante, Maestro y Maestro TI; `matricula` es obligatoria y exclusiva de Estudiante. Público general es usuario registrado con correo personal y sin institución/matrícula. La matrícula se guarda como texto y no se presume única globalmente. Se decidió soportar referencia de foto, pero permitir que esté ausente. La cuenta conserva fecha de registro, estado y último acceso exitoso.

Todas las fechas y horas se registran en UTC desde el servidor; el último acceso solo se actualiza tras una autenticación verificada y conserva el instante más reciente ante operaciones concurrentes. La migración v2.2 añade los campos de perfil y las restricciones por tipo; una cuenta activa requiere identidad vinculada, perfil adecuado y las dos aceptaciones. El tipo declarado controla la aplicabilidad de campos, no permisos. La contraseña y su confirmación pertenecen al proveedor de identidad. **Discrepancia vigente:** la interfaz aún marca institución y matrícula como opcionales y no registra el perfil.

## Privacidad, aceptación y atención ARCO

| Entidad | Campos obligatorios propuestos | Relación y propósito |
|---|---|---|
| Versión de documento legal | Identificador, tipo `AVISO_PRIVACIDAD` o `TERMINOS_CONDICIONES`, versión exacta, título, contenido inmutable o referencia, hash, estado, publicación y vigencia | Cada tipo tiene versiones independientes; la versión publicada identifica exactamente el texto presentado. |
| Aceptación del Aviso | Evento independiente con identificador, `id_usuario` obligatorio, documento Aviso, `id_aviso` de versión exacta y `aceptado_en` UTC del servidor | Inmutable, con unicidad por usuario y versión. La cuenta interna pendiente se crea antes de aceptar para registrar quién aceptó. |
| Aceptación de Términos | Evento independiente con identificador, `id_usuario` obligatorio, documento Términos, `id_terminos_version` exacta y `aceptado_en` UTC del servidor | No se combina con la aceptación del Aviso ni con consentimientos por finalidad. El historial conserva la aceptación de cada versión distinta. |
| Presentación del aviso | Identificador de presentación, referencia al aviso mostrado, fecha, canal y referencia de sesión o cuenta según la etapa | La presentación identifica el texto que se ofreció. Una aceptación asociada debe referirse a la misma versión. |
| Decisión por finalidad | Evento, aviso, finalidad, autorización explícita y fecha. Cuando corresponda, referencia al evento previo | Reutilizar la estructura de consentimiento por finalidad del SQL base. Una revocación se registra como otro evento. |
| Solicitud ARCO | Identificador, persona titular o referencia verificada de la solicitud, tipo, estado y fecha de recepción | Una cuenta puede tener varias solicitudes. El SQL base ya contempla el tipo, estado, fecha, responsable de atención y resolución. Para seguimiento, considerar folio, canal, fecha de respuesta y referencia protegida a la evidencia cuando se usen. |

**Evidencia consultable.** Para cada documento se recuperan por separado usuario, documento, versión exacta y fecha/hora UTC de aceptación. El evento se crea solo después de confirmar la aceptación expresa; abrir o presentar una página no lo registra. El texto y hash de cada versión publicada son inmutables. La unicidad por usuario/versión evita duplicar la misma aceptación y no reemplaza evidencia previa.

El baseline v2.00 tenía versión y hash del Aviso, presentación, decisiones por finalidad y solicitudes ARCO, pero no la versión de Términos ni las aceptaciones legales independientes. La migración v2.2 agrega versiones de Términos y registros separados con usuario, documento, versión exacta y fecha/hora UTC; `consentimiento` y `consentimiento_finalidad` siguen siendo distintos de la aceptación de un documento. **La observación de interfaz «He leído» está cerrada:** Registro usa dos casillas independientes con «Acepto». La brecha vigente es que la vista continúa en demo y no escribe los eventos legalmente aceptados. [Baseline histórico](../../LawWare-database/sql/baseline/LawWare_v2_00_esquema.sql), [migración v2.2](../../LawWare-database/sql/migrations/v2.2/01_migracion_modelo_logico_v2_2.sql), [formulario de registro](../../../LawWare/LawWare-frontend/LawWare-frontend/src/app/Vistas/Registro.tsx).

Para que ARCO pueda atenderse desde el sistema, definir cómo se verifica la titularidad o representación, quién puede consultar cada solicitud, qué evidencia se conserva y cómo se ejecuta la resolución. Los enlaces de correo actuales no crean un registro de solicitud por sí mismos. Las referencias de evidencia deben tener permisos y una política de conservación definida. Esta revisión no determina plazos legales.

## Modelo educativo y campos obligatorios

| Entidad | Campos obligatorios para el flujo | Campos opcionales y reglas de relación |
|---|---|---|
| Mundo (`modulo`) | Identificador, título, descripción, autor obligatorio, audiencia objetivo, nivel, orden, estado y fechas | Cada mundo requiere autor, incluso contenido de sistema. Audiencias actuales: Estudiantes y Público general. El SQL base carece de autor y audiencia. |
| Sección (`leccion`) y versión (`leccion_version`) | Sección con mundo y orden único; versión con número, título, introducción, idea clave, subtítulo, explicación, consejo opcional y estado | `leccion` representa directamente una sección para evitar una segunda entidad duplicada. La versión debe tener campos para los datos que la vista muestra; el texto libre actual no basta. |
| Caso (`dilema`) y versión (`dilema_version`) | Caso asociado a la versión exacta de sección; versión con título, situación, pregunta y contenido mostrado | Un caso por sección para el creador actual. Personaje, cargo, frase y consejo son opcionales; mantener snapshots si se reutiliza un personaje. La migración v2.2 agrega el vínculo sección-caso. |
| Opción y resultado | Opción con versión de caso, orden, texto y destino; nodo resultado con título y descripción separados | Opción y resultado deben pertenecer a la misma versión. La migración v2.2 añade título al resultado y conserva la relación de versión. El número fijo de cuatro opciones del creador no está restringido en SQL. |
| Ruta y requisito | Mundo publicado, orden y reglas de desbloqueo cuando apliquen | Derivar el bloqueo de prerrequisitos; no guardar un segundo estado que pueda contradecir el avance. |
| Evento de aprendizaje | Usuario, tipo (`ACTIVIDAD_COMPLETADA`, `MODULO_COMPLETADO` o `INSIGNIA_OTORGADA`), instante UTC, origen idempotente, referencias tipadas y XP otorgado por actividad completada | Ledger común, inmutable y fuente de actividad diaria, XP, módulos completados, obtención de insignias y avance. La insignia queda asociada al módulo y el evento conserva fecha de obtención y origen. |
| Progreso de mundo y sección | Usuario, mundo, última sección versionada visitada; estados/fechas por sección como proyecciones reconstruibles del ledger | `avance_mundo` conserva el puntero explícito y valida que pertenezca al mismo mundo. El porcentaje se deriva de secciones publicadas visibles y actividad registrada. |
| Insignia y obtención | Catálogo con `id_modulo` obligatorio; evento con usuario, insignia, módulo, fecha UTC y evento de módulo completado que lo originó | Cada insignia corresponde a un módulo específico y v2.2 la emite automáticamente al completarlo; la fecha histórica vive en el ledger. Panel, Perfil y Logros consultan la misma fuente. |
| Objetivo diario | Meta y unidad, global o por usuario si es configurable | Tiempo medido solo si se define una fuente confiable de duración; el valor demo no equivale a actividad real. |
| Evaluación e intento | Versión, preguntas, opciones, respuesta, puntaje obtenido/máximo y fechas | El SQL base dispone de estas entidades. Definir normalización y ventana del promedio antes de mostrarlo como real. |

El catálogo filtra contenido publicado por audiencia. Público general corresponde a cuentas registradas sin afiliación institucional; el esquema no comprueba que el correo sea de dominio personal. La autoría y publicación deben ser confirmadas por un servicio backend. Cada intento/decisión conservado apunta a la versión jugada. Siguen pendientes los permisos de publicación y las reglas de desbloqueo.

### Datos derivados y datos editoriales

- **Fuente común**. En v2.2, `evento_aprendizaje` es el ledger canónico para XP por actividades completadas, módulos completados e insignias. Cada insignia está asociada a un módulo; su evento de obtención conserva fecha UTC y origen. `avance_mundo` conserva la última sección visitada. Perfil, Panel y Logros leen el mismo resumen; la prueba también verifica que completar un módulo sin actividad no aumente la racha.
- **Derivados**. XP = suma de los puntos otorgados por el servidor; módulos completados = eventos de finalización; insignias = concesiones asociadas a cada módulo completado; racha = días UTC consecutivos con al menos una actividad de aprendizaje válida. Abrir la app, autenticarse o solo completar un módulo no cuenta como actividad diaria.
- **De configuración**. Reglas de orden y desbloqueo, umbrales de nivel, puntos por evento, objetivo diario predeterminado e iconos. Guardarlos como configuración o catálogo únicamente si se administrarán o deben conservar historia.
- **Editoriales o de interfaz**. Marca, textos de presentación, ilustraciones fijas, ayudas generales, enlaces, pestañas, selección local y mensajes transitorios. Si los ejemplos de portada deben administrarse, pueden referenciar contenido publicado. Las fechas de publicación de documentos y las ilustraciones elegidas por una cuenta sí requieren su fuente correspondiente.
- **Pendiente de producto**. «Certificaciones» aparece como estadística de portada, pero no hay una vista ni una entidad de emisión confirmadas. Si se mantiene como cifra real, definir certificado, titular, criterio de emisión y fecha. Mientras sea contenido de muestra, no equivale a certificados emitidos.

## Discrepancias reales restantes

1. **Frontend:** Registro sigue siendo demo, no persiste datos y deja como opcionales institución/matrícula para tipos educativos.
2. **Backend:** servicios de perfil, registro/aceptaciones, progreso, panel, logros, contenido y decisiones responden 501; falta conectar las vistas con operaciones transaccionales.
3. **Métricas aún sintéticas:** falta decidir puntos de XP por actividad, umbrales de nivel, criterio de próximo logro, métrica del gráfico, normalización/ventana del promedio, objetivo diario configurable y reglas de desbloqueo. La fórmula porcentual y la racha basada solo en actividades completadas están representadas en v2.2.
4. **Datos visibles sin entidad confirmada:** Inicio muestra certificaciones como cifra de ejemplo; no existe entidad/flujo de emisión. El creador muestra cuatro secciones y cuatro alternativas, pero SQL no impone esas cardinalidades; confirmar si son reglas fijas.
5. **Correo y ARCO:** no se valida que un correo de Público general sea personal. También falta implementar verificación de titularidad, permisos de atención ARCO y política de conservación de evidencia.

La secuencia SQL v2.2 pasó en local las pruebas estáticas, de integración y comparación de catálogo: 38 tablas, 286 columnas, 69 FK, con cero diferencias de columnas y relaciones frente al DBML. No se probó Render ni se aprobó producción; la implementación del backend y las vistas continúa pendiente.
