import test from 'node:test';
import assert from 'node:assert/strict';
import { pricePostSchema, pricePatchSchema } from '../validations/Price.validation.js';

const productId = '507f1f77bcf86cd799439011';
const chainId = '507f191e810c19729de860ea';

test('pricePostSchema accepts valid data and applies coercion and defaults', () => {
  const { error, value } = pricePostSchema.validate({
    price: '12.50',
    productId,
    chain: chainId,
  });

  assert.equal(error, undefined);
  assert.equal(value.price, 12.5);
  assert.equal(value.inStock, true);
});

test('pricePostSchema rejects missing required fields', () => {
  const { error } = pricePostSchema.validate({});

  assert.ok(error);
});

test('pricePostSchema rejects negative prices and invalid IDs', () => {
  for (const price of [-1, 'not-a-number']) {
    const { error } = pricePostSchema.validate({
      price,
      productId,
      chain: chainId,
    });
    assert.ok(error, `Price ${price} should be rejected`);
  }

  const { error: idError } = pricePostSchema.validate({
    price: 10,
    productId: 'short-id',
    chain: 'also-short',
  });
  assert.ok(idError);
});

test('pricePostSchema rejects invalid boolean values', () => {
  const { error } = pricePostSchema.validate({
    price: 10,
    productId,
    chain: chainId,
    inStock: 'maybe',
  });

  assert.ok(error);
});

test('pricePatchSchema accepts partial valid updates', () => {
  const { error, value } = pricePatchSchema.validate({
    price: '8',
    inStock: 'false',
  });

  assert.equal(error, undefined);
  assert.equal(value.price, 8);
  assert.equal(value.inStock, false);
});

test('pricePatchSchema rejects invalid partial update values', () => {
  for (const update of [
    { price: -0.01 },
    { product: 'invalid-id' },
    { chain: 'invalid-id' },
    { inStock: 42 },
  ]) {
    const { error } = pricePatchSchema.validate(update);
    assert.ok(error, `Update should be rejected: ${JSON.stringify(update)}`);
  }
});
