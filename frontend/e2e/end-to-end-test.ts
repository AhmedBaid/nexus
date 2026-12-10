import { expect, test, type Page } from '@playwright/test';
import { E2E_API_BASE_URL } from './test-config';

type UserRole = 'CLIENT' | 'SELLER';

interface TestUser {
  name: string;
  email: string;
  role: UserRole;
  password: string;
}

interface RegisteredUser extends TestUser {
  id: string;
  token: string;
}

interface TestProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  category: string;
  userId: string;
  imageUrls: string[];
}

interface TestAddress {
  id: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  postalCode: number;
  country: string;
}

interface TestOrder {
  id: string;
  orderGroupId: string;
  userId: string;
  sellerId: string;
  totalPrice: number;
  status: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    price: number;
  }>;
}

function uniqueSuffix(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function uniqueUser(role: UserRole): TestUser {
  const suffix = uniqueSuffix();
  return {
    name: `E2E ${role} ${suffix.slice(0, 8)}`,
    email: `e2e-${suffix}@example.com`,
    role,
    password: 'e2e-password-123',
  };
}

async function backendRequest(
  page: Page,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  token?: string,
  data?: object,
) {
  const response = await page.context().request.fetch(`${E2E_API_BASE_URL}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    data,
  });
  if (!response.ok()) {
    throw new Error(`${method} ${path} failed (${response.status()}): ${await response.text()}`);
  }
  return response;
}

async function registerBackendUser(page: Page, role: UserRole): Promise<RegisteredUser> {
  const user = uniqueUser(role);
  const response = await backendRequest(page, 'POST', '/auth/register', undefined, user);
  const registeredUser = await response.json();
  if (typeof registeredUser.id !== 'string' || typeof registeredUser.token !== 'string') {
    throw new Error('Backend registration response did not contain a user ID and token.');
  }
  return { ...user, id: registeredUser.id, token: registeredUser.token };
}

async function useBackendSession(page: Page, user: RegisteredUser): Promise<void> {
  await page.addInitScript((token) => localStorage.setItem('token', token), user.token);
}

async function createProduct(
  page: Page,
  sellerToken: string,
  label: string,
  price = 250,
): Promise<TestProduct> {
  const suffix = uniqueSuffix();
  const product = {
    name: `E2E ${label} ${suffix}`,
    description: `Test product ${suffix}`,
    price,
    quantity: 25,
    category: 'Electronics',
  };
  const response = await backendRequest(page, 'POST', '/products', sellerToken, product);
  const savedProduct = await response.json();
  if (typeof savedProduct.id !== 'string' || typeof savedProduct.userId !== 'string') {
    throw new Error('Backend product response did not contain a product ID and seller ID.');
  }
  return {
    id: savedProduct.id,
    ...product,
    userId: savedProduct.userId,
    imageUrls: savedProduct.imageUrls ?? [],
  };
}

function uniqueAddress(): Omit<TestAddress, 'id'> {
  const suffix = uniqueSuffix().slice(0, 8);
  return {
    fullName: `E2E ${suffix}`,
    phone: `+2126${Math.floor(1_000_000 + Math.random() * 8_999_999)}`,
    street: `E2E Street ${suffix}`,
    city: `City-${suffix}`,
    postalCode: Math.floor(10_000 + Math.random() * 89_999),
    country: 'Morocco',
  };
}

async function createAddress(
  page: Page,
  clientToken: string,
  address: Omit<TestAddress, 'id'>,
): Promise<TestAddress> {
  const response = await backendRequest(page, 'POST', '/address/add', clientToken, address);
  const savedAddress = await response.json();
  if (typeof savedAddress.id !== 'string') {
    throw new Error('Backend address response did not contain an address ID.');
  }
  return { ...address, id: savedAddress.id };
}

async function addProductToCart(page: Page, clientToken: string, productId: string): Promise<void> {
  await backendRequest(page, 'POST', `/cart/add/item/${productId}`, clientToken);
}

async function placeBackendOrder(
  page: Page,
  clientToken: string,
  addressId: string,
  product: TestProduct,
): Promise<TestOrder[]> {
  const response = await backendRequest(page, 'POST', '/order/create', clientToken, {
    addressId,
    selectedItems: [{
      productId: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
    }],
  });
  const orders: TestOrder[] = await response.json();
  if (orders.length === 0) {
    throw new Error('Backend order response did not contain any orders.');
  }
  return orders;
}

test('customers can register as clients through the real API', async ({ page }) => {
  const user = uniqueUser('CLIENT');

  await page.goto('/auth/register');
  await page.getByLabel('Full Name').fill(user.name);
  await page.getByLabel('Enter your email').fill(user.email);
  await page.getByRole('button', { name: user.role, exact: true }).click();
  const passwordInput = page.getByLabel('Create Password');
  await passwordInput.fill(user.password);

  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();

  const registerResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/auth/register') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  const registerResponse = await registerResponsePromise;

  expect(registerResponse.status()).toBe(200);
  const registeredUser = await registerResponse.json();
  expect(registeredUser).toEqual(expect.objectContaining({
    name: user.name,
    email: user.email,
    role: user.role,
    token: expect.any(String),
  }));
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Find Your Sole Mate With Us' })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('token'))).resolves.toBe(registeredUser.token);
  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await expect(page.getByText(user.name)).toBeVisible();
  await expect(page.getByText('CLIENT', { exact: true })).toBeVisible();
});

test('customers can log in through the real API and toggle their password', async ({ page }) => {
  const user = await registerBackendUser(page, 'CLIENT');

  await page.goto('/auth/login');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page.getByText('Email is required.')).toBeVisible();
  await expect(page.getByText('Password is required.')).toBeVisible();

  await page.getByLabel('Enter your email').fill(user.email);
  const passwordInput = page.getByLabel('Enter your Password');
  await passwordInput.fill(user.password);
  const passwordToggle = page.locator('form button[type="button"]');
  await passwordToggle.click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await passwordToggle.click();

  const loginResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/auth/login') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status()).toBe(200);
  const loggedInUser = await loginResponse.json();
  expect(loggedInUser).toEqual(expect.objectContaining({
    email: user.email,
    role: user.role,
    token: expect.any(String),
  }));
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await expect(page.getByText(user.name)).toBeVisible();
  await page.getByRole('button', { name: 'Close menu' }).click();

  const themeToggle = page.locator('header button[title="Toggle colour theme"]');
  const initialTheme = await themeToggle.getAttribute('aria-pressed');
  await themeToggle.click();
  await expect(themeToggle).toHaveAttribute(
    'aria-pressed',
    initialTheme === 'true' ? 'false' : 'true',
  );
  await themeToggle.click();

  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Register', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0);
});

test('customers can search, filter, and sort products', async ({ page }) => {
  const seller = await registerBackendUser(page, 'SELLER');
  const testProduct = await createProduct(page, seller.token, 'Wireless Keyboard');
  const searchTerm = testProduct.name.slice(-10);
  let latestProductsQuery: URL | undefined;

  page.on('request', (request) => {
    const requestUrl = new URL(request.url());
    if (requestUrl.pathname === '/api/products' && request.method() === 'GET') {
      latestProductsQuery = requestUrl;
    }
  });

  await page.goto('/products');
  await expect(page.getByRole('heading', { name: testProduct.name })).toBeVisible();

  await page.getByLabel('Search products by name').fill(searchTerm);
  await page.getByRole('button', { name: 'Electronics', exact: true }).click();

  const maximumPrice = page.getByLabel('Maximum price');
  await maximumPrice.focus();
  await maximumPrice.press('Home');
  for (let step = 0; step < 5; step++) {
    await maximumPrice.press('ArrowRight');
  }

  const minimumPrice = page.getByLabel('Minimum price');
  await minimumPrice.focus();
  await minimumPrice.press('ArrowRight');

  await expect(minimumPrice).toHaveValue('100');
  await expect(maximumPrice).toHaveValue('500');

  await page.getByRole('button', { name: /Search/ }).click();
  await expect.poll(() => latestProductsQuery?.searchParams.get('name')).toBe(searchTerm);

  await page.getByLabel('Sort by').selectOption('price,asc');
  await expect.poll(() => latestProductsQuery?.searchParams.get('sort')).toBe('price,asc');

  expect(latestProductsQuery?.pathname).toBe('/api/products');
  expect(latestProductsQuery?.searchParams.get('page')).toBe('0');
  expect(latestProductsQuery?.searchParams.get('category')).toBe('Electronics');
  expect(latestProductsQuery?.searchParams.get('minPrice')).toBe('100');
  expect(latestProductsQuery?.searchParams.get('maxPrice')).toBe('500');
});

test('customers can add products to the cart and complete checkout', async ({ page }) => {
  const client = await registerBackendUser(page, 'CLIENT');
  const seller = await registerBackendUser(page, 'SELLER');
  const testProduct = await createProduct(page, seller.token, 'Checkout Keyboard');
  const address = uniqueAddress();
  await useBackendSession(page, client);

  await page.goto('/products');
  await expect(page.getByRole('heading', { name: testProduct.name })).toBeVisible();
  const productCard = page
    .locator('.product-card')
    .filter({ has: page.getByRole('heading', { name: testProduct.name }) });
  const addToCartResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/cart/add/item/${testProduct.id}`)
      && response.request().method() === 'POST',
  );
  await productCard.getByRole('button', { name: 'Add to Cart' }).click();
  const addToCartResponse = await addToCartResponsePromise;
  expect(addToCartResponse.status()).toBe(201);

  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await page.getByRole('link', { name: 'My Cart' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();

  const quantity = page.getByRole('group', { name: 'Quantity' }).locator('output');
  await expect(quantity).toHaveText('1');
  await page.getByRole('button', { name: 'Increase' }).click();
  await expect(quantity).toHaveText('2');
  await expect(page.locator('.total strong')).toHaveText(`${testProduct.price * 2} MAD`);
  await page.getByRole('button', { name: 'Decrease' }).click();
  await expect(quantity).toHaveText('1');

  const selectItem = page.getByLabel(`Select ${testProduct.name}`);
  await selectItem.uncheck();
  await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  await selectItem.check();

  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Where should we deliver?' })).toBeVisible();
  await page.getByRole('button', { name: 'Add address' }).click();

  const addressDialog = page.getByRole('dialog', { name: 'Add address' });
  await addressDialog.getByLabel('Full name').fill(address.fullName);
  await addressDialog.getByLabel('Phone number').fill(address.phone);
  await addressDialog.getByLabel('Street address').fill(address.street);
  await addressDialog.getByLabel('City').fill(address.city);
  await addressDialog.getByLabel('Postal code').fill(String(address.postalCode));
  await addressDialog.getByLabel('Country').fill(address.country);
  const addressResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/address/add') && response.request().method() === 'POST',
  );
  await addressDialog.getByRole('button', { name: 'Add address', exact: true }).click();
  const addressResponse = await addressResponsePromise;
  expect(addressResponse.status()).toBe(200);
  const savedAddress = await addressResponse.json();

  await expect(page.getByRole('button', { name: 'Selected' })).toBeVisible();
  expect(savedAddress).toEqual(expect.objectContaining({
    ...address,
    id: expect.any(String),
    userId: client.id,
  }));
  const orderAddress: TestAddress = { ...address, id: savedAddress.id };

  await page.getByRole('button', { name: 'Review order' }).click();
  await expect(page.getByRole('heading', { name: 'Review your order' })).toBeVisible();
  await expect(
    page.getByText(
      `${orderAddress.street}, ${orderAddress.city}, ${orderAddress.postalCode}, ${orderAddress.country}`,
    ),
  ).toBeVisible();
  await expect(page.getByText('Order total')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  const orderResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/order/create') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Place order' }).click();
  const orderResponse = await orderResponsePromise;

  await expect(page.locator('.order-success')).toContainText('Order placed successfully');
  expect(orderResponse.status()).toBe(200);
  const placedOrders = await orderResponse.json();
  expect(placedOrders).toEqual([
    expect.objectContaining({
      userId: client.id,
      items: [expect.objectContaining({ productId: testProduct.id, quantity: 1 })],
    }),
  ]);
  const order = placedOrders[0];
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();

  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await page.getByRole('link', { name: 'Order tracking' }).click();
  await expect(page.getByText(`Order group #${order.orderGroupId.slice(0, 8)}`)).toBeVisible();
  await page.getByRole('link', { name: 'Track order' }).click();
  await expect(page.getByRole('heading', { name: `Order #${order.id.slice(0, 8)}` })).toBeVisible();
  await expect(page.getByText('Order received')).toBeVisible();
  await expect(page.getByRole('heading', { name: testProduct.name })).toBeVisible();
});

