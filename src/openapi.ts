/** The OpenAPI document's version and the API's own description. */
export const OPENAPI_CONFIG = {
  openapi: '3.1.0',
  info: {
    title: 'BirdLife Norge API',
    // Below 1.0.0 the API is in alpha and `/v1` can still change.
    version: '0.1.0',
    description:
      "BirdLife Norge's API: open data about Norway's birds, starting with the Norwegian names NNKF gives the world's birds.\n\n**Alpha.** Paths and answers change without notice until this document's version reaches 1.0.0. A published name list never changes.",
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
  ],
};

/** Where the OpenAPI document answers. */
export const OPENAPI_PATH = '/v1/openapi.json';
