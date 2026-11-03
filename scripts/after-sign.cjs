'use strict';

// Windows changes the executable during packaging; sign after that step and before artifacts are made.
const {signPackage} = require('./drm-tools.cjs');

module.exports = async function afterSign(context) {
  if (context.electronPlatformName !== 'win32') throw new Error('DRM package signing currently supports Windows only.');
  try {
    await signPackage(context.appOutDir);
  } catch (error) {
    throw new Error(`DRM package signing failed. Run npm run drm:setup to authenticate, then rebuild. ${error.message}`);
  }
};
