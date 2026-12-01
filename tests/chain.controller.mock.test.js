import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import Chain from '../models/Chain.js';
import {
  getAllChains,
  getChainById,
  createChain,
  updateChain,
  patchChain,
  deleteChain,
} from '../controllers/chain.controller.js';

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

test('getAllChains requests all chains and returns them', async () => {
  const chains = [{ _id: 'chain1' }];
  const findMock = mock.method(Chain, 'find', async () => chains);
  const res = createMockRes();

  await getAllChains({}, res, assert.fail);

  assert.deepEqual(findMock.mock.calls[0].arguments[0], {});
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, chains);
});

test('getChainById returns a matching chain and forwards missing errors', async () => {
  const foundChain = { _id: 'chain1', name: 'Market' };
  const findMock = mock.method(Chain, 'findById', async () => foundChain);
  const res = createMockRes();

  await getChainById({ params: { id: 'chain1' } }, res, assert.fail);

  assert.equal(findMock.mock.calls[0].arguments[0], 'chain1');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, foundChain);

  findMock.mock.mockImplementation(async () => null);
  let passedError;
  await getChainById({ params: { id: 'missing' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
  assert.equal(passedError.message, 'Chain not found');
});

test('createChain creates and returns a chain', async () => {
  const createdChain = { _id: 'chain1', name: 'Market' };
  const createMock = mock.method(Chain, 'create', async () => createdChain);
  const body = { name: 'Market' };
  const res = createMockRes();

  await createChain({ body }, res, assert.fail);

  assert.deepEqual(createMock.mock.calls[0].arguments[0], body);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body, createdChain);
});

test('createChain forwards database errors', async () => {
  const databaseError = new Error('Create failed');
  mock.method(Chain, 'create', async () => {
    throw databaseError;
  });
  let passedError;

  await createChain({ body: {} }, createMockRes(), (error) => {
    passedError = error;
  });

  assert.equal(passedError, databaseError);
});

test('updateChain and patchChain pass request updates and validation options', async () => {
  const updatedChain = { _id: 'chain1', name: 'New Market' };
  const calls = [];
  const updateMock = mock.method(Chain, 'findByIdAndUpdate', async (...args) => {
    calls.push(args);
    return updatedChain;
  });
  const body = { name: 'New Market' };
  const res = createMockRes();

  await updateChain({ params: { id: 'chain1' }, body }, res, assert.fail);
  await patchChain({ params: { id: 'chain1' }, body }, res, assert.fail);

  assert.deepEqual(calls, [
    ['chain1', body, { new: true, runValidators: true }],
    ['chain1', body, { new: true, runValidators: true }],
  ]);
  assert.equal(updateMock.mock.callCount(), 2);
  assert.equal(res.body, updatedChain);
});

test('updateChain and patchChain forward missing-record errors', async () => {
  mock.method(Chain, 'findByIdAndUpdate', async () => null);

  for (const controller of [updateChain, patchChain]) {
    let passedError;
    await controller(
      { params: { id: 'missing' }, body: { name: 'Market' } },
      createMockRes(),
      (error) => {
        passedError = error;
      },
    );
    assert.equal(passedError.statusCode, 404);
    assert.equal(passedError.message, 'Chain not found');
  }
});

test('deleteChain returns a success message and reports missing records', async () => {
  const deleteMock = mock.method(Chain, 'findByIdAndDelete', async () => ({ _id: 'chain1' }));
  const res = createMockRes();

  await deleteChain({ params: { id: 'chain1' } }, res, assert.fail);

  assert.equal(deleteMock.mock.calls[0].arguments[0], 'chain1');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: 'Chain deleted successfully' });

  deleteMock.mock.mockImplementation(async () => null);
  let passedError;
  await deleteChain({ params: { id: 'missing' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
});
