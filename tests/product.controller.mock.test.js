import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import Product from '../models/Product.js';
import {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  patchProduct,
  deleteProduct,
} from '../controllers/product.controller.js';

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

test('getAllProducts returns the products from the model', async () => {
  const products = [{ _id: 'p1' }, { _id: 'p2' }];
  const findMock = mock.method(Product, 'find', async () => products);
  const res = createMockRes();

  await getAllProducts({}, res, assert.fail);

  assert.equal(findMock.mock.callCount(), 1);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, products);
});

test('getProductById returns a matching product', async () => {
  const product = { _id: 'p1', name: 'Milk' };
  const findMock = mock.method(Product, 'findById', async () => product);
  const res = createMockRes();

  await getProductById({ params: { id: 'p1' } }, res, assert.fail);

  assert.equal(findMock.mock.calls[0].arguments[0], 'p1');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, product);
});

test('getProductById forwards not-found and database errors', async () => {
  const findMock = mock.method(Product, 'findById', async () => null);
  const res = createMockRes();
  let passedError;

  await getProductById({ params: { id: 'missing' } }, res, (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
  assert.equal(passedError.message, 'Product not found');

  const databaseError = new Error('Database unavailable');
  findMock.mock.mockImplementation(async () => {
    throw databaseError;
  });
  passedError = null;
  await getProductById({ params: { id: 'p1' } }, res, (error) => {
    passedError = error;
  });
  assert.equal(passedError, databaseError);
});

test('createProduct saves the request body and returns the created product', async () => {
  const savedProduct = { _id: 'p1', name: 'Milk' };
  const saveMock = mock.method(Product.prototype, 'save', async function () {
    return savedProduct;
  });
  const res = createMockRes();
  const body = { name: 'Milk' };

  await createProduct({ body }, res, assert.fail);

  assert.equal(saveMock.mock.callCount(), 1);
  assert.deepEqual(saveMock.mock.calls[0].this.name, 'Milk');
  assert.equal(res.statusCode, 201);
  assert.equal(res.body, savedProduct);
});

test('createProduct forwards save errors', async () => {
  const saveError = new Error('Save failed');
  mock.method(Product.prototype, 'save', async () => {
    throw saveError;
  });
  let passedError;

  await createProduct({ body: { name: 'Milk' } }, createMockRes(), (error) => {
    passedError = error;
  });

  assert.equal(passedError, saveError);
});

test('updateProduct uses validation options and returns the updated product', async () => {
  const product = { _id: 'p1', name: 'Oat milk' };
  const updateMock = mock.method(Product, 'findByIdAndUpdate', async () => product);
  const body = { name: 'Oat milk' };
  const res = createMockRes();

  await updateProduct({ params: { id: 'p1' }, body }, res, assert.fail);

  assert.deepEqual(updateMock.mock.calls[0].arguments, [
    'p1',
    body,
    { new: true, runValidators: true },
  ]);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, product);
});

test('patchProduct wraps updates in $set', async () => {
  const product = { _id: 'p1', name: 'Oat milk' };
  const updateMock = mock.method(Product, 'findByIdAndUpdate', async () => product);
  const body = { name: 'Oat milk' };
  const res = createMockRes();

  await patchProduct({ params: { id: 'p1' }, body }, res, assert.fail);

  assert.deepEqual(updateMock.mock.calls[0].arguments, [
    'p1',
    { $set: body },
    { new: true, runValidators: true },
  ]);
  assert.equal(res.body, product);
});

test('update and patch forward not-found errors', async () => {
  mock.method(Product, 'findByIdAndUpdate', async () => null);
  for (const controller of [updateProduct, patchProduct]) {
    let passedError;
    await controller(
      { params: { id: 'missing' }, body: { name: 'Milk' } },
      createMockRes(),
      (error) => {
        passedError = error;
      },
    );
    assert.equal(passedError.statusCode, 404);
    assert.equal(passedError.message, 'Product not found');
  }
});

test('deleteProduct returns a success message and forwards missing-record errors', async () => {
  const deleteMock = mock.method(Product, 'findByIdAndDelete', async () => ({ _id: 'p1' }));
  const res = createMockRes();

  await deleteProduct({ params: { id: 'p1' } }, res, assert.fail);

  assert.equal(deleteMock.mock.calls[0].arguments[0], 'p1');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: 'Product deleted successfully' });

  deleteMock.mock.mockImplementation(async () => null);
  let passedError;
  await deleteProduct({ params: { id: 'missing' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 404);
});
