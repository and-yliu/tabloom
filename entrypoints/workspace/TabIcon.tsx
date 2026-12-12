import { useState } from 'react';
import { cachedFaviconUrl } from '../../services/favicons';

export default function TabIcon({ url, label, size = 32 }: { url: string; label: string; size?: 32 | 48 }) {
  const source = cachedFaviconUrl(url, size);
  const [failedSource, setFailedSource] = useState<string>();

  return <span className="tabFavicon" aria-hidden="true">
    {source && source !== failedSource
      ? <img src={source} alt="" draggable={false} onError={() => setFailedSource(source)} />
      : label.trim().charAt(0).toUpperCase() || '↗'}
  </span>;
}
