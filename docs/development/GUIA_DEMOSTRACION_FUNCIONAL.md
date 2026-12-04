# Recorrido funcional anterior: evidencia histórica

> **Referencia histórica; no es una guía operativa.** El flujo de registro, las configuraciones, las rutas y el esquema descritos en versiones anteriores pertenecían al backend ahora retirado. No ejecutes comandos antiguos ni reutilices sus configuraciones.

## Evidencia reportada

El usuario informó haber completado un recorrido académico con Auth0 real; PostgreSQL confirmó el avance de una lección. Esto es evidencia reportada del flujo anterior, no una verificación del token, de cookies o renovación de sesión.

La evidencia no demuestra aislamiento completo entre usuarios, autorización productiva ni aprobación legal o de producción. Las pruebas con emisores/tokens simulados no prueban el tenant real. No se debe presentar ese recorrido como evidencia de que las vistas actuales están conectadas: la inspección actual no encontró llamadas frontend al backend.

## Estado actual

El backend expone `GET /health` y `GET /api/v1/auth/me`. Las rutas de perfil, catálogo, progreso, casos y administración están montadas, pero responden 501 y no leen ni escriben datos; el esquema nuevo aún no está aprobado ni implementado. Consulta [el mapa de vistas](../architecture/MAPA_VISTAS_FRONTEND_BACKEND.md) y [PRUEBAS.md](PRUEBAS.md).

La demostración `LAWWARE_DEMO=1`, cuando está habilitada en el frontend, debe limitarse a `NODE_ENV=development`; es visual, usa contenido sintético, no acredita sesión/autorización y no realiza operaciones persistentes. Identifica esas pantallas como demostración.
