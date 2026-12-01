import test from 'node:test';
import assert from 'node:assert/strict';
import { chainPostSchema, chainPatchSchema } from '../validations/Chain.validation.js';

test('chainPostSchema accepts valid data and trims the name', () => {
  const { error, value } = chainPostSchema.validate({
    name: '  Super Market  ',
    logoUrl: 'https://example.com/logo.png',
    isActive: 'true',
  });

  assert.equal(error, undefined);
  assert.equal(value.name, 'Super Market');
  assert.equal(value.isActive, true);
});

test('chainPostSchema allows an empty logo URL', () => {
  const { error } = chainPostSchema.validate({
    name: 'Market',
    logoUrl: '',
  });

  assert.equal(error, undefined);
});

test('chainPostSchema rejects missing or invalid names', () => {
  for (const name of [undefined, '', 'A', 'x'.repeat(51), 123]) {
    const { error } = chainPostSchema.validate({
      name,
      logoUrl: '',
    });
    assert.ok(error, `Name should be rejected: ${String(name)}`);
  }
});

test('chainPostSchema rejects invalid URL and activity types', () => {
  const { error: urlError } = chainPostSchema.validate({
    name: 'Market',
    logoUrl: 'not-a-url',
  });
  assert.ok(urlError);

  const { error: activeError } = chainPostSchema.validate({
    name: 'Market',
    isActive: 'maybe',
  });
  assert.ok(activeError);
});

test('chainPatchSchema accepts trimmed partial updates', () => {
  const { error, value } = chainPatchSchema.validate({
    name: '  Updated Market  ',
    logoUrl: '',
  });

  assert.equal(error, undefined);
  assert.equal(value.name, 'Updated Market');
});

test('chainPatchSchema rejects invalid partial updates', () => {
  for (const update of [
    { name: 'A' },
    { name: 'x'.repeat(51) },
    { logoUrl: 'invalid-url' },
    { isActive: 'maybe' },
  ]) {
    const { error } = chainPatchSchema.validate(update);
    assert.ok(error, `Update should be rejected: ${JSON.stringify(update)}`);
  }
});
