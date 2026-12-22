import crypto from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { glob, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import shiki from '@shikijs/markdown-exit'
import { defu } from 'defu'
import matter from 'gray-matter'
import { imageMeta } from 'image-meta'
import MarkdownItAnchor from 'markdown-it-anchor'
import { addTemplate, addVitePlugin, defineNuxtModule, useNuxt, createResolver } from 'nuxt/kit'
import Markdown from 'unplugin-vue-markdown/vite'
import { array, safeParse } from 'valibot'
import { isProduction } from '../config/env.ts'
import {
  AuthorSchema,
  RawBlogPostSchema,
  type Author,
  type BlogPostFrontmatter,
  type ResolvedAuthor,
} from '../shared/schemas/blog.ts'
import { BLUESKY_API, BLUESKY_GET_PROFILES_MAX } from '../shared/utils/constants.ts'

/**
 * Fetches Bluesky avatars for a set of authors at build time.
 * Returns a map of handle → avatar URL.
 */
async function fetchBlueskyAvatars(
  imagesDir: string,
  handles: string[],
): Promise<Map<string, string>> {
  const avatarMap = new Map<string, string>()
  if (handles.length === 0) return avatarMap

  try {
    const profiles: Array<{ handle: string; avatar?: string }> = []

    // getProfiles rejects the whole request above its actor limit, so fetch in batches
    for (let i = 0; i < handles.length; i += BLUESKY_GET_PROFILES_MAX) {
      const params = new URLSearchParams()
      for (const handle of handles.slice(i, i + BLUESKY_GET_PROFILES_MAX)) {
        params.append('actors', handle)
      }

      const response = await fetch(
        `${BLUESKY_API}/xrpc/app.bsky.actor.getProfiles?${params.toString()}`,
      )

      if (!response.ok) {
        console.warn(`[blog] Failed to fetch Bluesky profiles: ${response.status}`)
        continue
      }

      const data = (await response.json()) as {
        profiles: Array<{ handle: string; avatar?: string }>
      }
      profiles.push(...data.profiles)
    }

    for (const profile of profiles) {
      if (profile.avatar) {
        const hash = crypto.createHash('sha256').update(profile.avatar).digest('hex')
        const dest = join(imagesDir, `${hash}.png`)

        if (!existsSync(dest)) {
          const res = await fetch(`${profile.avatar}@png`)
          if (!res.ok || !res.body) {
            console.warn(`[blog] Failed to fetch Bluesky avatar: ${profile.avatar}@png`)
            continue
          }
          await writeFile(join(imagesDir, `${hash}.png`), res.body)
        }

        avatarMap.set(profile.handle, `/blog/avatar/${hash}.png`)
      }
    }
  } catch (error) {
    console.warn(`[blog] Failed to fetch Bluesky avatars:`, error)
  }

  return avatarMap
}

/**
 * Resolves authors with their Bluesky avatars and profile URLs.
 */
function resolveAuthors(authors: Author[], avatarMap: Map<string, string>): ResolvedAuthor[] {
  return authors.map(author => ({
    ...author,
    avatar: author.blueskyHandle ? (avatarMap.get(author.blueskyHandle) ?? null) : null,
    profileUrl: author.blueskyHandle ? `https://bsky.app/profile/${author.blueskyHandle}` : null,
  }))
}

/**
 * Scans the blog directory for .md files and extracts validated frontmatter.
 * Returns all posts (including drafts) sorted by date descending.
 * Resolves Bluesky avatars at build time.
 */
async function loadBlogPosts(
  blogDir: string,
  options: {
    imagesDir: string
    resolveAvatars: boolean
  },
): Promise<BlogPostFrontmatter[]> {
  const { imagesDir, resolveAvatars } = options
  const files = await Array.fromAsync(glob(join(blogDir, '**/*.md').replace(/\\/g, '/')))

  // First pass: extract raw frontmatter and collect all Bluesky handles
  const rawPosts: Array<{ frontmatter: Record<string, unknown> }> = []
  const allHandles = new Set<string>()

  for (const file of files) {
    const { data: frontmatter } = matter.read(file)

    // Normalise slug → path (same logic as standard-site-sync)
    if (typeof frontmatter.slug === 'string' && !frontmatter.path) {
      frontmatter.path = `/blog/${frontmatter.slug}`
    }
    // Normalise date to ISO string
    if (frontmatter.date) {
      const raw = frontmatter.date
      frontmatter.date = new Date(raw instanceof Date ? raw : String(raw)).toISOString()
    }

    // Validate authors before resolving so we can extract handles
    const authorsResult = safeParse(array(AuthorSchema), frontmatter.authors)
    if (authorsResult.success) {
      for (const author of authorsResult.output) {
        if (author.blueskyHandle) {
          allHandles.add(author.blueskyHandle)
        }
      }
    }

    rawPosts.push({ frontmatter })
  }

  // Batch-fetch all Bluesky avatars in a single request when avatar resolution is enabled.
  const avatarMap = resolveAvatars
    ? await fetchBlueskyAvatars(imagesDir, [...allHandles])
    : new Map<string, string>()

  // Second pass: validate with raw schema, then enrich authors with avatars
  const posts: BlogPostFrontmatter[] = []

  for (const { frontmatter } of rawPosts) {
    const result = safeParse(RawBlogPostSchema, frontmatter)
    if (!result.success) continue

    posts.push({
      ...result.output,
      authors: resolveAuthors(result.output.authors, avatarMap),
    })
  }

  // Sort newest first
  posts.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  return posts
}

/**
 * Resolves a root-relative image URL to its file in `publicDir`, or `null` for external URLs.
 */
export function resolvePublicImagePath(publicDir: string, src: string): string | null {
  if (!src.startsWith('/') || src.startsWith('//')) return null
  return join(publicDir, decodeURIComponent(new URL(src, 'file:///').pathname))
}

export default defineNuxtModule({
  meta: {
    name: 'blog',
  },
  async setup() {
    const nuxt = useNuxt()
    const resolver = createResolver(import.meta.url)
    const blogDir = resolver.resolve('../app/pages/blog')
    const publicDir = resolver.resolve('../public')
    const blogImagesDir = resolver.resolve('../public/blog/avatar')
    // oxlint-disable-next-line eslint/no-underscore-dangle
    const resolveAvatars = !nuxt.options._prepare

    nuxt.options.extensions.push('.md')
    nuxt.options.vite.vue = defu(nuxt.options.vite.vue, {
      include: [/\.vue($|\?)/, /\.(md|markdown)($|\?)/],
    })

    if (resolveAvatars && !existsSync(blogImagesDir)) {
      await mkdir(blogImagesDir, { recursive: true })
    }

    addVitePlugin(() =>
      Markdown({
        include: [/\.(md|markdown)($|\?)/],
        wrapperComponent: 'BlogPostWrapper',
        wrapperClasses: 'text-fg-muted leading-relaxed',
        markdownSetup(md) {
          md.use(
            shiki({
              themes: {
                dark: 'github-dark',
                light: 'github-light',
              },
            }),
          )
          md.use(MarkdownItAnchor as any)
          md.core.ruler.push('image_dimensions', state => {
            for (const token of state.tokens) {
              for (const child of token.children ?? []) {
                const src = child.type === 'image' ? child.attrGet('src') : null
                const path = src && resolvePublicImagePath(publicDir, src)
                if (!path) continue
                const { width, height } = imageMeta(readFileSync(path))
                if (width && height) {
                  child.attrSet('width', String(width))
                  child.attrSet('height', String(height))
                }
              }
            }
          })
        },
      }),
    )

    // Load posts once with resolved Bluesky avatars (shared across template + route rules)
    const allPosts = await loadBlogPosts(blogDir, {
      imagesDir: blogImagesDir,
      resolveAvatars,
    })

    // Expose frontmatter for the `/blog` listing page.
    const showDrafts = nuxt.options.dev || !isProduction
    addTemplate({
      filename: 'blog/posts.ts',
      write: true,
      getContents: () => {
        const posts = allPosts.filter(p => showDrafts || !p.draft)
        return [
          `import type { BlogPostFrontmatter } from '#shared/schemas/blog'`,
          ``,
          `export const posts: BlogPostFrontmatter[] = ${JSON.stringify(posts, null, 2)}`,
        ].join('\n')
      },
    })

    nuxt.options.alias['#blog/posts'] = join(nuxt.options.buildDir, 'blog/posts')

    // Add X-Robots-Tag header for draft posts to prevent indexing
    for (const post of allPosts) {
      if (post.draft) {
        nuxt.options.routeRules ||= {}
        nuxt.options.routeRules[`/blog/${post.slug}`] = {
          headers: { 'X-Robots-Tag': 'noindex, nofollow' },
        }
      }
    }
  },
})
