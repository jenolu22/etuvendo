import React, { useEffect, useState } from 'react';

export function mediaUrl(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/^http:\/\/(api|media)\.etuvendo\.com(?=\/)/i, 'https://$1.etuvendo.com');
}

export default function MediaImage({ src, alt = '', className, loading, children }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return children ?? null;
  return <img
    className={className}
    src={mediaUrl(src)}
    alt={alt}
    loading={loading}
    decoding="async"
    onError={() => setFailed(true)}
  />;
}
