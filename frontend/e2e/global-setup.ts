import { request } from '@playwright/test';
import { E2E_API_BASE_URL } from './test-config';

const STARTUP_TIMEOUT_MS = 180_000;
const RETRY_DELAY_MS = 2_000;
const EXPECTED_STATUSES = [200, 400, 401];

export default async function globalSetup(): Promise<void> {
  const api = await request.newContext({
    ignoreHTTPSErrors: true,
    timeout: 5_000,
  });
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  let lastCheck = 'No health check completed.';

  try {
    while (Date.now() < deadline) {
      const checks = await Promise.allSettled([
        api.get(`${E2E_API_BASE_URL}/products`),
        api.post(`${E2E_API_BASE_URL}/auth/register`, { data: {} }),
        api.get(`${E2E_API_BASE_URL}/address`),
      ]);
      const checkNames = ['products', 'registration', 'addresses'];
      lastCheck = checks
        .map((check, index) => {
          if (check.status === 'fulfilled') {
            return `${checkNames[index]}=${check.value.status()}`;
          }
          const reason = check.reason;
          return `${checkNames[index]}=${reason instanceof Error ? reason.message : String(reason)}`;
        })
        .join('; ');

      if (
        checks.every(
          (check, index) =>
            check.status === 'fulfilled' && check.value.status() === EXPECTED_STATUSES[index],
        )
      ) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }

    throw new Error(
      `Backend readiness check for ${E2E_API_BASE_URL} did not pass after ` +
        `${STARTUP_TIMEOUT_MS / 1_000} seconds. Last check: ${lastCheck}`,
    );
  } finally {
    await api.dispose();
  }
}
