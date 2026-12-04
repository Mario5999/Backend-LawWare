# Contratos de integración anteriores

> **Archivado; no es contrato vigente.** Los endpoints, el modelo de identidad, el esquema y los procesos de privacidad descritos en versiones anteriores dependían del backend retirado. No deben usarse como referencia para clientes ni para nuevas migraciones.

El backend actual expone `GET /health` y `GET /api/v1/auth/me`; las rutas de negocio están montadas como estructura y responden 501 sin consultar o modificar datos. Las vistas frontend no llaman a este servicio. El estado actual y el diseño futuro están en [el mapa de vistas](architecture/MAPA_VISTAS_FRONTEND_BACKEND.md).

La evidencia de pruebas del sistema anterior se conserva en [Resultados locales](development/RESULTADOS_LOCALES.md) y [Resultados verticales](development/RESULTADOS_VERTICAL.md). No acredita integración actual, aislamiento completo, autorización de producción ni aprobación legal.
