process.env.NODE_ENV = 'test';

const request = require('supertest');

describe('Production CORS Preflight', () => {
  let app;

  beforeAll(() => {
    app = require('../server').app;
  });

  test('Allows preflight OPTIONS and sets Access-Control-Allow-Origin for Vercel app origin', async () => {
    const origin = 'https://hospital-management-system-dev-0ef4.vercel.app';
    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization,x-branch-id');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  test('Rejects untrusted third-party origin without returning a 500 server error', async () => {
    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://untrusted-site.example.com')
      .set('Access-Control-Request-Method', 'POST');

    expect(res.status).not.toBe(500);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
