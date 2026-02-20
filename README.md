# Unified AI Chat Platform

Plataforma SaaS unificada que permite a usuarios SMB acceder a ChatGPT y Gemini en una sola interfaz, con un modelo de suscripción mensual fijo (estilo buffet).

## 🚀 Características

- **Dos Modelos en Uno**: Acceso a ChatGPT y Gemini desde una sola plataforma
- **Modelo de Suscripción Fijo**: Pago mensual fijo sin costos por uso
- **Autenticación por SMS**: Verificación segura mediante código SMS
- **Panel de Administración**: Gestión completa de usuarios, suscripciones y configuración
- **Seguimiento de Uso**: Monitoreo detallado de costos y uso de API
- **Interfaz en Español**: Diseñada específicamente para el mercado mexicano

## 📋 Requisitos Previos

- Node.js 18+ y npm
- PostgreSQL 14+
- Cuenta de Twilio (para SMS)
- API Key de OpenAI
- API Key de Google Gemini
- Cuenta de Stripe (para pagos)

## 🛠️ Instalación

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Editar .env con tus credenciales
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## 📁 Estructura del Proyecto

```
.
├── backend/
│   ├── config/          # Configuración de base de datos
│   ├── middleware/      # Middleware de autenticación y validación
│   ├── models/          # Modelos de Sequelize (User, Subscription, etc.)
│   ├── routes/          # Rutas de Express
│   ├── services/        # Lógica de negocio (AI router, cost calculator, etc.)
│   └── utils/           # Utilidades (logger, etc.)
├── frontend/
│   ├── src/
│   │   ├── components/  # Componentes React reutilizables
│   │   ├── pages/       # Páginas de la aplicación
│   │   ├── services/    # Servicios API
│   │   └── store/       # Estado global (Zustand)
│   └── public/
└── README.md
```

## 🔧 Configuración

### Variables de Entorno (Backend)

Copia `.env.example` a `.env` y configura:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ai_chat_platform
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_super_secret_jwt_key

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI APIs
OPENAI_API_KEY=your_openai_api_key
GOOGLE_AI_API_KEY=your_google_ai_api_key

# Stripe
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
```

### Base de Datos

```bash
# Crear base de datos PostgreSQL
createdb ai_chat_platform

# Las tablas se crearán automáticamente al iniciar el servidor en modo desarrollo
```

## 📊 Planes y Precios

- **Básico**: $29/mes - 500 mensajes
- **Premium**: $59/mes - 1,500 mensajes
- **Empresarial**: $99/mes - Mensajes ilimitados

## 🔐 Seguridad

- Autenticación JWT
- Verificación por SMS
- Rate limiting en endpoints críticos
- Encriptación de datos sensibles
- Validación de entrada en todos los endpoints

## 📝 API Endpoints

### Autenticación
- `POST /api/auth/register` - Registrar usuario
- `POST /api/auth/verify` - Verificar código SMS
- `POST /api/auth/login` - Iniciar sesión
- `GET /api/auth/me` - Obtener usuario actual

### Chat
- `POST /api/chat/message` - Enviar mensaje
- `GET /api/chat/conversations` - Obtener historial
- `GET /api/chat/conversations/list` - Listar conversaciones

### Suscripciones
- `GET /api/subscription/plans` - Obtener planes disponibles
- `GET /api/subscription/current` - Obtener suscripción actual
- `POST /api/subscription/create` - Crear suscripción
- `POST /api/subscription/cancel` - Cancelar suscripción

### Admin
- `GET /api/admin/dashboard` - Estadísticas del dashboard
- `GET /api/admin/users` - Listar usuarios
- `GET /api/admin/subscriptions` - Listar suscripciones
- `GET /api/admin/settings` - Obtener configuración

## 📚 Documentación

En la carpeta **`documentation/`** encontrarás:

- **USER_GUIDE_ES.md** – Guía del usuario (español)
- **ADMIN_GUIDE_ES.md** – Guía del administrador (español)
- **API_REFERENCE.md** – Referencia de la API
- **TROUBLESHOOTING.md** – Solución de problemas
- **DEPLOYMENT_GUIDE.md** – Despliegue (Docker, nginx, producción)
- **API_KEYS_SETUP.md** – Configuración de Twilio, OpenAI, Stripe, PayPal y primer admin
- **SECURITY_CHECKLIST.md** – Checklist de seguridad

## 🧪 Tests

```bash
cd backend && npm run test        # Todos los tests (Node test runner)
cd backend && npm run test:unit  # Solo unit
```

## 🚀 Despliegue

### Con Docker

```bash
# Configurar backend/.env (DB_PASSWORD, JWT_SECRET, etc.)
docker-compose up -d --build
# Frontend en :80, backend en :3000, PostgreSQL en :5432
```

### Sin Docker

**Backend (producción):** `NODE_ENV=production node server.js`  
**Frontend:** `npm run build` y servir `frontend/dist` con nginx (ver `documentation/DEPLOYMENT_GUIDE.md`).

## 📈 Próximos Pasos

- [ ] Integración completa de Stripe Elements
- [ ] Integración de PayPal
- [ ] Sistema de transferencia bancaria manual
- [ ] Notificaciones por email
- [ ] Dashboard de analytics avanzado
- [ ] API pública para desarrolladores
- [ ] Aplicación móvil

## 📄 Licencia

ISC

## 👥 Soporte

Para soporte, contacta al equipo de desarrollo.
