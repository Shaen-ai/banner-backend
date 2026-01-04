const express = require('express');
const router = express.Router();
const BannerSettings = require('../models/BannerSettings');

/**
 * GET /api/banner-settings
 * Retrieve banner settings for a tenant
 *
 * Query params (optional):
 * - instanceId: Wix instance ID
 * - compId: Wix component ID
 *
 * Headers:
 * - X-Tenant-ID: Tenant identifier (defaults to 'default')
 */
router.get('/', async (req, res) => {
  try {
    const tenantKey = req.headers['x-tenant-id'] || req.query.tenantKey || 'default';
    const instanceId = req.query.instanceId || req.headers['x-wix-instance'];
    const compId = req.query.compId || req.headers['x-wix-comp-id'];

    console.log('GET /banner-settings - Tenant:', tenantKey, 'instanceId:', instanceId, 'compId:', compId);

    // Check database connection
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      console.warn('Database not connected, returning default settings');
      return res.json({
        enabled: true,
        bannerText: 'Your important message appears here',
        backgroundColor: '#2563eb',
        textColor: '#ffffff',
        position: 'top',
        plan: 'free',
        showCloseButton: false,
        autoHideSeconds: 0,
        isClosed: false
      });
    }

    // Try to find settings by tenant key first
    let settings = await BannerSettings.findOne({ tenantKey });

    // If not found and instanceId provided, try by instanceId
    if (!settings && instanceId) {
      settings = await BannerSettings.findOne({ instanceId });
    }

    // If still not found, return default settings (not saved to DB)
    if (!settings) {
      console.log('No settings found for tenant:', tenantKey, '- returning defaults');
      return res.json({
        enabled: true,
        bannerText: 'Your important message appears here',
        backgroundColor: '#2563eb',
        textColor: '#ffffff',
        position: 'top',
        plan: 'free',
        showCloseButton: false,
        autoHideSeconds: 0,
        isClosed: false
      });
    }

    // Return settings from database
    res.json({
      enabled: settings.enabled,
      bannerText: settings.bannerText,
      backgroundColor: settings.backgroundColor,
      textColor: settings.textColor,
      position: settings.position,
      plan: settings.plan,
      showCloseButton: settings.showCloseButton,
      autoHideSeconds: settings.autoHideSeconds,
      isClosed: settings.isClosed,
      updatedAt: settings.updatedAt
    });

  } catch (error) {
    console.error('Error fetching banner settings:', error);
    res.status(500).json({
      error: 'Failed to fetch banner settings',
      message: error.message
    });
  }
});

/**
 * POST /api/banner-settings
 * Save banner settings for a tenant
 *
 * Body:
 * - enabled: boolean
 * - bannerText: string (max 200 chars)
 * - backgroundColor: string (hex color)
 * - textColor: string (hex color)
 * - position: 'top' | 'bottom'
 * - plan: 'free' | 'light' | 'business' | 'business_pro'
 * - showCloseButton: boolean (Business Pro only)
 * - autoHideSeconds: number (Business Pro only, 0-60)
 *
 * Headers:
 * - X-Tenant-ID: Tenant identifier
 * - X-Wix-Instance: Wix instance ID (optional)
 * - X-Wix-Comp-Id: Wix component ID (optional)
 */
