/**
 * Tenant Middleware
 * Extracts tenant information from request headers/params
 * Ensures proper tenant isolation
 */

/**
 * Attach tenant information to request object
 * Tenant key can come from:
 * 1. X-Tenant-ID header
 * 2. Query parameter (tenantKey)
 * 3. Wix instance ID (X-Wix-Instance header)
 * 4. Default to 'default'
 */
const attachTenantInfo = (req, res, next) => {
  // Try to get tenant key from various sources
  const tenantKey =
    req.headers['x-tenant-id'] ||
    req.query.tenantKey ||
    req.headers['x-wix-instance'] ||
    'default';

  // Attach to request object
  req.tenantKey = tenantKey;

  // Also extract Wix-specific headers if present
  req.wixInstance = req.headers['x-wix-instance'] || null;
  req.wixCompId = req.headers['x-wix-comp-id'] || null;

  console.log('Tenant middleware - tenantKey:', tenantKey, 'instance:', req.wixInstance);

  next();
};

module.exports = {
  attachTenantInfo
};
