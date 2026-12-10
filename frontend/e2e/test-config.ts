const LOCAL_BACKEND_URL = 'https://localhost:4200/api';

export const E2E_API_BASE_URL = (process.env.BACKEND_URL ?? LOCAL_BACKEND_URL).replace(/\/+$/, '');

const backendPath = new URL(E2E_API_BASE_URL).pathname.replace(/\/+$/, '');

export const E2E_PROXY_CONFIG =
  process.env.BACKEND_PROXY_CONFIG ??
  (backendPath === '/api' ? 'proxy.e2e.conf.json' : 'proxy.e2e.ci.conf.json');
