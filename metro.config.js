const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite web (wa-sqlite.wasm)
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

// expo-sqlite sync APIs on web need SharedArrayBuffer, which requires COOP/COEP.
// Metro/Expo `enhanceMiddleware` receives the existing stack, then returns connect middleware.
config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware) => {
    return (req, res, next) => {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
      return metroMiddleware(req, res, next);
    };
  },
};

module.exports = config;