test('customers can refresh, select, remove, and clear cart items', async ({ page }) => {
  const client = await registerBackendUser(page, 'CLIENT');
  const seller = await registerBackendUser(page, 'SELLER');
  const firstProduct = await createProduct(page, seller.token, 'Cart Keyboard');
  const secondProduct = await createProduct(page, seller.token, 'Cart Shoes', 500);
  await addProductToCart(page, client.token, firstProduct.id);
  await addProductToCart(page, client.token, secondProduct.id);
  await useBackendSession(page, client);
  let cartLoads = 0;

  page.on('response', (response) => {
    const requestUrl = new URL(response.url());
    if (requestUrl.pathname === '/api/cart/my-cart' && response.request().method() === 'GET') {
      cartLoads++;
    }
  });

  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
  await page.getByTitle('Refresh cart').click();
  await expect.poll(() => cartLoads).toBe(2);

  const selectAll = page.getByLabel('Select all items');
  await expect(selectAll).toBeChecked();
  await selectAll.uncheck();
  await expect(page.locator('.total strong')).toHaveText('0 MAD');
  await selectAll.check();

  const firstItem = page
    .locator('.item')
    .filter({ has: page.getByRole('heading', { name: firstProduct.name }) });
  await firstItem.locator('button[title="remove"]').click();
  await expect(page.getByRole('heading', { name: firstProduct.name })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: secondProduct.name })).toBeVisible();

  await page.getByRole('button', { name: 'Clear cart' }).click();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});

