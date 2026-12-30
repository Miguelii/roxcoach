import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

// Only these pages are public and indexable: every other page needs a session, and /signup is noindex.
export default function sitemap(): MetadataRoute.Sitemap {
    return [
        { url: `${SITE_URL}/`, changeFrequency: 'monthly', priority: 1 },
        { url: `${SITE_URL}/login`, changeFrequency: 'monthly', priority: 0.5 },
    ]
}
