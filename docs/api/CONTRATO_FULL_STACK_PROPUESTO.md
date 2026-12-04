# Contrato full stack anterior

> **Retirado; no implementar desde este documento.** Las rutas de registro, privacidad, autorización y persistencia que describía correspondían al esquema anterior y ya no son contratos activos. Se conservó esta página para que los enlaces existentes no sugieran que esos endpoints siguen vigentes.

El backend actual expone `GET /health` y `GET /api/v1/auth/me`; las rutas de negocio se montaron como estructura protegida que responde 501 sin persistencia. Las vistas actuales son de demostración y no llaman al backend. El estado de rutas y entidades candidatas está en [el mapa de vistas](../architecture/MAPA_VISTAS_FRONTEND_BACKEND.md).

La evidencia histórica de pruebas permanece en [Resultados locales](../development/RESULTADOS_LOCALES.md) y [Resultados verticales](../development/RESULTADOS_VERTICAL.md). El recorrido Auth0 real informado por el usuario y el progreso consultado en PostgreSQL no equivalen a inspección directa del token, pruebas completas de aislamiento ni aprobación de producción/legal. La copia del contrato en el repositorio frontend no se actualizó en esta tarea.
