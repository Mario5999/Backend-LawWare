# Arranque local del backend

Este procedimiento inicia únicamente Express. No inicia PostgreSQL, no crea o migra bases, y no prepara identidades ni datos de prueba.

```powershell
npm.cmd run dev
```

También se puede usar el wrapper `scripts/start-server.ps1` mediante `npm.cmd run dev:local`. La configuración de PostgreSQL y Auth0 se toma de `.env`; no copie credenciales al repositorio.

`GET /health` confirma solo que el proceso responde. Actualmente no existen rutas de negocio; el catálogo de endpoints futuros está en [el mapa de vistas](../architecture/MAPA_VISTAS_FRONTEND_BACKEND.md).

Los perfiles y comandos de los antiguos laboratorios se retiraron. No reutilice sus bases, fixtures o credenciales.
