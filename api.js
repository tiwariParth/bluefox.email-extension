// API Configuration
const BASE_URL = 'http://localhost:3000'; // TODO: Replace with your actual API URL
// For local development: const BASE_URL = 'http://localhost:3000';

// API Functions matching your backend connector
async function checkMx({ domain, captchaProbe, captchaText }) {
  const body = {
    domain: domain.trim(),
    captchaProbe,
    captchaText: captchaText ? captchaText.trim() : ''
  };

  const response = await fetch(`${BASE_URL}/v1/analyze-mx`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const json = await response.json();

  if (!response.ok) {
    const error = new Error(json.error?.message || json.message || 'API error');
    error.status = response.status;
    throw error;
  }

  return json;
}

async function checkSpf({ domain, captchaProbe, captchaText, testIp }) {
  const body = {
    domain: domain.trim(),
    captchaProbe,
    captchaText: captchaText ? captchaText.trim() : ''
  };

  if (testIp) {
    body.testIp = testIp.trim();
  }

  const response = await fetch(`${BASE_URL}/v1/analyze-spf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const json = await response.json();

  if (!response.ok) {
    const error = new Error(json.error?.message || json.message || 'API error');
    error.status = response.status;
    throw error;
  }

  return json;
}

async function checkDmarc({ domain, captchaProbe, captchaText }) {
  const body = {
    domain: domain.trim(),
    captchaProbe,
    captchaText: captchaText ? captchaText.trim() : ''
  };

  const response = await fetch(`${BASE_URL}/v1/analyze-dmarc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const json = await response.json();

  if (!response.ok) {
    const error = new Error(json.error?.message || json.message || 'API error');
    error.status = response.status;
    throw error;
  }

  return json;
}

async function checkDkim({ domain, selector, captchaProbe, captchaText }) {
  const body = {
    domain: domain.trim(),
    selector: selector ? selector.trim() : 'default',
    captchaProbe,
    captchaText: captchaText ? captchaText.trim() : ''
  };

  const response = await fetch(`${BASE_URL}/v1/analyze-dkim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const json = await response.json();

  if (!response.ok) {
    const error = new Error(json.error?.message || json.message || 'API error');
    error.status = response.status;
    throw error;
  }

  return json;
}

async function generateCaptcha() {
  const response = await fetch(`${BASE_URL}/v1/captcha/generate`);

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const json = await response.json();

  if (!json.result?.captcha) {
    throw new Error('Invalid captcha response');
  }

  return json.result.captcha;
}
