import { GUIDE } from './guide.js';

/** The OpenAPI document's version and the API's own description. */
export const OPENAPI_CONFIG = {
  openapi: '3.1.0',
  info: {
    title: 'BirdLife Norge API',
    // Below 1.0.0 the API is in alpha and `/v1` can still change.
    version: '0.3.0', // x-release-please-version
    description: GUIDE,
    termsOfService: 'https://github.com/birdlifenorge/api/blob/main/TERMS.md',
    contact: {
      name: 'BirdLife Norge',
      url: 'https://birdlife.no',
    },
  },
  servers: [{ url: 'https://api.birdlife.no', description: 'Production' }],
  tags: [
    { name: 'Health', description: 'Whether the API answers.' },
    {
      name: 'Name lists',
      description:
        'The lists of Norwegian bird names that Norsk navnekomité for fugl (NNKF) has published.',
    },
    {
      name: 'Species',
      description:
        'Bird species by Avibase ID, with their Norwegian names across the lists.',
    },
    {
      name: 'Internal',
      description:
        'For BirdLife Norge’s own tools, not for clients of the open data. These paths take a secret that is not given out, and can change without notice.',
    },
  ],
};

/** Where the OpenAPI document answers. */
export const OPENAPI_PATH = '/v1/openapi.json';
