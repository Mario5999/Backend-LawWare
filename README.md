# LawWare Backend

## Autenticación propia

`POST /api/v1/auth/register` crea la cuenta con un hash bcrypt y confirma el aviso y los términos vigentes como eventos separados. `POST /api/v1/auth/login` recibe `email` y `password` y devuelve una sesión revocable de ocho horas. `GET /api/v1/auth/me` y `POST /api/v1/auth/logout` requieren el token de esa sesión. El frontend intercambia el token por una cookie HttpOnly y usa `LAWWARE_BACKEND_URL` para conectarse.

Aplica el SQL de autenticación v2.3 después de v2.2 con la identidad migradora. Configura `DATABASE_URL` para la aplicación y `AUTH_DATABASE_URL` para el pool de autenticación. La identidad de este último necesita las membresías `lawware_auth_service` y `lawware_privacy_service` para ejecutar el registro completo. En desarrollo, si omites `AUTH_DATABASE_URL`, se abre un pool separado con la configuración de `DATABASE_URL`. Antes del registro deben existir versiones vigentes del aviso y los términos.

El tipo declarado en el registro no asigna roles. El acceso al panel docente requiere el permiso `CONTENT_MANAGE` concedido por un administrador y un tipo docente.

El backend usa Node.js 24, TypeScript, Express y PostgreSQL. `GET /api/v1/auth/me` consulta la cuenta y los permisos de una sesión vigente.

## Desarrollo

Requisitos: Node.js 24 y npm.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd test
npm.cmd run test:smoke
npm.cmd run dev
```

`npm run test:smoke` requiere ejecutar antes `npm run build`. También se puede iniciar el servidor con `npm run dev:local`. Ningún comando prepara, migra o limpia una base.

Copie `.env.example` a `.env` y configure las conexiones PostgreSQL. Mantenga sus credenciales fuera de Git.

`GET /health` indica que responde el proceso HTTP. `GET /api/v1/legal/current` entrega las versiones vigentes del aviso y los términos al registro.

### Recorrido educativo local

Inicia el backend con `npm run dev:local` y `PORT=3001` en su entorno. En PowerShell puedes fijarlo con `$env:PORT = '3001'`. Inicia el frontend con `npm run dev` en el puerto 3000. El frontend usa `LAWWARE_BACKEND_URL` y, en desarrollo, toma `http://127.0.0.1:3001` si falta esa variable.

## Diseño del backend

- [Mapa de vistas, rutas y modelo de datos futuro](docs/architecture/MAPA_VISTAS_FRONTEND_BACKEND.md)
- [Arquitectura actual](docs/architecture/ARQUITECTURA.md)
- [Endpoints y su estado](docs/api/ENDPOINTS.md)
- [Pruebas](docs/development/PRUEBAS.md)
- [Seguridad](docs/security/SEGURIDAD.md)

El mapa de vistas conserva el diseño histórico. Consulta el SQL de autenticación v2.3 para los cambios de credenciales y sesiones.
