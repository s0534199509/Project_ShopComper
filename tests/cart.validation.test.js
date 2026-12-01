import test from 'node:test';
import assert from 'node:assert/strict';
import { addToCartSchema, removeFromCartSchema } from '../validations/cart.validation.js';

const productId = '507f1f77bcf86cd799439011';
const chainId = '507f191e810c19729de860ea';

test('addToCartSchema accepts valid IDs and defaults quantity', () => {
  const { error, value } = addToCartSchema.validate({
    productId,
    chainId,
  });

  assert.equal(error, undefined);
  assert.equal(value.quantity, 1);
});

test('addToCartSchema coerces a valid integer quantity', () => {
  const { error, value } = addToCartSchema.validate({
    productId,
    chainId,
    quantity: '3',
  });

  assert.equal(error, undefined);
  assert.equal(value.quantity, 3);
});

test('addToCartSchema rejects missing IDs', () => {
  for (const input of [
    {},
    { productId },
    { chainId },
  ]) {
    const { error } = addToCartSchema.validate(input);
    assert.ok(error);
  }
});

test('addToCartSchema rejects invalid IDs and quantities', () => {
  for (const quantity of [0, -1, 1.5, 'many']) {
    const { error } = addToCartSchema.validate({
      productId,
      chainId,
      quantity,
    });
    assert.ok(error, `Quantity should be rejected: ${String(quantity)}`);
  }

  const { error: idError } = addToCartSchema.validate({
    productId: 'invalid',
    chainId: 'invalid',
  });
  assert.ok(idError);
});

test('removeFromCartSchema accepts a valid product ID', () => {
  const { error } = removeFromCartSchema.validate({ productId });

  assert.equal(error, undefined);
});

test('removeFromCartSchema rejects missing or invalid product IDs', () => {
  for (const input of [{}, { productId: 'short-id' }, { productId: 123 }]) {
    const { error } = removeFromCartSchema.validate(input);
    assert.ok(error);
  }
});
