# Guía de Configuración Rápida

## Paso 1: Configurar Base de Datos PostgreSQL

```bash
# Instalar PostgreSQL (si no está instalado)
# Windows: Descargar desde postgresql.org
# Mac: brew install postgresql
# Linux: sudo apt-get install postgresql

# Crear base de datos
createdb ai_chat_platform

# O usando psql:
psql -U postgres
CREATE DATABASE ai_chat_platform;
\q
```

## Paso 2: Configurar Backend

```bash
cd backend
npm install

# Copiar archivo de ejemplo
cp .env.example .env

# Editar .env con tus credenciales:
# - DB_PASSWORD: Tu contraseña de PostgreSQL
# - JWT_SECRET: Genera una clave secreta aleatoria
# - TWILIO_*: Credenciales de Twilio
# - OPENAI_API_KEY: Tu API key de OpenAI
# - GOOGLE_AI_API_KEY: Tu API key de Google Gemini
# - STRIPE_*: Credenciales de Stripe

# Crear directorio de logs
mkdir logs

# Iniciar servidor (modo desarrollo)
npm run dev
```

## Paso 3: Configurar Frontend

```bash
cd frontend
npm install

# Crear archivo .env (opcional, para variables específicas del frontend)
echo "VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_key" > .env

# Iniciar servidor de desarrollo
npm run dev
```

## Paso 4: Configurar Stripe

1. Crea una cuenta en [Stripe](https://stripe.com)
2. Obtén tus API keys desde el dashboard
3. Crea productos y precios para cada plan:
   - Básico: $29/mes
   - Premium: $59/mes
   - Empresarial: $99/mes
4. Copia los Price IDs y agrégalos a `.env`:
   ```
   STRIPE_PRICE_BASIC=price_xxxxx
   STRIPE_PRICE_PREMIUM=price_xxxxx
   STRIPE_PRICE_BUSINESS=price_xxxxx
   ```
5. Configura webhook en Stripe Dashboard:
   - URL: `https://tu-dominio.com/api/webhooks/stripe`
   - Eventos: `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`

## Paso 5: Configurar Twilio

1. Crea una cuenta en [Twilio](https://www.twilio.com)
2. Obtén Account SID y Auth Token
3. Compra un número de teléfono
4. Agrega las credenciales a `.env`

## Paso 6: Crear Usuario Administrador

```bash
# Conectarse a PostgreSQL
psql -U postgres -d ai_chat_platform

# Insertar usuario admin (reemplaza el phoneNumber con tu número)
INSERT INTO users (id, "phoneNumber", "phoneVerified", "isActive", "isAdmin", "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  '+521234567890',  -- Tu número de teléfono
  true,
  true,
  true,
  NOW(),
  NOW()
);
```

## Paso 7: Verificar Instalación

1. Abre http://localhost:3001 en tu navegador
2. Deberías ver la página de inicio
3. Intenta registrarte con tu número de teléfono
4. Verifica que recibas el código SMS
5. Completa el registro

## Solución de Problemas

### Error de conexión a la base de datos
- Verifica que PostgreSQL esté corriendo: `pg_isready`
- Verifica las credenciales en `.env`
- Asegúrate de que la base de datos existe

### Error al enviar SMS
- Verifica las credenciales de Twilio
- En desarrollo, el código se mostrará en los logs aunque falle el envío real

### Error con Stripe
- Asegúrate de usar las keys de prueba (test mode)
- Verifica que los Price IDs sean correctos

### Error de CORS
- Verifica que `FRONTEND_URL` en `.env` del backend coincida con la URL del frontend

## Próximos Pasos

1. Personaliza los mensajes y textos en español
2. Configura el dominio y SSL para producción
3. Configura backups automáticos de la base de datos
4. Implementa monitoreo y alertas
5. Configura CI/CD para despliegue automático
