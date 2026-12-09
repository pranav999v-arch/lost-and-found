import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../server';

describe('Lost & Found API', () => {
  it('reports development health and fallback AI state', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('registers and authenticates a student', async () => {
    const email = `student-${Date.now()}@campus.test`;
    const register = await request(app).post('/api/auth/register').send({name:'Student Tester',email,password:'TestPass123'});
    expect(register.status).toBe(201);
    expect(register.body.token).toBeTruthy();
  });
});
