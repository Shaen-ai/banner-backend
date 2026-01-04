const mongoose = require('mongoose');

/**
 * Banner Settings Schema
 * Stores configuration for Site Notice Banner widget
 * Uses same database as yoga-saas-platform but different collection (bannersettings)
 */
const bannerSettingsSchema = new mongoose.Schema({
  // Tenant isolation - links settings to specific Wix site/instance
  tenantKey: {
    type: String,
    required: true,
    unique: true,
    default: 'default',
    index: true
  },

  // Wix instance identification
  instanceId: {
    type: String,
    index: true
  },
  compId: {
    type: String,
    index: true
  },

  // Basic banner settings
  enabled: {
    type: Boolean,
    default: true
  },

  bannerText: {
    type: String,
    default: 'Your important message appears here',
    maxlength: 200
  },

  backgroundColor: {
    type: String,
    default: '#2563eb',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: props => `${props.value} is not a valid hex color!`
    }
  },

  textColor: {
    type: String,
    default: '#ffffff',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: props => `${props.value} is not a valid hex color!`
    }
  },

  position: {
    type: String,
    enum: ['top', 'bottom'],
    default: 'top'
  },

  // Plan-specific features
  plan: {
    type: String,
    enum: ['free', 'light', 'business', 'business_pro'],
    default: 'free',
    index: true
  },

  // Business Pro features
  showCloseButton: {
    type: Boolean,
    default: false
  },

  autoHideSeconds: {
    type: Number,
    default: 0,
    min: 0,
    max: 60
  },

  // User interaction state
  isClosed: {
    type: Boolean,
    default: false
  }

}, {
  timestamps: true,  // Adds createdAt and updatedAt
  collection: 'bannersettings'  // Explicit collection name
});

// Indexes for performance
bannerSettingsSchema.index({ tenantKey: 1, instanceId: 1 });
bannerSettingsSchema.index({ instanceId: 1 });

// Pre-save validation for plan-based features
bannerSettingsSchema.pre('save', function(next) {
  // Enforce plan-based feature restrictions
  if (this.plan === 'free' || this.plan === 'light') {
    // Free and Light can't use custom colors
    this.backgroundColor = '#2563eb';
    this.textColor = '#ffffff';
    // Force top position
    this.position = 'top';
  }

  if (this.plan !== 'business_pro') {
    // Only Business Pro can use close button and auto-hide
    this.showCloseButton = false;
    this.autoHideSeconds = 0;
  }

  next();
});

module.exports = mongoose.model('BannerSettings', bannerSettingsSchema);
