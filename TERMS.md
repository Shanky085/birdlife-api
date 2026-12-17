# Terms of use for the BirdLife Norge API

Version 1, 14 December 2026. These terms cover the API at `api.birdlife.no`
and the data it serves. A new version of these terms applies from the date
at its top. The code in this repository is under the [MIT licence](LICENSE).

The API is in alpha and is not deployed. NNKF's name lists are the first
data it serves, and these terms are the rules they are served under.

## The data and its licences

**BirdLife Norge dedicates NNKF's Norwegian names to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).** This covers
each Norwegian name and the name list version it was published in. Copy them,
change them, build on them, import them into Wikidata or any other database,
with no conditions.

**The taxonomy is AviList's, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).** The Avibase ID
that keys each name, the scientific and English names, orders, families and
the sequence of species are AviList's. The API serves a subset of AviList's
fields. Anyone who shares them credits AviList as its licence asks:
_AviList: The Global Avian Checklist © AviList Core Team_, with the release's
DOI. Responses and downloads that carry AviList's fields carry that DOI.

**We ask for credit for the Norwegian names**, though CC0 does not require
it: _Norwegian names: Norsk navnekomité for fugl (NNKF), BirdLife Norge_,
with the name list version.

## What the names are

The Norwegian names are the official names Norsk navnekomité for fugl (NNKF)
sets for the world's birds. A published version of the name list never
changes; a correction is a new version. The newest published version is the
official one, and `/v1/name-lists/current` names it. If you keep a copy,
check for a newer version.

## Using the API

- Reading needs no key and no account.
- Say who you are. A script, an app or a server sends a `User-Agent` header
  with the name of what calls the API and a way to reach you:
  `fugleappen/2.1 (kontakt@example.org)`. A web page cannot set that header;
  the site it is served from identifies it.
- Keep what you get. Each answer says in its `Cache-Control` header how long
  it holds; do not ask again before that.
- To get a whole name list, download it in one request instead of asking
  for one species at a time.
- Each client has a rate limit. A client over it gets
  `429 Too Many Requests` and can try again later. A client that does not say
  who it is gets a lower limit, and is blocked if it causes load.
- Tell us before building something that calls the API heavily.

## Changes

- While the API is in alpha, with a version below `1.0.0`, its paths and
  answers change without notice.
- From `1.0.0`, `/v1` does not break. A change that would break a client
  comes as a new major version, `/v2`, beside it, and `/v1` keeps answering
  for at least 12 months after that.
- The names in a published name list never change. From `1.0.0` every
  published list keeps its address.
- From `1.0.0`, changes to the API are announced in this repository's
  releases.

## No guarantees

The API is free and offered as it is, without any promise of availability,
accuracy or support beyond the commitments under Changes. As far as
Norwegian law allows, BirdLife Norge is not liable for any loss from using
the API, or from it being unavailable.

## Our name

The licences cover the data, not the names or logos of BirdLife Norge or
NNKF. Do not present your product as made, approved or endorsed by them.

## Privacy

BirdLife Norge is the controller of the personal data the API handles. The
API asks for no personal data. Our hosting provider logs each request,
including the IP address, so we can run the service, apply rate limits and
find errors. The logs are used for nothing else and are deleted within 30
days. To ask about your data, contact BirdLife Norge through the contact
details on [birdlife.no](https://birdlife.no).

## Contact

Report an error in a name, or ask about the API, in this repository's
[issues](https://github.com/birdlifenorge/api/issues).

## Law

These terms are governed by Norwegian law.
