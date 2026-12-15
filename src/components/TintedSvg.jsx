import React, { useState, useEffect } from 'react';
import { SvgXml } from 'react-native-svg';

// Module-level cache shared by every TintedSvg, keyed by URL. Lists that
// unmount and remount their tiles (e.g. the Local/Global category toggle)
// reuse the already-tinted XML instead of downloading every icon again.
// Only successes are cached, so a failed icon is retried on its next mount.
const xmlCache = new Map(); // uri -> tinted xml string
const inflight = new Map(); // uri -> Promise<string>

const tint = text =>
  text
    .replace(/fill="(?!none\b)[^"]*"/g, 'fill="currentColor"')
    .replace(/stroke="(?!none\b)[^"]*"/g, 'stroke="currentColor"');

const loadSvg = uri => {
  if (inflight.has(uri)) {
    return inflight.get(uri);
  }
  const promise = fetch(uri)
    .then(res => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.text();
    })
    .then(text => {
      // An error page served with 200 would make SvgXml render nothing.
      if (!/<svg[\s>]/i.test(text)) {
        throw new Error('Response is not an SVG');
      }
      const xml = tint(text);
      xmlCache.set(uri, xml);
      return xml;
    })
    .finally(() => {
      inflight.delete(uri);
    });
  inflight.set(uri, promise);
  return promise;
};

const TintedSvg = ({ uri, width, height, color }) => {
  const [xml, setXml] = useState(() => (uri ? xmlCache.get(uri) ?? null : null));

  useEffect(() => {
    if (!uri) {
      setXml(null);
      return;
    }
    const cached = xmlCache.get(uri);
    if (cached) {
      setXml(cached);
      return;
    }
    setXml(null);
    let isMounted = true;
    loadSvg(uri)
      .then(result => {
        if (isMounted) {
          setXml(result);
        }
      })
      .catch(err => {
        console.warn('Error fetching SVG:', uri, err?.message);
      });
    return () => {
      isMounted = false;
    };
  }, [uri]);

  if (!xml) return null;

  return (
    <SvgXml
      xml={xml}
      width={width}
      height={height}
      color={color}
      preserveAspectRatio="xMidYMid slice"
    />
  );
};

export default TintedSvg;
