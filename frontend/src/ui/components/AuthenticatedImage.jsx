/**
 * @file CSP-safe authenticated image loader converting `/api/listings/:id/image` fetches to `blob:` URLs.
 * @description Passes inline `data:`/`blob:` URLs directly while fetching offloaded backend images with JWT headers.
 * @module @necxchange/frontend/ui/components/AuthenticatedImage
 */

import { useEffect, useState } from 'react';
import { fetchListingBlobUrl } from '../../services';

function isRemoteImagePath(src) {
  return Boolean(src && (src.startsWith('/api/') || src.startsWith('/listings/')));
}

function attachBlobLoader(src, setBlobState) {
  let active = true;
  let createdUrl = '';
  const controller = new AbortController();

  fetchListingBlobUrl(src, controller.signal).then((url) => {
    if (!active) {
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
      return;
    }
    createdUrl = url;
    setBlobState({ src, resolvedUrl: url });
  });

  return () => {
    active = false;
    controller.abort();
    if (createdUrl && createdUrl.startsWith('blob:')) {
      URL.revokeObjectURL(createdUrl);
    }
  };
}

function resolveDisplaySrc(needsAuthFetch, src, blobState) {
  if (!needsAuthFetch) {
    return src;
  }
  return blobState.src === src ? blobState.resolvedUrl : '';
}

/**
 * Render an accessible image supporting both inline `data:` URIs and JWT-protected API image endpoints.
 *
 * @param {{ src?: string, alt: string, className?: string, width?: number, height?: number, loading?: 'lazy'|'eager' }} props - Image attributes.
 * @returns {JSX.Element} Image element or calm placeholder when loading/unavailable.
 */
export function AuthenticatedImage(props) {
  const { src = '', alt, className = '', width, height, loading } = props;
  const needsAuthFetch = isRemoteImagePath(src);
  const [blobState, setBlobState] = useState({ src: '', resolvedUrl: '' });

  useEffect(() => {
    if (!needsAuthFetch) {
      return undefined;
    }
    return attachBlobLoader(src, setBlobState);
  }, [needsAuthFetch, src]);

  const resolvedSrc = resolveDisplaySrc(needsAuthFetch, src, blobState);
  if (!resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-canvas text-xs text-muted ${className}`}
      />
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      className={className}
    />
  );
}
