import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import app from '../app.js';
import Chain from '../models/Chain.js';
import Cart from '../models/Cart.js';
import Price from '../models/Price.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { createToken } from '../utils/token.js';

test.afterEach(() => mock.restoreAll());

const userId = '507f1f77bcf86cd799439001';
const productId = '507f1f77bcf86cd799439011';
const chainId = '507f191e810c19729de860ea';
const userToken = createToken({ _id: userId, role: 'user' });
const adminToken = createToken({ _id: userId, role: 'admin' });
let server;
let baseUrl;

before(async () => {
  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
});

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function createPopulateQuery(value) {
  const calls = [];
  const query = {
    populate(path) {
      calls.push(path);
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
  return { query, calls };
}

test('public product, price, and chain list routes return model results', async () => {
  const products = [{ _id: productId, name: 'Milk' }];
  const chains = [{ _id: chainId, name: 'Market' }];
  const prices = [{ _id: 'price1', price: 4 }];
  mock.method(Product, 'find', async () => products);
  mock.method(Chain, 'find', async () => chains);
  const { query, calls } = createPopulateQuery(prices);
  mock.method(Price, 'find', () => query);

  const productResponse = await request('/products');
  const priceResponse = await request('/prices');
  const chainResponse = await request('/chains');

  assert.equal(productResponse.status, 200);
  assert.deepEqual(await productResponse.json(), products);
  assert.equal(priceResponse.status, 200);
  assert.deepEqual(await priceResponse.json(), prices);
  assert.deepEqual(calls, ['product', 'chain']);
  assert.equal(chainResponse.status, 200);
  assert.deepEqual(await chainResponse.json(), chains);
});

test('protected write routes enforce authentication, role, and body validation', async () => {
  const protectedRoutes = [
    { path: '/products', body: {} },
    { path: '/prices', body: {} },
    { path: '/chains', body: {} },
  ];

  for (const route of protectedRoutes) {
    const unauthenticated = await request(route.path, { method: 'POST', body: route.body });
    assert.equal(unauthenticated.status, 401, `${route.path} should require authentication`);

    const forbidden = await request(route.path, {
      method: 'POST',
      token: userToken,
      body: route.body,
    });
    assert.equal(forbidden.status, 403, `${route.path} should require an administrator`);

    const invalid = await request(route.path, {
      method: 'POST',
      token: adminToken,
      body: route.body,
    });
    assert.equal(invalid.status, 400, `${route.path} should validate request bodies`);
    const payload = await invalid.json();
    assert.equal(payload.error.message, 'Invalid request data');
  }

  const noCartAuth = await request('/cart');
  assert.equal(noCartAuth.status, 401);

  const invalidCartAdd = await request('/cart', {
    method: 'POST',
    token: userToken,
    body: { productId: 'invalid' },
  });
  assert.equal(invalidCartAdd.status, 400);

  const invalidCartRemove = await request('/cart/item', {
    method: 'DELETE',
    token: userToken,
    body: {},
  });
  assert.equal(invalidCartRemove.status, 400);

  const invalidUserRegistration = await request('/users/register', {
    method: 'POST',
    body: { name: 'A', email: 'invalid', password: '123' },
  });
  assert.equal(invalidUserRegistration.status, 400);

  const invalidUserLogin = await request('/users/login', {
    method: 'POST',
    body: { email: 'invalid' },
  });
  assert.equal(invalidUserLogin.status, 400);
});

test('resource GET routes and cart return centralized not-found responses', async () => {
  mock.method(Product, 'findById', async () => null);
  mock.method(Chain, 'findById', async () => null);
  mock.method(Price, 'findById', () => createPopulateQuery(null).query);
  mock.method(Cart, 'findOne', () => createPopulateQuery(null).query);

  const responses = await Promise.all([
    request('/products/missing'),
    request('/prices/missing'),
    request('/chains/missing'),
    request('/cart', { token: userToken }),
  ]);
  for (const response of responses) {
    assert.equal(response.status, 404);
    const payload = await response.json();
    assert.ok(payload.error.message);
  }
});

test('admin create routes and cart add route return successful HTTP responses', async () => {
  const createdProduct = { _id: productId, barcode: 'ABC123', name: 'Milk' };
  mock.method(Product.prototype, 'save', async () => createdProduct);
  const createdPrice = { _id: 'price1', price: 4 };
  mock.method(Price, 'create', async () => ({
    populate: async () => createdPrice,
  }));
  const createdChain = { _id: chainId, name: 'Market' };
  mock.method(Chain, 'create', async () => createdChain);
  mock.method(Cart, 'findOne', async () => null);
  mock.method(Cart.prototype, 'save', async function () {
    return this;
  });

  const productResponse = await request('/products', {
    method: 'POST',
    token: adminToken,
    body: { barcode: 'ABC123', name: 'Milk' },
  });
  assert.equal(productResponse.status, 201);
  assert.deepEqual(await productResponse.json(), createdProduct);

  const priceResponse = await request('/prices', {
    method: 'POST',
    token: adminToken,
    body: { productId, chain: chainId, price: '4' },
  });
  assert.equal(priceResponse.status, 201);
  assert.deepEqual(await priceResponse.json(), createdPrice);

  const chainResponse = await request('/chains', {
    method: 'POST',
    token: adminToken,
    body: { name: 'Market' },
  });
  assert.equal(chainResponse.status, 201);
  assert.deepEqual(await chainResponse.json(), createdChain);

  const cartResponse = await request('/cart', {
    method: 'POST',
    token: userToken,
    body: { productId, chainId, quantity: 2 },
  });
  assert.equal(cartResponse.status, 200);
  const cart = await cartResponse.json();
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].product, productId);
  assert.equal(cart.items[0].quantity, 2);
});

