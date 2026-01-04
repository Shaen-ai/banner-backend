const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { attachTenantInfo } = require('./middleware/tenantMiddleware');
const { optionalWixAuth } = require('./middleware/wixAuth');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8001;

console.log('🚀 Starting Site Notice Banner Backend...');
console.log('📍 Environment:', process.env.NODE_ENV || 'development');

// Trust proxy - required for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration - Allow all origins for widget embedding
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, Postman)
    if (!origin) return callback(null, true);

    // List of allowed origins
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://localhost:8080',
      'http://localhost:5000',
      process.env.FRONTEND_URL,
      process.env.WIDGET_URL,
      process.env.SETTINGS_URL
    ].filter(Boolean);

    // Check if origin matches allowed patterns
    if (allowedOrigins.includes(origin) ||
        /\.wixsite\.com$/.test(origin) ||
        /\.editorx\.io$/.test(origin) ||
        /\.wix\.com$/.test(origin) ||
        /\.netlify\.app$/.test(origin) ||
        /\.vercel\.app$/.test(origin)) {
      callback(null, true);
    } else {
      // For widget embedding, allow all origins but log them
      console.log('CORS request from origin:', origin);
      callback(null, true); // Allow all for widget embedding
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Tenant-ID',
    'X-Wix-Instance',
    'X-Wix-Comp-Id'
  ]
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: process.env.NODE_ENV === 'production' ? 100 : 10000,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting in development
    if (process.env.NODE_ENV !== 'production') {
      return true;
    }
    return false;
  }
});
app.use('/api', limiter);

// Body parsing middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Tenant isolation middleware
app.use(attachTenantInfo);

// Database connection
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/yoga_saas';
  const skipDB = process.env.SKIP_DB === 'true';

  if (skipDB) {
    console.log('⚠️  SKIP_DB=true - Running without database (not for production!)');
    return;
  }

  try {
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ MongoDB connected successfully');
    console.log('📦 Database:', mongoose.connection.name);
    console.log('🗃️  Collection: bannersettings');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    if (process.env.NODE_ENV === 'production') {
      console.error('FATAL: Database required in production. Exiting...');
      process.exit(1);
    } else {
      console.log('⚠️  Running without database in development mode');
    }
  }
};

// Connect to database
connectDB();

// Routes
app.use('/api/banner-settings', optionalWixAuth, require('./routes/bannerSettings'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'site-notice-banner-backend',
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    version: '1.0.0'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Site Notice Banner Backend API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      bannerSettings: {
        get: 'GET /api/banner-settings',
        post: 'POST /api/banner-settings',
        updatePlan: 'PUT /api/banner-settings/plan'
      }
    },
    documentation: {
      getSettings: {
        method: 'GET',
        path: '/api/banner-settings',
        headers: {
          'X-Tenant-ID': 'optional - tenant identifier',
          'X-Wix-Instance': 'optional - Wix instance ID',
          'X-Wix-Comp-Id': 'optional - Wix component ID'
        },
        response: {
          enabled: 'boolean',
          bannerText: 'string',
          backgroundColor: 'string',
          textColor: 'string',
          position: 'top | bottom',
          plan: 'free | light | business | business_pro',
          showCloseButton: 'boolean',
          autoHideSeconds: 'number'
        }
      },
      saveSettings: {
        method: 'POST',
        path: '/api/banner-settings',
        headers: {
          'X-Tenant-ID': 'optional - tenant identifier'
        },
        body: {
          enabled: 'boolean',
          bannerText: 'string (max 200 chars)',
          backgroundColor: 'string (hex color)',
          textColor: 'string (hex color)',
          position: 'top | bottom',
          plan: 'free | light | business | business_pro',
          showCloseButton: 'boolean (Business Pro only)',
          autoHideSeconds: 'number (Business Pro only, 0-60)'
        }
      }
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
    availableEndpoints: [
      'GET /health',
      'GET /api/banner-settings',
      'POST /api/banner-settings',
      'PUT /api/banner-settings/plan'
    ]
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// Start server
app.listen(PORT, () => {
  console.log('');
  console.log('🎉 ================================================');
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}`);
  console.log(`🏥 Health: http://localhost:${PORT}/health`);
  console.log(`📖 Endpoints: http://localhost:${PORT}/`);
  console.log('🎉 ================================================');
  console.log('');
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});
