import mongoose from 'mongoose';
import { mock } from 'node:test';

export const fakeSession = { fake: true };

// Replaces mongoose.connection.transaction so the callback runs immediately
// with a fake session, with no database needed.
export function stubTransaction() {
  return mock.method(mongoose.connection, 'transaction', async (fn) => fn(fakeSession));
}

export function mockRes() {
  return {
    statusCode: 200,
    body: undefined,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    setHeader(k, v) { this.headers[k] = v; },
  };
}

export function fakeId(hex = '507f1f77bcf86cd799439011') { return hex; }