test('update, patch, delete, cart read, and cart removal routes respond successfully', async () => {
  const updatedProduct = { _id: productId, barcode: 'ABC123', name: 'Updated milk' };
  mock.method(Product, 'findByIdAndUpdate', async () => updatedProduct);
  mock.method(Product, 'findByIdAndDelete', async () => updatedProduct);

  const updatedPrice = { _id: 'price1', price: 5 };
  mock.method(Price, 'findByIdAndUpdate', () => createPopulateQuery(updatedPrice).query);
  mock.method(Price, 'findByIdAndDelete', async () => updatedPrice);

  const updatedChain = { _id: chainId, name: 'Updated market' };
  mock.method(Chain, 'findByIdAndUpdate', async () => updatedChain);
  mock.method(Chain, 'findByIdAndDelete', async () => updatedChain);

  const cart = new Cart({ user: userId, chain: chainId });
  let cartLookupCount = 0;
  mock.method(Cart, 'findOne', () => {
    cartLookupCount += 1;
    if (cartLookupCount === 1) {
      return createPopulateQuery({
        user: userId,
        chain: { _id: chainId, name: 'Market' },
        items: [],
      }).query;
    }
    return Promise.resolve(cart);
  });
  mock.method(Cart.prototype, 'save', async function () {
    return this;
  });

  const productPut = await request(`/products/${productId}`, {
    method: 'PUT',
    token: adminToken,
    body: { barcode: 'ABC123', name: 'Updated milk' },
  });
  const productPatch = await request(`/products/${productId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { name: 'Updated milk' },
  });
  const productDelete = await request(`/products/${productId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(productPut.status, 200);
  assert.equal(productPatch.status, 200);
  assert.equal(productDelete.status, 200);

  const pricePut = await request('/prices/price1', {
    method: 'PUT',
    token: adminToken,
    body: { productId, chain: chainId, price: 5 },
  });
  const pricePatch = await request('/prices/price1', {
    method: 'PATCH',
    token: adminToken,
    body: { price: 5 },
  });
  const priceDelete = await request('/prices/price1', {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(pricePut.status, 200);
  assert.equal(pricePatch.status, 200);
  assert.equal(priceDelete.status, 200);

  const chainPut = await request(`/chains/${chainId}`, {
    method: 'PUT',
    token: adminToken,
    body: { name: 'Updated market' },
  });
  const chainPatch = await request(`/chains/${chainId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { name: 'Updated market' },
  });
  const chainDelete = await request(`/chains/${chainId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(chainPut.status, 200);
  assert.equal(chainPatch.status, 200);
  assert.equal(chainDelete.status, 200);

  const cartGet = await request('/cart', { token: userToken });
  assert.equal(cartGet.status, 200);
  assert.equal((await cartGet.json()).totalPrice, 0);

  const cartDelete = await request('/cart/item', {
    method: 'DELETE',
    token: userToken,
    body: { productId },
  });
  assert.equal(cartDelete.status, 200);
});

test('user registration and login routes support valid credentials', async () => {
  const user = {
    _id: userId,
    name: 'Shira',
    email: 'shira@example.com',
    role: 'user',
    comparePassword: async (password) => password === 'password123',
  };
  let lookupCount = 0;
  mock.method(User, 'findOne', (...args) => {
    lookupCount += 1;
    if (lookupCount === 1) return Promise.resolve(null);
    return {
      select: async () => user,
    };
  });
  mock.method(User, 'create', async () => user);

  const registerResponse = await request('/users/register', {
    method: 'POST',
    body: { name: 'Shira', email: 'Shira@Example.com', password: 'password123' },
  });
  assert.equal(registerResponse.status, 201);
  const registered = await registerResponse.json();
  assert.equal(typeof registered.token, 'string');
  assert.equal(registered.user.email, 'shira@example.com');

  const loginResponse = await request('/users/login', {
    method: 'POST',
    body: { email: 'shira@example.com', password: 'password123' },
  });
  assert.equal(loginResponse.status, 200);
  const loggedIn = await loginResponse.json();
  assert.equal(typeof loggedIn.token, 'string');
  assert.equal(loggedIn.user.id, userId);
});

test('user login, database failures, and unknown routes return expected errors', async () => {
  mock.method(User, 'findOne', () => ({
    select: async () => null,
  }));
  const invalidCredentials = await request('/users/login', {
    method: 'POST',
    body: { email: 'missing@example.com', password: 'password123' },
  });
  assert.equal(invalidCredentials.status, 401);

  mock.restoreAll();
  const databaseError = new Error('Database unavailable');
  mock.method(Product, 'find', async () => {
    throw databaseError;
  });
  const failedList = await request('/products');
  assert.equal(failedList.status, 500);
  assert.equal((await failedList.json()).error.message, 'Database unavailable');

  const unknownRoute = await request('/not-a-route');
  assert.equal(unknownRoute.status, 404);
});
