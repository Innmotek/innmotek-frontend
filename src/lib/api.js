/**
 * Innmotek Frontend API Client
 * 
 * Centralized data fetching layer connecting to the Node.js backend (localhost:5000)
 * Uses NEXT_PUBLIC_API_URL environment variable.
 */

import localMediaList from './local-media-manifest.json';

const LOCAL_MEDIA_SET = new Set(Array.isArray(localMediaList) ? localMediaList : []);

const API_BASE = process.env.NEXT_PUBLIC_API_URL || (
  process.env.NODE_ENV === 'production'
    ? 'https://innmotek-backend.onrender.com/api'
    : 'http://localhost:5000/api'
);

const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');
const USE_LOCAL_IMAGES = process.env.NEXT_PUBLIC_USE_LOCAL_IMAGES !== 'false';

function extractMediaRelativePath(url) {
  if (typeof url !== 'string') return null;
  const markers = ['/storage/v1/object/public/', '/api/media/', '/frontend/images/'];
  for (const marker of markers) {
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      return url.slice(idx + marker.length).split('?')[0].replace(/^\/+/, '');
    }
  }
  return null;
}

function normalizeMediaUrls(data) {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) {
    return data.map(normalizeMediaUrls);
  }
  const result = { ...data };
  for (const [key, val] of Object.entries(result)) {
    if (typeof val === 'string') {
      const relPath = extractMediaRelativePath(val);
      if (relPath) {
        if (USE_LOCAL_IMAGES && LOCAL_MEDIA_SET.has(relPath)) {
          result[key] = `/frontend/images/${relPath}`;
        } else if (val.includes('/api/media/') || val.includes('localhost:')) {
          result[key] = `${BACKEND_ORIGIN}/api/media/${relPath}`;
        } else if (USE_LOCAL_IMAGES) {
          result[key] = `${BACKEND_ORIGIN}/api/media/${relPath}`;
        }
      } else if (val.includes('localhost:5000/')) {
        result[key] = val.replace(/^https?:\/\/localhost:5000/, BACKEND_ORIGIN);
      }
    } else if (typeof val === 'object' && val !== null) {
      result[key] = normalizeMediaUrls(val);
    }
  }
  return result;
}

async function fetchFromApi(endpoint, options = {}) {
  try {
    const isDev = process.env.NODE_ENV !== 'production';
    const fetchOptions = isDev
      ? { cache: 'no-store', ...options }
      : { next: { revalidate: 30 }, ...options };

    const res = await fetch(`${API_BASE}${endpoint}`, fetchOptions);

    if (!res.ok) {
      console.warn(`[API] Fetch failed for ${endpoint}: ${res.status} ${res.statusText}`);
      return null;
    }

    const json = await res.json();
    return normalizeMediaUrls(json);
  } catch (err) {
    console.error(`[API Error] ${endpoint}:`, err);
    return null;
  }
}

export async function getBanners() {
  const data = await fetchFromApi('/banners');
  return data?.banners || [];
}

export async function getHeroData() {
  const data = await fetchFromApi('/banners');
  return {
    banners: data?.banners || [],
    config: data?.config || {
      media_mode: 'image',
      layout_mode: 'carousel',
      transition_engine: 'animation',
      animation_type: 'ken_burns',
      interval_seconds: 6
    }
  };
}

export async function getCategories() {
  const data = await fetchFromApi('/categories');
  return data?.categories || [];
}

export async function getAllCategoriesFlat() {
  const data = await fetchFromApi('/categories/all');
  if (data?.categories && data.categories.length > 0) {
    return data.categories;
  }
  // Graceful fallback: recursively flatten hierarchical categories
  const tree = await getCategories();
  const flat = [];
  const seen = new Set();
  function extract(list) {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (item && item.slug && !seen.has(item.slug)) {
        seen.add(item.slug);
        flat.push(item);
      }
      if (item.subCategory) extract(item.subCategory);
      if (item.childCategory) extract(item.childCategory);
    }
  }
  extract(tree);
  return flat;
}


export async function getCategoryDetail(slug) {
  const data = await fetchFromApi(`/category/${slug}`);
  return data || null;
}

export async function getCategoryProducts(slug) {
  const data = await fetchFromApi(`/products/${slug}`);
  return data || null;
}

export async function getProductDetail(slug) {
  const data = await fetchFromApi(`/products/${slug}/show`);
  return data || null;
}

export async function getFeaturedProducts() {
  const data = await fetchFromApi('/featured/products');
  return data?.products || [];
}

export async function getProducts(categoryId = null) {
  const endpoint = categoryId ? `/products/${categoryId}` : '/products';
  const data = await fetchFromApi(endpoint);
  return data?.products || [];
}

export async function getTestimonials() {
  const data = await fetchFromApi('/testimonials');
  return data?.testimonials || [];
}

export async function getBrands() {
  const data = await fetchFromApi('/brands');
  return data?.brands || [];
}

export async function getFaqs() {
  const data = await fetchFromApi('/faqs');
  if (!data) return [];
  if (data.faqs) return data.faqs;
  if (data.types && Array.isArray(data.types)) {
    return data.types.flatMap(t => (t.faqs || []).map(f => ({ ...f, category: t.title })));
  }
  return [];
}

export async function getPageBySlug(slug) {
  const data = await fetchFromApi(`/pages/${slug}`);
  return data?.page || null;
}

export async function getBlogs() {
  const data = await fetchFromApi('/blogs');
  return data?.blogs || [];
}

export async function getBlogDetail(slug) {
  const data = await fetchFromApi(`/blogs/${slug}`);
  return data || null;
}

export async function getProjects() {
  const data = await fetchFromApi('/projects');
  return data?.projects || [];
}

export async function getProjectDetail(slug) {
  const data = await fetchFromApi(`/projects/${slug}`);
  return data?.project || null;
}

export async function getServices() {
  const data = await fetchFromApi('/services');
  return data?.services || [];
}

export async function getServiceDetail(slug) {
  const data = await fetchFromApi(`/services/${slug}`);
  return data?.service || null;
}

export async function subscribeNewsletter(email) {
  try {
    const res = await fetch(`${API_BASE}/subscribers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    return {
      ok: res.ok,
      status: res.status,
      data
    };
  } catch (err) {
    console.error('[API Error] subscribeNewsletter:', err);
    return {
      ok: false,
      status: 500,
      data: { result: 'error', message: 'Network error. Please try again later.' }
    };
  }
}

export { API_BASE };
