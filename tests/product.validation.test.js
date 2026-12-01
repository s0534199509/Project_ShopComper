import test from 'node:test';
import assert from 'node:assert/strict';
import { createProductSchema, productUpdateSchema } from '../validations/product.validation.js';

test('createProductSchema accepts valid data and trims the name', () => {
  const { error, value } = createProductSchema.validate({
    barcode: 'ABC123',
    name: '  Milk  ',
    description: 'Fresh dairy milk',
    category: 'Dairy',
    imageUrl: 'https://example.com/milk.png',
  });

  assert.equal(error, undefined);
  assert.equal(value.name, 'Milk');
});

test('createProductSchema allows an empty optional image URL', () => {
  const { error } = createProductSchema.validate({
    barcode: 'ABC123',
    name: 'Milk',
    imageUrl: '',
  });

  assert.equal(error, undefined);
});

test('createProductSchema rejects missing required fields', () => {
  for (const input of [
    {},
    { name: 'Milk' },
    { barcode: 'ABC123' },
  ]) {
    const { error } = createProductSchema.validate(input);
    assert.ok(error);
  }
});

test('createProductSchema rejects invalid barcode and text lengths', () => {
  for (const input of [
    { barcode: 'AB', name: 'Milk' },
    { barcode: 'ABC-123', name: 'Milk' },
    { barcode: 'x'.repeat(31), name: 'Milk' },
    { barcode: 'ABC123', name: 'Milk', description: 'AB' },
    { barcode: 'ABC123', name: 'Milk', description: 'x'.repeat(201) },
    { barcode: 'ABC123', name: 'Milk', category: 'AB' },
    { barcode: 'ABC123', name: 'Milk', category: 'x'.repeat(31) },
  ]) {
    const { error } = createProductSchema.validate(input);
    assert.ok(error, `Input should be rejected: ${JSON.stringify(input)}`);
  }
});

test('createProductSchema rejects invalid image URLs', () => {
  const { error } = createProductSchema.validate({
    barcode: 'ABC123',
    name: 'Milk',
    imageUrl: 'not-a-url',
  });

  assert.ok(error);
});

test('productUpdateSchema accepts partial valid updates', () => {
  const { error, value } = productUpdateSchema.validate({
    name: '  Cheese  ',
    category: 'Dairy',
  });

  assert.equal(error, undefined);
  assert.equal(value.name, 'Cheese');
});

test('productUpdateSchema rejects invalid update fields', () => {
  for (const input of [
    { barcode: 'AB' },
    { barcode: 'ABC-123' },
    { description: 'AB' },
    { description: 'x'.repeat(201) },
    { category: 'AB' },
    { category: 'x'.repeat(31) },
    { imageUrl: 'not-a-url' },
  ]) {
    const { error } = productUpdateSchema.validate(input);
    assert.ok(error, `Update should be rejected: ${JSON.stringify(input)}`);
  }
});