test('customers can manage saved addresses', async ({ page }) => {
  const client = await registerBackendUser(page, 'CLIENT');
  const address = await createAddress(page, client.token, uniqueAddress());
  const updatedCity = `Updated-${uniqueSuffix().slice(0, 8)}`;
  await useBackendSession(page, client);
  let addressLoads = 0;

  page.on('response', (response) => {
    const requestUrl = new URL(response.url());
    if (requestUrl.pathname === '/api/address' && response.request().method() === 'GET') {
      addressLoads++;
    }
  });

  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Saved addresses' })).toBeVisible();
  await page.getByRole('button', { name: 'View address details' }).click();
  await expect(page.getByText(address.street)).toBeVisible();
  await page.getByRole('button', { name: 'Close address details' }).click();

  await page.getByRole('button', { name: 'Edit address' }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit address' });
  await editDialog.getByLabel('City').fill(updatedCity);
  const updateResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/address/${address.id}`) && response.request().method() === 'PUT',
  );
  await editDialog.getByRole('button', { name: 'Save changes' }).click();
  const updateResponse = await updateResponsePromise;
  expect(updateResponse.status()).toBe(200);
  const updatedAddress = await updateResponse.json();
  await expect(editDialog).toBeHidden();
  expect(updatedAddress).toEqual(expect.objectContaining({ ...address, city: updatedCity }));

  await page.getByRole('button', { name: 'View address details' }).click();
  await expect(page.getByText(updatedCity)).toBeVisible();
  await page.getByRole('button', { name: 'Close address details' }).click();
  await page.getByRole('button', { name: 'Delete address' }).click();

  const deleteDialog = page.getByRole('dialog', { name: 'Delete this address?' });
  const deleteResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/address/${address.id}`) && response.request().method() === 'DELETE',
  );
  await deleteDialog.getByRole('button', { name: 'Delete address', exact: true }).click();
  const deleteResponse = await deleteResponsePromise;
  expect(deleteResponse.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'No saved addresses yet' })).toBeVisible();

  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect.poll(() => addressLoads).toBeGreaterThanOrEqual(2);
});

