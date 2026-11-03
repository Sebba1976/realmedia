'use strict';

// Wait for the official Widevine updater, with a deadline so Home remains available after network failures.
async function prepareDrm(components, timeoutMs = 30000) {
  if (!components?.whenReady) return {ready: false, error: null};
  let timer;
  try {
    await Promise.race([
      components.whenReady([components.WIDEVINE_CDM_ID]),
      new Promise((_, reject) => {timer = setTimeout(() => reject(new Error('Widevine installation timed out. Check your connection and restart the launcher.')), timeoutMs);})
    ]);
    const status = components.status()[components.WIDEVINE_CDM_ID];
    if (!status?.version) throw new Error('Widevine has no installed version. Restart the launcher to retry.');
    return {ready: true, error: null, version: status.version};
  } catch (error) {
    return {ready: false, error: String(error.message || error)};
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {prepareDrm};
