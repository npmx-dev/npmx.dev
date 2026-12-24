import type { NuxtConfig } from 'nuxt/schema'
import { TRUSTED_IMAGE_DOMAINS } from '../server/utils/image-proxy.ts'
import { BLUESKY_API } from '../shared/utils/constants.ts'
import { ALL_KNOWN_GIT_API_ORIGINS } from '../shared/utils/git-providers.ts'

type CspOptions = Exclude<NuxtConfig['csp'], boolean | undefined>

export const cspDirectives: CspOptions['directives'] = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'style-src-attr': ["'unsafe-inline'"],
  'img-src': [
    "'self'",
    'data:',
    ...TRUSTED_IMAGE_DOMAINS.map(domain => `https://${domain}`),
    // Embedded directly on blog pages, and not trusted by the image proxy.
    'https://api.star-history.com',
    'https://cdn.bsky.app',
    'https://video.bsky.app',
    'https://video.cdn.bsky.app',
    'https://media1.tenor.com',
  ],
  'media-src': ["'self'", 'blob:'],
  'font-src': ["'self'"],
  'connect-src': [
    "'self'",
    'https://*.algolia.net',
    'https://registry.npmjs.org',
    'https://api.npmjs.org',
    'https://npm.antfu.dev',
    'https://video.bsky.app',
    'https://video.cdn.bsky.app',
    BLUESKY_API,
    ...ALL_KNOWN_GIT_API_ORIGINS,
    // Local CLI connector (npmx CLI communicates via localhost)
    'http://127.0.0.1:*',
  ],
  'frame-src': ['https://bsky.app', 'https://pdsmoover.com', 'https://www.youtube-nocookie.com/'],
  'base-uri': ["'none'"],
  'form-action': ["'self'"],
  'object-src': ["'none'"],
  'manifest-src': ["'self'"],
  'frame-ancestors': ["'none'"],
  'upgrade-insecure-requests': true,
}