test('customers can track, cancel, and reorder purchases and view analytics', async ({ page }) => {
  const client = await registerBackendUser(page, 'CLIENT');
  const seller = await registerBackendUser(page, 'SELLER');
  const testProduct = await createProduct(page, seller.token, 'Order Tracking Keyboard');
  const address = await createAddress(page, client.token, uniqueAddress());
  await addProductToCart(page, client.token, testProduct.id);
  const [pendingOrder] = await placeBackendOrder(page, client.token, address.id, testProduct);
  await useBackendSession(page, client);
  let orderLoads = 0;
  let analyticsLoads = 0;

  page.on('response', (response) => {
    const requestUrl = new URL(response.url());
    if (requestUrl.pathname === '/api/order/client' && response.request().method() === 'GET') {
      orderLoads++;
    }
    if (requestUrl.pathname === '/api/analytics/client' && response.request().method() === 'GET') {
      analyticsLoads++;
    }
  });

  await page.goto('/order-tracking');
  await expect(page.getByText(`Order group #${pendingOrder.orderGroupId.slice(0, 8)}`)).toBeVisible();
  await page.getByRole('button', { name: 'View order summary' }).click();
  const summaryDialog = page.getByRole('dialog', { name: /Order #/ });
  await expect(summaryDialog).toContainText(`${testProduct.price} MAD`);
  await summaryDialog.getByRole('button', { name: 'Close order summary' }).click();

  await page.getByRole('button', { name: /Shipping address/ }).click();
  await expect(page.getByText(address.street)).toBeVisible();
  await page.locator('.shipping-address-dialog button.order-dialog-close').click();

  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect.poll(() => orderLoads).toBeGreaterThanOrEqual(2);
  const cancelResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/order/client/${pendingOrder.orderGroupId}/cancel`)
      && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Cancel order' }).click();
  const cancelResponse = await cancelResponsePromise;
  expect(cancelResponse.status()).toBe(200);
  await expect(page.locator('.sub-order small')).toContainText('CANCELLED');

  const redoResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/order/create') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Redo order' }).click();
  const redoResponse = await redoResponsePromise;
  expect(redoResponse.status()).toBe(200);
  const reorderedOrders: TestOrder[] = await redoResponse.json();
  const reorderedOrder = reorderedOrders[0];
  expect(reorderedOrder.items[0]).toEqual(expect.objectContaining({
    productId: testProduct.id,
    productName: testProduct.name,
    quantity: 1,
  }));
  await expect(
    page.getByText(`Order group #${reorderedOrder.orderGroupId.slice(0, 8)}`),
  ).toBeVisible();

  await addProductToCart(page, client.token, testProduct.id);
  const [deliveredOrder] = await placeBackendOrder(page, client.token, address.id, testProduct);
  for (let step = 0; step < 3; step++) {
    await backendRequest(
      page,
      'POST',
      `/order/seller/${deliveredOrder.id}/status`,
      seller.token,
    );
  }

  await page.getByRole('tab', { name: 'Customer analytics' }).click();
  await expect(page.getByText('Total spent')).toBeVisible();
  await expect(page.getByText(testProduct.name)).toBeVisible();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect.poll(() => analyticsLoads).toBeGreaterThanOrEqual(2);
});
