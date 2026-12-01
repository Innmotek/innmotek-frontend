/**
 * Innmotek Frontend - Storage CDN Resolver
 * 
 * Supports both local public asset serving (/frontend/images/...)
 * and Supabase Storage CDN (https://<ref>.supabase.co/storage/v1/object/public).
 * Default is local public assets to protect Supabase Free Egress quota.
 */

import localMediaList from './local-media-manifest.json';

const LOCAL_MEDIA_SET = new Set(Array.isArray(localMediaList) ? localMediaList : []);
const USE_LOCAL = process.env.NEXT_PUBLIC_USE_LOCAL_IMAGES !== 'false';
const SUPABASE_STORAGE_BASE = 'https://fqrmvgfbrcgyszgefzlp.supabase.co/storage/v1/object/public';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || (
  process.env.NODE_ENV === 'production'
    ? 'https://innmotek-backend.onrender.com/api'
    : 'http://localhost:5000/api'
);
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');
const STORAGE_BASE = USE_LOCAL
  ? '/frontend/images'
  : (process.env.NEXT_PUBLIC_STORAGE_URL || SUPABASE_STORAGE_BASE);

export function getCdnImageUrl(bucket, filename) {
  if (!filename) return '/placeholder.webp';

  const markers = ['/storage/v1/object/public/', '/api/media/', '/frontend/images/'];
  let relPath = null;
  for (const marker of markers) {
    const idx = filename.indexOf(marker);
    if (idx !== -1) {
      relPath = filename.slice(idx + marker.length).split('?')[0].replace(/^\/+/, '');
      break;
    }
  }
  if (!relPath && !filename.startsWith('http://') && !filename.startsWith('https://')) {
    relPath = `${bucket}/${filename.replace(/^\/+/, '')}`;
  }

  if (USE_LOCAL && relPath) {
    if (LOCAL_MEDIA_SET.has(relPath)) {
      return `/frontend/images/${relPath}`;
    }
    return `${BACKEND_ORIGIN}/api/media/${relPath}`;
  }

  if (relPath) {
    return `${BACKEND_ORIGIN}/api/media/${relPath}`;
  }
  return filename;
}

export { STORAGE_BASE, USE_LOCAL };
