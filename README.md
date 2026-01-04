# Site Notice Banner - Backend API

Backend API for the Site Notice Banner Wix application. Provides endpoints for saving and retrieving banner settings.

## Overview

This is a lightweight Node.js/Express backend that:
- Stores banner settings in MongoDB
- Uses the **same database** as `yoga-saas-platform-backend`
- Stores data in a **separate collection** (`bannersettings`)
- Provides GET and POST endpoints for settings management
- Supports multi-tenancy for Wix instances

## Architecture

- **Framework**: Express.js
- **Database**: MongoDB (shared with yoga-saas-platform)
- **Collection**: `bannersettings` (separate from yoga collections)
- **Port**: 8001 (different from yoga backend's 8000)
- **Authentication**: Optional Wix authentication

## Project Structure

```
backend/
├── models/
│   └── BannerSettings.js      # Mongoose schema for banner settings
├── routes/
│   └── bannerSettings.js      # GET/POST/PUT endpoints
├── middleware/
│   ├── tenantMiddleware.js    # Tenant isolation
│   └── wixAuth.js             # Optional Wix authentication
├── server.js                  # Express server entry point
├── package.json               # Dependencies
├── .env.example               # Environment variables template
├── .env.development           # Development config
└── README.md                  # This file
```

## Installation

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env`:
```env
NODE_ENV=development
PORT=8001

# Uses same MongoDB as yoga-saas-platform
MONGODB_URI=mongodb://localhost:27017/yoga_saas
SKIP_DB=false

# Wix settings
WIX_APP_ID=your-wix-app-id
WIX_APP_SECRET=your-wix-app-secret
SKIP_WIX_AUTH=true  # true for development

# Frontend URLs
FRONTEND_URL=http://localhost:3000
WIDGET_URL=http://localhost:3001
SETTINGS_URL=http://localhost:3002
```

### 3. Start MongoDB

Make sure MongoDB is running (same instance as yoga-saas-platform):

```bash
# If using local MongoDB
mongod

# Or if using Docker
docker run -d -p 27017:27017 mongo
```

### 4. Start Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

Server will start on http://localhost:8001

## API Endpoints

### Health Check

```http
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "site-notice-banner-backend",
  "timestamp": "2024-01-04T12:00:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

### Get Banner Settings

```http
GET /api/banner-settings
```

**Headers** (optional):
- `X-Tenant-ID`: Tenant identifier (defaults to 'default')
- `X-Wix-Instance`: Wix instance ID
- `X-Wix-Comp-Id`: Wix component ID

**Response**:
```json
{
  "enabled": true,
  "bannerText": "Your important message appears here",
  "backgroundColor": "#2563eb",
  "textColor": "#ffffff",
  "position": "top",
  "plan": "free",
  "showCloseButton": false,
  "autoHideSeconds": 0,
  "isClosed": false,
  "updatedAt": "2024-01-04T12:00:00.000Z"
}
```

### Save Banner Settings

```http
POST /api/banner-settings
```

**Headers**:
- `X-Tenant-ID`: Tenant identifier (optional)
- `X-Wix-Instance`: Wix instance ID (optional)
- `Content-Type: application/json`

**Body**:
```json
{
  "enabled": true,
  "bannerText": "Sale: 50% off all items!",
  "backgroundColor": "#10b981",
  "textColor": "#ffffff",
  "position": "top",
  "plan": "business",
  "showCloseButton": false,
  "autoHideSeconds": 0
}
```

**Response**:
```json
{
  "success": true,
  "settings": {
    "enabled": true,
    "bannerText": "Sale: 50% off all items!",
    "backgroundColor": "#10b981",
    "textColor": "#ffffff",
    "position": "top",
    "plan": "business",
    "showCloseButton": false,
    "autoHideSeconds": 0,
    "updatedAt": "2024-01-04T12:00:00.000Z"
  }
}
```

### Update Plan

```http
PUT /api/banner-settings/plan
```

**Body**:
```json
{
  "instanceId": "wix-instance-id-here",
  "plan": "business_pro"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Updated plan to business_pro for 1 document(s)",
  "matchedCount": 1,
  "modifiedCount": 1
}
```

## Database Schema

Collection: `bannersettings`

```javascript
{
  tenantKey: String,        // Tenant identifier (unique)
  instanceId: String,       // Wix instance ID
  compId: String,           // Wix component ID
  enabled: Boolean,         // Banner enabled/disabled
  bannerText: String,       // Banner message (max 200 chars)
  backgroundColor: String,  // Hex color
  textColor: String,        // Hex color
  position: String,         // 'top' | 'bottom'
  plan: String,             // 'free' | 'light' | 'business' | 'business_pro'
  showCloseButton: Boolean, // Business Pro only
  autoHideSeconds: Number,  // Business Pro only (0-60)
  isClosed: Boolean,        // User closed the banner
  createdAt: Date,          // Auto-generated
  updatedAt: Date           // Auto-generated
}
```

## Plan-Based Feature Restrictions

The model enforces plan restrictions via pre-save hooks:

### Free & Light Plans
- ❌ Custom colors (forced to default `#2563eb`)
- ❌ Position control (forced to `top`)
- ❌ Close button
- ❌ Auto-hide

### Business Plan
- ✅ Custom colors
- ✅ Position control (top/bottom)
- ❌ Close button
- ❌ Auto-hide

### Business Pro Plan
- ✅ Custom colors
- ✅ Position control
- ✅ Close button
- ✅ Auto-hide timer

## Development

### Run with Auto-Reload

```bash
npm run dev
```

Uses `nodemon` to automatically restart on file changes.

### Testing Endpoints

Using curl:

```bash
# Get settings
curl http://localhost:8001/api/banner-settings

# Save settings
curl -X POST http://localhost:8001/api/banner-settings \
  -H "Content-Type: application/json" \
  -H "X-Tenant-ID: test-tenant" \
  -d '{
    "enabled": true,
    "bannerText": "Test message",
    "backgroundColor": "#ff6b6b",
    "textColor": "#ffffff",
    "plan": "business_pro",
    "showCloseButton": true
  }'

# Update plan
curl -X PUT http://localhost:8001/api/banner-settings/plan \
  -H "Content-Type: application/json" \
  -d '{
    "instanceId": "test-instance",
    "plan": "business_pro"
  }'
```

## Database Connection

This backend shares the MongoDB database with `yoga-saas-platform-backend`:

- **Database**: `yoga_saas` (same)
- **Collection**: `bannersettings` (different)
- **Port**: Default MongoDB port 27017

Both backends can run simultaneously on different ports:
- Yoga backend: `http://localhost:8000`
- Banner backend: `http://localhost:8001`

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/production) | development |
| `PORT` | Server port | 8001 |
| `MONGODB_URI` | MongoDB connection string | mongodb://localhost:27017/yoga_saas |
| `SKIP_DB` | Skip database connection | false |
| `WIX_APP_ID` | Wix application ID | - |
| `WIX_APP_SECRET` | Wix application secret | - |
| `SKIP_WIX_AUTH` | Skip Wix authentication (dev only) | true |
| `FRONTEND_URL` | Frontend URL for CORS | http://localhost:3000 |
| `WIDGET_URL` | Widget URL for CORS | http://localhost:3001 |
| `SETTINGS_URL` | Settings panel URL for CORS | http://localhost:3002 |

## Security

- **Helmet**: Security headers
- **CORS**: Configurable origin whitelist
- **Rate Limiting**: 100 requests/minute in production
- **Input Validation**: Mongoose schema validation
- **Plan Enforcement**: Pre-save hooks enforce feature restrictions

## Error Handling

The API returns appropriate HTTP status codes:

- `200` - Success
- `400` - Bad Request (validation errors)
- `404` - Not Found
- `500` - Internal Server Error
- `503` - Service Unavailable (database down)

Error response format:
```json
{
  "error": "Error type",
  "message": "Detailed error message",
  "details": []  // Optional validation details
}
```

## Production Deployment

1. Set environment variables in production:
   ```env
   NODE_ENV=production
   SKIP_DB=false
   SKIP_WIX_AUTH=false
   MONGODB_URI=your-production-mongodb-uri
   WIX_APP_ID=your-real-app-id
   WIX_APP_SECRET=your-real-app-secret
   ```

2. Start server:
   ```bash
   npm start
   ```

3. Use a process manager (PM2, Docker, etc.):
   ```bash
   pm2 start server.js --name banner-backend
   ```

## License

MIT License - See LICENSE file for details
# banner-backend
