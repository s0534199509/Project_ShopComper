import test from 'node:test';
import assert from 'node:assert/strict';
import { registerUserSchema, loginUserSchema } from '../validations/user.validation.js';

test('registerUserSchema accepts valid data and normalizes email', () => {
  const { error, value } = registerUserSchema.validate({
    name: 'Shira',
    email: 'Shira@Example.com',
    password: 'password123',
  });

  assert.equal(error, undefined);
  assert.equal(value.email, 'shira@example.com');
});

test('registerUserSchema rejects short password', () => {
  const { error } = registerUserSchema.validate({
    name: 'Shira',
    email: 'shira@example.com',
    password: '123',
  });

  assert.ok(error);
});

test('loginUserSchema rejects missing password', () => {
  const { error } = loginUserSchema.validate({
    email: 'shira@example.com',
  });

  assert.ok(error);
});

test('registerUserSchema rejects missing and out-of-range fields', () => {
  for (const input of [
    {},
    { name: 'A', email: 'shira@example.com', password: 'password123' },
    { name: 'Shira', email: 'invalid-email', password: 'password123' },
    { name: 'Shira', email: 'shira@example.com', password: '123' },
  ]) {
    const { error } = registerUserSchema.validate(input);
    assert.ok(error);
  }
});

test('loginUserSchema trims and normalizes email', () => {
  const { error, value } = loginUserSchema.validate({
    email: '  Shira@Example.com  ',
    password: 'password123',
  });

  assert.equal(error, undefined);
  assert.equal(value.email, 'shira@example.com');
});

test('loginUserSchema rejects invalid email and short password', () => {
  for (const input of [
    { email: 'invalid-email', password: 'password123' },
    { email: 'shira@example.com', password: '123' },
  ]) {
    const { error } = loginUserSchema.validate(input);
    assert.ok(error);
  }
});