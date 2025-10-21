// Captcha state management
let captchaState = {
  probe: null,
  image: null,
  expires: 0,
  solvedUntil: 0
};

const CAPTCHA_STORAGE_KEY = 'bluefox_captcha_state';
const CAPTCHA_SOLVE_DURATION = 300; // 5 minutes in seconds

function now() {
  return Math.floor(Date.now() / 1000);
}

function isProbeExpired() {
  return !captchaState.probe || now() > captchaState.expires;
}

function isSolved() {
  return captchaState.solvedUntil > now() && !isProbeExpired();
}

function shouldShowCaptcha() {
  return !isSolved() || isProbeExpired() || !captchaState.probe || !captchaState.image;
}

// Load captcha state from chrome.storage
async function loadCaptchaFromStorage() {
  try {
    const result = await chrome.storage.local.get(CAPTCHA_STORAGE_KEY);
    if (result[CAPTCHA_STORAGE_KEY]) {
      captchaState = result[CAPTCHA_STORAGE_KEY];
    }
  } catch (err) {
    console.error('Failed to load captcha from storage:', err);
  }
}

// Save captcha state to chrome.storage
async function saveCaptchaToStorage() {
  try {
    await chrome.storage.local.set({ [CAPTCHA_STORAGE_KEY]: captchaState });
  } catch (err) {
    console.error('Failed to save captcha to storage:', err);
  }
}

// Load new captcha
async function loadNewCaptcha() {
  try {
    const captchaData = await generateCaptcha();
    
    captchaState.probe = captchaData.probe;
    captchaState.image = captchaData.image;
    captchaState.expires = captchaData.expires;
    captchaState.solvedUntil = 0;
    
    await saveCaptchaToStorage();
    
    return captchaState;
  } catch (err) {
    console.error('Failed to load captcha:', err);
    throw err;
  }
}

// Mark captcha as solved
async function markCaptchaSolved() {
  if (!isProbeExpired()) {
    captchaState.solvedUntil = Math.min(
      captchaState.expires,
      now() + CAPTCHA_SOLVE_DURATION
    );
    await saveCaptchaToStorage();
  }
  return captchaState;
}

// Clear captcha
async function clearCaptcha() {
  captchaState = {
    probe: null,
    image: null,
    expires: 0,
    solvedUntil: 0
  };
  await saveCaptchaToStorage();
  return captchaState;
}

// Refresh captcha
async function refreshCaptcha() {
  await clearCaptcha();
  return await loadNewCaptcha();
}

// Get current captcha state
function getCaptchaState() {
  return {
    probe: captchaState.probe,
    shouldShow: shouldShowCaptcha(),
    image: captchaState.image,
    isSolved: isSolved(),
    isExpired: isProbeExpired()
  };
}
