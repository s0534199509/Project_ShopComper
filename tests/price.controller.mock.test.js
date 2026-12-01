import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import Price from '../models/Price.js';
import {
  getAllPrices,
  getPriceById,
  createPrice,
  updatePrice,
  patchPrice,
  deletePrice,
} from '../controllers/price.controller.js';

test.afterEach(() => mock.restoreAll());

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

test('getAllPrices populates product and chain references', async () => {
  const prices = [{ _id: 'price1' }];
  const { query, calls } = createPopulateQuery(prices);
  const findMock = mock.method(Price, 'find', () => query);
  const res = createMockRes();

  await getAllPrices({}, res, assert.fail);

  assert.equal(findMock.mock.callCount(), 1);
  assert.deepEqual(calls, ['product', 'chain']);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, prices);
});

test('getPriceById populates references and handles missing records', async () => {
  const price = { _id: 'price1' };
  const { query, calls } = createPopulateQuery(price);
  const findMock = mock.method(Price, 'findById', () => query);
  const res = createMockRes();

  await getPriceById({ params: { id: 'price1' } }, res, assert.fail);

  assert.equal(findMock.mock.calls[0].arguments[0], 'price1');
  assert.deepEqual(calls, ['product', 'chain']);
  assert.equal(res.body, price);

  findMock.mock.mockImplementation(() => createPopulateQuery(null).query);
  let passedError;
  await getPriceById({ params: { id: 'missing' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
  assert.equal(passedError.message, 'Price not found');
});

test('createPrice creates a price and populates its references', async () => {
  const populatedPrice = { _id: 'price1', product: {}, chain: {} };
  const createMock = mock.method(Price, 'create', async () => ({
    populate: async (paths) => {
      assert.deepEqual(paths, ['product', 'chain']);
      return populatedPrice;
    },
  }));
  const body = { price: 4.5 };
  const res = createMockRes();

  await createPrice({ body }, res, assert.fail);

  assert.deepEqual(createMock.mock.calls[0].arguments[0], body);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body, populatedPrice);
});

test('createPrice forwards database errors', async () => {
  const databaseError = new Error('Create failed');
  mock.method(Price, 'create', async () => {
    throw databaseError;
  });
  let passedError;

  await createPrice({ body: {} }, createMockRes(), (error) => {
    passedError = error;
  });

  assert.equal(passedError, databaseError);
});

test('updatePrice and patchPrice populate references and use validation options', async () => {
  const updatedPrice = { _id: 'price1' };
  const calls = [];
  const updateMock = mock.method(Price, 'findByIdAndUpdate', (...args) => {
    calls.push(args);
    return createPopulateQuery(updatedPrice).query;
  });
  const body = { price: 5 };
  const res = createMockRes();

  await updatePrice({ params: { id: 'price1' }, body }, res, assert.fail);
  await patchPrice({ params: { id: 'price1' }, body }, res, assert.fail);

  assert.deepEqual(calls, [
    ['price1', body, { new: true, runValidators: true }],
    ['price1', { $set: body }, { new: true, runValidators: true }],
  ]);
  assert.equal(updateMock.mock.callCount(), 2);
  assert.equal(res.body, updatedPrice);
});

test('updatePrice and patchPrice forward missing-record errors', async () => {
  mock.method(Price, 'findByIdAndUpdate', () => createPopulateQuery(null).query);

  for (const controller of [updatePrice, patchPrice]) {
    let passedError;
    await controller(
      { params: { id: 'missing' }, body: { price: 5 } },
      createMockRes(),
      (error) => {
        passedError = error;
      },
    );
    assert.equal(passedError.statusCode, 404);
    assert.equal(passedError.message, 'Price not found');
  }
});

test('deletePrice returns a success message and reports missing records', async () => {
  const deleteMock = mock.method(Price, 'findByIdAndDelete', async () => ({ _id: 'price1' }));
  const res = createMockRes();

  await deletePrice({ params: { id: 'price1' } }, res, assert.fail);

  assert.equal(deleteMock.mock.calls[0].arguments[0], 'price1');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: 'Price deleted successfully' });

  deleteMock.mock.mockImplementation(async () => null);
  let passedError;
  await deletePrice({ params: { id: 'missing' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
});
