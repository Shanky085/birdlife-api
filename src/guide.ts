/**
 * The guide at the top of the reference page: the OpenAPI document's
 * description, as Markdown. Its answers are the API's own, shortened.
 */
export const GUIDE = `
BirdLife Norge's API: open data about birds, starting with the Norwegian names that Norsk navnekomité for fugl (NNKF) gives the world's birds.

**Alpha.** Paths and answers change without notice until the API's own version, at the top of this page, reaches 1.0.0; the [changelog](https://github.com/birdlifenorge/api/blob/main/CHANGELOG.md) says what each version changed. That version is apart from a name list's version: the names in a published name list, such as list \`1.0.0\`, never change.

## Start here

Every request is a plain \`GET\`. No key and no account.

### The Norwegian name of a species

A species is addressed by its Avibase ID. The answer has its name today and what every list has called it, oldest first.

\`\`\`bash
curl https://api.birdlife.no/v1/species/avibase-B86C504C
\`\`\`

\`\`\`json
{
  "avibaseId": "avibase-B86C504C",
  "listId": "1.0.0",
  "isCurrent": true,
  "scientificName": "Cygnus buccinator",
  "norwegianName": "trompetsvane",
  "englishName": "Trumpeter Swan",
  "order": "Anseriformes",
  "family": "Anatidae",
  "names": [
    { "listId": "ioc-13.2", "listLabel": "IOC 13.2", "publishedOn": "2024-02-11", "scientificName": "Cygnus buccinator", "norwegianName": "trompetersvane", "note": null },
    { "listId": "ioc-14.1", "listLabel": "IOC 14.1", "publishedOn": "2024-04-08", "scientificName": "Cygnus buccinator", "norwegianName": "trompetsvane", "note": null }
  ]
}
\`\`\`

\`names\` is shortened here; the answer has one entry for each list that has the species.

The ID is written exactly as given: \`avibase-\` and eight hexadecimal digits, with capital letters.

### From a scientific name to an Avibase ID

Look the name up in a list. A list has a scientific name once, so \`data\` holds that species, or nothing when the list does not have the name.

\`current\` stands for the official list and redirects to it, so follow redirects (\`-L\`).

\`\`\`bash
curl -L "https://api.birdlife.no/v1/name-lists/current/species?scientificName=Gavia%20immer"
\`\`\`

\`\`\`json
{
  "data": [
    { "sequence": 1729, "avibaseId": "avibase-7E022378", "scientificName": "Gavia immer", "norwegianName": "islom", "englishName": "Common Loon", "order": "Gaviiformes", "family": "Gaviidae", "note": null }
  ],
  "nextCursor": null
}
\`\`\`

Case does not matter, and \`gavia-immer\` or \`gavia_immer\` works as well; the answer gives the name as the list writes it. A scientific name does not always stay with one species: when AviList splits a species, one part can keep the old name. Look a name up in the list it comes from, then follow the species by its Avibase ID. There is no search by Norwegian or English name yet.

### The species of a family

\`\`\`bash
curl -L "https://api.birdlife.no/v1/name-lists/current/species?family=Gaviidae"
\`\`\`

\`\`\`json
{
  "data": [
    { "sequence": 1728, "avibaseId": "avibase-6C50988A", "scientificName": "Gavia stellata", "norwegianName": "smålom", "englishName": "Red-throated Loon", "order": "Gaviiformes", "family": "Gaviidae", "note": null },
    { "sequence": 1729, "avibaseId": "avibase-7E022378", "scientificName": "Gavia immer", "norwegianName": "islom", "englishName": "Common Loon", "order": "Gaviiformes", "family": "Gaviidae", "note": null }
  ],
  "nextCursor": null
}
\`\`\`

\`data\` is shortened here. \`order=Gaviiformes\` narrows to an order the same way. Both take the scientific name with its capital first letter; a family or order the list does not have gives an empty \`data\`.

### A whole list, a page at a time

A page holds 100 species, or up to 1000 with \`limit\`. While \`nextCursor\` is not null, pass it as \`cursor\` to get the next page. Pass it as it is given; do not build one.

\`\`\`bash
curl "https://api.birdlife.no/v1/name-lists/1.0.0/species?limit=1000"
curl "https://api.birdlife.no/v1/name-lists/1.0.0/species?limit=1000&cursor=MTAwMA"
\`\`\`

### A whole list in one file

For a spreadsheet or an import: every species of a list as CSV or JSON. The file is named after the list, such as \`nnkf-1.0.0-navneliste.csv\`. A published list's names never change.

\`\`\`bash
curl -LOJ "https://api.birdlife.no/v1/name-lists/current/download?format=csv"
curl -LOJ "https://api.birdlife.no/v1/name-lists/1.0.0/download?format=json"
\`\`\`

The CSV is UTF-8, with a heading row and one species per row; an empty field is a null. So that a copy passed on still says where it is from, every row also carries the publisher, the licence of the names, the credit for them, and for a list with a version AviList's licence and citation. The JSON has the list as \`list\`, then \`publisher\`, \`credit\` and every species in \`data\`.

### The orders and families of a list

For a menu or a browser: each with how many species it holds, and its Norwegian name where the list gives one.

\`\`\`bash
curl https://api.birdlife.no/v1/name-lists/1.0.0/orders
curl "https://api.birdlife.no/v1/name-lists/1.0.0/families?order=Gaviiformes"
\`\`\`

### What changed in a list

Every order, family and species that differs from the list with the version before. Each entry has \`before\` and \`after\`: how the two lists have it. One of them is null for something added or removed. Species are matched on Avibase ID, so a species with a new scientific name is one change, not a removal and an addition.

\`\`\`bash
curl -L https://api.birdlife.no/v1/name-lists/current/changes
\`\`\`

\`previousListId\` names the list it is compared with. The first list with a version and the lists from before AviList are compared with nothing, and answer with an empty \`data\`. The committee's own summary of a version is \`changelog\` on the list.

## How it fits together

- **A name list** is one published edition of NNKF's Norwegian names. Its \`id\` is a semantic version such as \`1.0.0\`. Once published, its names never change; a correction is a new version. Name a version in the path and the names you get stay the same.
- **\`current\`** is the official list: the newest version. Use it to follow NNKF as it publishes. \`GET /v1/name-lists\` lists every list and says which one is current.
- **The Avibase ID** is the key that stays with a species when its scientific, English or Norwegian name changes. Store it, not a name.
- **Lists from before AviList** are the lists NNKF published before it followed AviList, from \`2017\` to \`ioc-14.2\`, which followed version 14.2 of the IOC World Bird List. They have \`kind: "earlier"\` and key their species by scientific name. BirdLife Norge has linked most of their species to today's Avibase IDs, which is what gives a species its name history; a species without a link has \`avibaseId: null\`.
- **Norwegian species names are written in lower case**, as in running Norwegian text.

## Using the API

- **Say who you are.** A script, an app or a server sends a \`User-Agent\` header with its name and a way to reach you: \`fugleappen/2.1 (kontakt@example.org)\`.
- **Keep what you get.** Each answer says in its \`Cache-Control\` header how long it holds.
- **Stay under 120 requests a minute** from one IP address; publishing is not counted. Over it, the answer is 429 Too Many Requests, from the host and in plain text, not as Problem Details. Wait up to a minute and try again. For bulk use, download the whole list in one request: \`GET /v1/name-lists/{listId}/download?format=csv\` or \`GET /v1/name-lists/{listId}/download?format=json\`.
- **Any website can call it** from the browser: answers carry \`Access-Control-Allow-Origin: *\`.
- **An error is Problem Details** (RFC 9457), with the media type \`application/problem+json\`:

\`\`\`json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "No name list has the id 9.9.9." }
\`\`\`

## Questions, problems and requests

What is planned is in the [roadmap](https://github.com/birdlifenorge/api/blob/main/ROADMAP.md). Something wrong in the API or in the data, or something you need that is not here: [open an issue](https://github.com/birdlifenorge/api/issues/new/choose) in English or Norwegian. The code is open, and [how to contribute](https://github.com/birdlifenorge/api/blob/main/CONTRIBUTING.md) says how to send a fix. A vulnerability is reported as the [security policy](https://github.com/birdlifenorge/api/blob/main/SECURITY.md) says, not in an issue.

## Licences

The Norwegian names are in the public domain under CC0 1.0. In a list with a version, the Avibase IDs, scientific and English names, orders, families and sequence are AviList's, under CC BY 4.0; credit AviList when you share them. Such a list says in \`taxonomy\` which AviList release it follows and how to cite it. The full terms are linked at the top of this page.

The names are the work of Norsk navnekomité for fugl (NNKF), BirdLife Norge's committee for the Norwegian names of birds. CC0 does not require it, but where you show the names, please credit them: *Norwegian names: Norsk navnekomité for fugl (NNKF), BirdLife Norge*, with the list's version.
`.trim();
