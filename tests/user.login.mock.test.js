import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import User from '../models/User.js';
import { login, register } from '../controllers/user.controller.js';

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

test('login returns 401 when user is not found', async () => {
  const findOneMock = mock.method(User, 'findOne', () => ({
    select: async () => null,
  }));

  const req = {
    body: { email: 'missing@example.com', password: 'password123' },
  };
  const res = createMockRes();
  let passedError = null;

  await login(req, res, (err) => {
    passedError = err;
  });

  assert.equal(findOneMock.mock.callCount(), 1);
  assert.ok(passedError);
  assert.equal(passedError.statusCode, 401);
  assert.equal(passedError.message, 'Invalid email or password');

  findOneMock.mock.restore();
});

test('login returns 200 and token when credentials are valid', async () => {
  const fakeUser = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Shira',
    email: 'shira@example.com',
    role: 'user',
    comparePassword: async () => true,
  };

  const findOneMock = mock.method(User, 'findOne', () => ({
    select: async () => fakeUser,
  }));

  const req = {
    body: { email: 'shira@example.com', password: 'password123' },
  };
  const res = createMockRes();
  let passedError = null;

  await login(req, res, (err) => {
    passedError = err;
  });

  assert.equal(passedError, null);
  assert.equal(res.statusCode, 200);
  assert.ok(typeof res.body.token === 'string');
  assert.equal(res.body.user.email, 'shira@example.com');

  findOneMock.mock.restore();
});

test('register creates a user and returns a token and public user fields', async () => {
  const fakeUser = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Shira',
    email: 'shira@example.com',
    role: 'user',
  };
  const findOneMock = mock.method(User, 'findOne', async () => null);
  const createMock = mock.method(User, 'create', async () => fakeUser);
  const req = {
    body: {
      name: 'Shira',
      email: 'Shira@Example.com',
      password: 'password123',
    },
  };
  const res = createMockRes();

  await register(req, res, assert.fail);

  assert.deepEqual(findOneMock.mock.calls[0].arguments[0], {
    email: 'shira@example.com',
  });
  assert.deepEqual(createMock.mock.calls[0].arguments[0], {
    name: 'Shira',
    email: 'Shira@Example.com',
    password: 'password123',
    role: undefined,
  });
  assert.equal(res.statusCode, 201);
  assert.equal(typeof res.body.token, 'string');
  assert.deepEqual(res.body.user, {
    id: fakeUser._id,
    name: fakeUser.name,
    email: fakeUser.email,
    role: fakeUser.role,
  });
});

test('register forwards missing-field and duplicate-email errors', async () => {
  let passedError;
  await register({ body: { name: 'Shira', email: 'shira@example.com' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 400);
  assert.equal(passedError.message, 'Name, email and password are required');

  mock.method(User, 'findOne', async () => ({ _id: 'existing-user' }));
  passedError = null;
  await register(
    {
      body: {
        name: 'Shira',
        email: 'shira@example.com',
        password: 'password123',
      },
    },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );
  assert.equal(passedError.statusCode, 409);
  assert.equal(passedError.message, 'Email is already registered');
});

test('register forwards model errors', async () => {
  const databaseError = new Error('User lookup failed');
  mock.method(User, 'findOne', async () => {
    throw databaseError;
  });
  let passedError;

  await register(
    {
      body: {
        name: 'Shira',
        email: 'shira@example.com',
        password: 'password123',
      },
    },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );

  assert.equal(passedError, databaseError);
});

test('login forwards missing credentials and invalid-password errors', async () => {
  let passedError;
  await login({ body: { email: 'shira@example.com' } }, createMockRes(), (error) => {
    passedError = error;
  });
  assert.equal(passedError.statusCode, 400);
  assert.equal(passedError.message, 'Email and password are required');

  mock.method(User, 'findOne', () => ({
    select: async () => ({
      comparePassword: async () => false,
    }),
  }));
  passedError = null;
  await login(
    { body: { email: 'shira@example.com', password: 'wrong-password' } },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );
  assert.equal(passedError.statusCode, 401);
  assert.equal(passedError.message, 'Invalid email or password');
});

test('login forwards model lookup errors', async () => {
  const databaseError = new Error('User lookup failed');
  mock.method(User, 'findOne', () => ({
    select: async () => {
      throw databaseError;
    },
  }));
  let passedError;

  await login(
    { body: { email: 'shira@example.com', password: 'password123' } },
    createMockRes(),
    (error) => {
      passedError = error;
    },
  );

  assert.equal(passedError, databaseError);
});