router.post('/', async (req, res) => {
  try {
    const tenantKey = req.headers['x-tenant-id'] || req.body.tenantKey || 'default';
    const instanceId = req.body.instanceId || req.headers['x-wix-instance'];
    const compId = req.body.compId || req.headers['x-wix-comp-id'];

    console.log('POST /banner-settings - Tenant:', tenantKey, 'instanceId:', instanceId);

    // Check database connection
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: 'Database not available',
        message: 'Cannot save settings without database connection'
      });
    }

    // Find existing settings or create new
    let settings = await BannerSettings.findOne({ tenantKey });

    if (!settings) {
      console.log('Creating new settings for tenant:', tenantKey);
      settings = new BannerSettings({ tenantKey });
    }

    // Update instanceId and compId if provided
    if (instanceId) {
      settings.instanceId = instanceId;
    }
    if (compId) {
      settings.compId = compId;
    }

    // Update settings fields (with validation)
    if (req.body.enabled !== undefined) {
      settings.enabled = req.body.enabled;
    }

    if (req.body.bannerText !== undefined) {
      // Validate length
      if (req.body.bannerText.length > 200) {
        return res.status(400).json({
          error: 'Banner text too long',
          message: 'Banner text must be 200 characters or less'
        });
      }
      settings.bannerText = req.body.bannerText;
    }

    if (req.body.backgroundColor !== undefined) {
      settings.backgroundColor = req.body.backgroundColor;
    }

    if (req.body.textColor !== undefined) {
      settings.textColor = req.body.textColor;
    }

    if (req.body.position !== undefined) {
      settings.position = req.body.position;
    }

    if (req.body.plan !== undefined) {
      settings.plan = req.body.plan;
    }

    if (req.body.showCloseButton !== undefined) {
      settings.showCloseButton = req.body.showCloseButton;
    }

    if (req.body.autoHideSeconds !== undefined) {
      settings.autoHideSeconds = req.body.autoHideSeconds;
    }

    if (req.body.isClosed !== undefined) {
      settings.isClosed = req.body.isClosed;
    }

    // Save to database (pre-save hook will enforce plan restrictions)
    await settings.save();

    console.log('Settings saved successfully for tenant:', tenantKey);

    // Return saved settings
    res.json({
      success: true,
      settings: {
        enabled: settings.enabled,
        bannerText: settings.bannerText,
        backgroundColor: settings.backgroundColor,
        textColor: settings.textColor,
        position: settings.position,
        plan: settings.plan,
        showCloseButton: settings.showCloseButton,
        autoHideSeconds: settings.autoHideSeconds,
        isClosed: settings.isClosed,
        updatedAt: settings.updatedAt
      }
    });

  } catch (error) {
    console.error('Error saving banner settings:', error);

    // Handle validation errors
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        error: 'Validation failed',
        message: error.message,
        details: Object.keys(error.errors).map(key => ({
          field: key,
          message: error.errors[key].message
        }))
      });
    }

    res.status(500).json({
      error: 'Failed to save banner settings',
      message: error.message
    });
  }
});

/**
 * PUT /api/banner-settings/plan
 * Update plan for a specific instance
 * Used when user upgrades/downgrades plan
 *
 * Body:
 * - instanceId: string (required)
 * - plan: 'free' | 'light' | 'business' | 'business_pro' (required)
 */
router.put('/plan', async (req, res) => {
  try {
    const { instanceId, plan } = req.body;

    console.log('PUT /banner-settings/plan - instanceId:', instanceId, 'plan:', plan);

    // Validate required fields
    if (!instanceId) {
      return res.status(400).json({ error: 'instanceId is required' });
    }

    if (!plan) {
      return res.status(400).json({ error: 'plan is required' });
    }

    // Validate plan value
    const validPlans = ['free', 'light', 'business', 'business_pro'];
    if (!validPlans.includes(plan)) {
      return res.status(400).json({
        error: 'Invalid plan',
        message: `Plan must be one of: ${validPlans.join(', ')}`
      });
    }

    // Check database connection
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not available' });
    }

    // Update all documents with the given instanceId
    const result = await BannerSettings.updateMany(
      { instanceId: instanceId },
      { $set: { plan: plan } }
    );

    console.log('PUT /banner-settings/plan - Updated', result.modifiedCount, 'documents');

    res.json({
      success: true,
      message: `Updated plan to ${plan} for ${result.modifiedCount} document(s)`,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount
    });

  } catch (error) {
    console.error('Error updating plan:', error);
    res.status(500).json({
      error: 'Failed to update plan',
      message: error.message
    });
  }
});

module.exports = router;
