import { org } from '../org/config';

const TARGET_ORIGIN = `https://${org.baseUrl}`;

// Odoo often emits https://golalita.com/... (apex). That host 308s to www
// and is not in the SSL pin set, so native image loads fail. Staging pins
// gcptest, so also rewrite www → current env host.
export const rewriteAssetUrl = url => {
  if (typeof url !== 'string' || !url) {
    return url;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return `${TARGET_ORIGIN}${trimmed}`;
  }

  return trimmed.replace(
    /^https?:\/\/(?:www\.)?golalita\.com(?=\/|:|$)/i,
    TARGET_ORIGIN,
  );
};

// True for .svg URLs, including ones with a query string (e.g. ?v=...).
export const isSvgUrl = url =>
  typeof url === 'string' && /\.svg(\?|#|$)/i.test(url.trim());

// Adds a v=<version> query param. Image caches (expo-image's disk cache in
// particular) are keyed by URL, so when the backend replaces an image behind
// the same URL the app keeps showing the old one until the URL changes.
export const withImageVersion = (url, version) => {
  if (typeof url !== 'string' || !url || version == null || version === '') {
    return url;
  }
  const [base, hash] = url.split('#');
  const sep = base.includes('?') ? '&' : '?';
  const versioned = `${base}${sep}v=${encodeURIComponent(String(version))}`;
  return hash != null ? `${versioned}#${hash}` : versioned;
};
