# E2E Tests

Para pruebas end-to-end con Cypress o Playwright:

1. Instalar Cypress en el frontend: `cd frontend && npm install -D cypress`
2. Configurar `cypress.config.js` con `baseUrl: 'http://localhost:3001'`
3. Escenarios sugeridos: registro → verificación → login → chat; flujo de suscripción (Stripe test mode)

Ejecutar con backend y frontend en marcha: `npm run dev` en ambos, luego `npx cypress open`.
