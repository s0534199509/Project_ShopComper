import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import Cart from '../models/Cart.js';
import Price from '../models/Price.js';
import { getCart, addToCart, removeFromCart } from '../controllers/cart.controller.js';

test.afterEach(() => mock.restoreAll());

const userId = '507f1f77bcf86cd799439001';
const productId = '507f1f77bcf86cd799439011';
const otherProductId = '507f1f77bcf86cd799439012';
const chainId = '507f191e810c19729de860ea';

function createMockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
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

function createCart(items = []) {
  return new Cart({ user: userId, chain: chainId, items });
}

test('getCart populates cart references, resolves prices, and calculates total', async () => {
  const product = { _id: productId, name: 'Milk' };
  const otherProduct = { _id: otherProductId, name: 'Bread' };
  const cart = {
    user: userId,
    chain: { _id: chainId, name: 'Market' },
    items: [
      { product, quantity: 2 },
      { product: otherProduct, quantity: 1 },
    ],
  };
  const { query, calls } = createPopulateQuery(cart);
  const findCartMock = mock.method(Cart, 'findOne', () => query);
  const priceFilters = [];
  const findPriceMock = mock.method(Price, 'findOne', async (filter) => {
    priceFilters.push(filter);
    return filter.product === productId
      ? { price: 4, inStock: true }
      : null;
  });
  const res = createMockRes();

  await getCart({ userData: { userId } }, res, assert.fail);

  assert.deepEqual(findCartMock.mock.calls[0].arguments[0], { user: userId });
  assert.deepEqual(calls, ['chain', 'items.product']);
  assert.deepEqual(priceFilters, [
    { product: productId, chain: chainId },
    { product: otherProductId, chain: chainId },
  ]);
  assert.equal(findPriceMock.mock.callCount(), 2);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    user: userId,
    chain: cart.chain,
    items: [
      { product, quantity: 2, price: 4, inStock: true },
      { product: otherProduct, quantity: 1, price: 0, inStock: false },
    ],
    totalPrice: 8,
  });
});

test('getCart forwards missing-cart and price-query errors', async () => {
  const findCartMock = mock.method(
    Cart,
    'findOne',
    () => createPopulateQuery(null).query,
  );
  let passedError;

  await getCart({ userData: { userId } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
  assert.equal(passedError.message, 'Cart not found');

  const cart = {
    user: userId,
    chain: { _id: chainId },
    items: [{ product: { _id: productId }, quantity: 1 }],
  };
  findCartMock.mock.mockImplementation(() => createPopulateQuery(cart).query);
  const databaseError = new Error('Price lookup failed');
  mock.method(Price, 'findOne', async () => {
    throw databaseError;
  });
  passedError = null;
  await getCart({ userData: { userId } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError, databaseError);
});

test('addToCart creates a cart and saves a new item', async () => {
  const saveMock = mock.method(Cart.prototype, 'save', async function () {
    return this;
  });
  mock.method(Cart, 'findOne', async () => null);
  const res = createMockRes();

  await addToCart(
    {
      userData: { userId },
      body: { productId, chainId, quantity: 2 },
    },
    res,
    assert.fail,
  );

  assert.equal(saveMock.mock.callCount(), 1);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.user.toString(), userId);
  assert.equal(res.body.chain.toString(), chainId);
  assert.equal(res.body.items.length, 1);
  assert.equal(res.body.items[0].product.toString(), productId);
  assert.equal(res.body.items[0].quantity, 2);
});

test('addToCart increments an existing item and appends a different item', async () => {
  const existingCart = createCart([
    { product: productId, name: 'Milk', price: 4, quantity: 2 },
  ]);
  const findMock = mock.method(Cart, 'findOne', async () => existingCart);
  const saveMock = mock.method(Cart.prototype, 'save', async function () {
    return this;
  });
  const res = createMockRes();

  await addToCart(
    {
      userData: { userId },
      body: { productId, chainId, quantity: 3 },
    },
    res,
    assert.fail,
  );
  await addToCart(
    {
      userData: { userId },
      body: { productId: otherProductId, chainId },
    },
    res,
    assert.fail,
  );

  assert.deepEqual(findMock.mock.calls[0].arguments[0], { user: userId });
  assert.equal(saveMock.mock.callCount(), 2);
  assert.equal(existingCart.items.length, 2);
  assert.equal(existingCart.items[0].quantity, 5);
  assert.equal(existingCart.items[1].product.toString(), otherProductId);
  assert.equal(existingCart.items[1].quantity, 1);
});

test('addToCart forwards lookup and save errors', async () => {
  const databaseError = new Error('Cart lookup failed');
  mock.method(Cart, 'findOne', async () => {
    throw databaseError;
  });
  let passedError;

  await addToCart(
    { userData: { userId }, body: { productId, chainId } },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );
  assert.equal(passedError, databaseError);

  mock.restoreAll();
  mock.method(Cart, 'findOne', async () => null);
  const saveError = new Error('Cart save failed');
  mock.method(Cart.prototype, 'save', async () => {
    throw saveError;
  });
  passedError = null;
  await addToCart(
    { userData: { userId }, body: { productId, chainId } },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );
  assert.equal(passedError, saveError);
});

test('removeFromCart removes matching items and persists the cart', async () => {
  const cart = createCart([
    { product: productId, name: 'Milk', price: 4, quantity: 1 },
    { product: otherProductId, name: 'Bread', price: 3, quantity: 1 },
  ]);
  const findMock = mock.method(Cart, 'findOne', async () => cart);
  const saveMock = mock.method(Cart.prototype, 'save', async function () {
    return this;
  });
  const res = createMockRes();

  await removeFromCart({ userData: { userId }, body: { productId } }, res, assert.fail);

  assert.deepEqual(findMock.mock.calls[0].arguments[0], { user: userId });
  assert.equal(saveMock.mock.callCount(), 1);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].product.toString(), otherProductId);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, cart);
});

test('removeFromCart forwards missing-cart and save errors', async () => {
  const findMock = mock.method(Cart, 'findOne', async () => null);
  let passedError;

  await removeFromCart({ userData: { userId }, body: { productId } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);

  const cart = createCart();
  findMock.mock.mockImplementation(async () => cart);
  const saveError = new Error('Cart save failed');
  mock.method(Cart.prototype, 'save', async () => {
    throw saveError;
  });
  passedError = null;
  await removeFromCart({ userData: { userId }, body: { productId } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError, saveError);
});
