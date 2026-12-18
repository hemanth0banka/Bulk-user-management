const express = require('express');
const request = require('supertest');

jest.mock('../src/models/user.model', () => ({
  insertMany: jest.fn(),
  bulkWrite: jest.fn(),
}));
const User = require('../src/models/user.model');
const app = require('../src/app');

describe('bulk user routes', () => {
  beforeEach(() => jest.clearAllMocks());

  test('POST /api/users/bulk-create rejects a non-array body', async () => {
    const response = await request(app).post('/api/users/bulk-create').send({ name: 'A' });
    expect(response.status).toBe(400);
    expect(User.insertMany).not.toHaveBeenCalled();
  });

  test('POST /api/users/bulk-create rejects an empty array', async () => {
    const response = await request(app).post('/api/users/bulk-create').send([]);
    expect(response.status).toBe(400);
    expect(User.insertMany).not.toHaveBeenCalled();
  });

  test('POST /api/users/bulk-create returns 201 for successful insertion', async () => {
    User.insertMany.mockResolvedValue([{ _id: 'user-1' }]);
    const response = await request(app).post('/api/users/bulk-create').send([{ fullName: 'Test User' }]);
    expect(response.status).toBe(201);
    expect(response.body.count).toBe(1);
  });

  test('POST /api/users/bulk-create returns 207 for partial insertion failure', async () => {
    User.insertMany.mockRejectedValue({
      name: 'MongoBulkWriteError',
      result: { nInserted: 1 },
      writeErrors: [{ index: 1, errmsg: 'duplicate key' }],
    });
    const response = await request(app).post('/api/users/bulk-create').send([{ fullName: 'One' }, { fullName: 'Two' }]);
    expect(response.status).toBe(207);
    expect(response.body.insertedCount).toBe(1);
  });

  test('POST /api/users/bulk-create returns 500 for an unexpected database error', async () => {
    User.insertMany.mockRejectedValue(new Error('database unavailable'));
    const response = await request(app).post('/api/users/bulk-create').send([{ fullName: 'Test User' }]);
    expect(response.status).toBe(500);
  });

  test('PUT /api/users/bulk-update returns a success response', async () => {
    User.bulkWrite.mockResolvedValue({ matchedCount: 1, modifiedCount: 1, upsertedCount: 0 });
    const response = await request(app).put('/api/users/bulk-update').send([{ email: 'test@example.com', update: { walletBalance: 10 } }]);
    expect(response.status).toBe(200);
    expect(response.body.modifiedCount).toBe(1);
  });

  test('PUT /api/users/bulk-update reports malformed body', async () => {
    const response = await request(app).put('/api/users/bulk-update').send({ email: 'test@example.com' });
    expect(response.status).toBe(400);
  });

  test('PUT /api/users/bulk-update returns 500 for database failure', async () => {
    User.bulkWrite.mockRejectedValue(new Error('database unavailable'));
    const response = await request(app).put('/api/users/bulk-update').send([{ email: 'test@example.com', update: { walletBalance: 10 } }]);
    expect(response.status).toBe(500);
  });
});
