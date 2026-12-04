# Pruebas del backend

## Suite reutilizable

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:smoke
```

`npm run test:smoke` requiere el build y comprueba `/health`, que una ruta protegida rechace llamadas sin token y que una ruta desconocida devuelva 404. Las pruebas Auth0 usan un emisor, claves y tokens sintéticos; validan `GET /api/v1/auth/me` y que una ruta de negocio responda 501 sin acceder a PostgreSQL. No prueban una cuenta real ni el tenant.

## PostgreSQL

Se retiraron fixtures, integraciones y runners que creaban tablas o roles del esquema anterior. No hay suite PostgreSQL de negocio hasta que se aprueben el nuevo modelo, migraciones y contratos. La infraestructura conserva pool y transacciones genéricas, pero no ejecuta consultas de dominio.

No ejecutar pruebas del esquema viejo contra la nueva base. Ninguna prueba local acredita aislamiento de usuarios, autorización productiva ni aprobación legal o de producción.
