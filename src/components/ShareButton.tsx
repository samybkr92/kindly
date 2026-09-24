'use client';

import { useState } from 'react';
import { ShareIcon } from './ui/icons';

/**
 * Share a page: the system share sheet where there is one (phones), a copied
 * link where there isn't (most desktops), with a short "Copied" to confirm.
 */
export function ShareButton({
  path,
  title,
  className = '',
  label,
}: {
  path: string;
  title: string;
  className?: string;
  /** Visible text; icon-only when omitted. */
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Share sheet dismissed, or clipboard refused: nothing to report.
    }
  }

  return (
    <button type="button" onClick={share} aria-label={label ? undefined : 'Share'} className={className}>
      <ShareIcon size={18} />
      {(label || copied) && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
}
