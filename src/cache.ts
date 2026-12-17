/**
 * `Cache-Control` for an answer that changes when NNKF publishes a list: which
 * lists there are, which one is current, a species across the lists, and what
 * changed between two lists.
 */
export const UNTIL_NEXT_LIST = 'public, max-age=300, s-maxage=300';

/**
 * `Cache-Control` for an answer from one published list: an hour in a browser,
 * a day in a shared cache. The names never change, but in alpha the answer's
 * shape can, and no cache holds an old shape for longer than a day.
 */
export const PUBLISHED_LIST = 'public, max-age=3600, s-maxage=86400';
