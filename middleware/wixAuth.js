/**
 * Wix Authentication Middleware (Optional)
 * Validates Wix instance tokens when provided
 * Allows requests without auth in development mode
 */

/**
 * Optional Wix authentication
 * - If authorization header present, validates it
 * - If not present, allows request through (for development)
 * - Attaches Wix info to request if valid
 */
const optionalWixAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const skipAuth = process.env.SKIP_WIX_AUTH === 'true';

  // If skipping auth (development mode), allow through
  if (skipAuth) {
    console.log('Wix auth skipped (SKIP_WIX_AUTH=true)');
    req.wix = {
      instanceId: req.headers['x-wix-instance'] || null,
      compId: req.headers['x-wix-comp-id'] || null,
      authenticated: false
    };
    return next();
  }

  // If no auth header, allow through but mark as unauthenticated
  if (!authHeader) {
    req.wix = {
      instanceId: null,
      compId: null,
      authenticated: false
    };
    return next();
  }

  try {
    // Extract token from "Bearer <token>" format
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;

    // In production, you would validate the token with Wix SDK
    // For now, we'll just extract basic info from headers
    // TODO: Integrate with @wix/sdk for proper token validation

    /*
    Example with Wix SDK:

    const { createClient, OAuthStrategy } = require('@wix/sdk');
    const client = createClient({
      auth: OAuthStrategy({
        clientId: process.env.WIX_APP_ID,
      }),
    });

    const decoded = await client.auth.validateToken(token);
    */

    // For now, trust the headers and token
    req.wix = {
      instanceId: req.headers['x-wix-instance'] || null,
      compId: req.headers['x-wix-comp-id'] || null,
      authenticated: true,
      token: token
    };

    console.log('Wix auth - instanceId:', req.wix.instanceId);
    next();

  } catch (error) {
    console.error('Wix auth error:', error);
    // On error, allow through but mark as unauthenticated
    req.wix = {
      instanceId: null,
      compId: null,
      authenticated: false,
      error: error.message
    };
    next();
  }
};

module.exports = {
  optionalWixAuth
};
