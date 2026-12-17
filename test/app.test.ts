import { describe, expect, it } from 'vitest';

import { app } from '../src/app.js';
import { OPENAPI_PATH } from '../src/openapi.js';

describe('the API', () => {
  it('answers ok on its health check', async () => {
    const response = await app.request('/v1/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('answers an unknown path with Problem Details', async () => {
    const response = await app.request('/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toBe(
      'application/problem+json'
    );
    expect(await response.json()).toMatchObject({
      status: 404,
      title: 'Not Found',
    });
  });

  it('serves an OpenAPI 3.1 document with every operation', async () => {
    const response = await app.request(OPENAPI_PATH);
    const document = (await response.json()) as {
      openapi: string;
      paths: Record<string, Record<string, { operationId: string }>>;
    };

    expect(document.openapi).toBe('3.1.0');
    expect(document.paths['/v1/health']?.get?.operationId).toBe('getHealth');
  });

  it('serves the reference page at the root', async () => {
    const response = await app.request('/');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/html');
  });
});
