import type { H3Event, HTTPEvent } from 'nitro/h3'
import { defineCachedHandler } from 'nitro/cache'
import { getRequestURL } from 'nitro/h3'
import { createError } from 'nuxt/server'
import * as v from 'valibot'
import { PackageRouteParamsSchema } from '#shared/schemas/package'
import { SkillNameSchema } from '#shared/schemas/skills'
import { CACHE_MAX_AGE_ONE_HOUR, CACHE_MAX_AGE_ONE_YEAR } from '#shared/utils/constants'

/**
 * Serves /.well-known/skills endpoints for `npx skills add` CLI.
 */
export default defineCachedHandler(
  async (event: H3Event) => {
    const url = getRequestURL(event)
    const match = url.pathname.match(/^\/(.+?)\/\.well-known\/skills\/(.*)$/)!
    const [, pkgPath, skillsPath] = match

    const validated = v.parse(PackageRouteParamsSchema, {
      packageName: pkgPath,
      version: undefined,
    })
    const packument = await fetchNpmPackageAbbreviated(validated.packageName)
    const version = packument['dist-tags']?.latest
    if (!version) throw createError({ status: 404, message: 'No latest version found' })

    if (skillsPath === 'index.json' || skillsPath === '') {
      const fileTree = await getPackageFileTree(validated.packageName, version)
      const skillDirs = findSkillDirs(fileTree.tree)
      const skills = skillDirs.length
        ? await fetchSkillsListForWellKnown(
            validated.packageName,
            version,
            skillDirs.map(s => s.name),
          )
        : []
      event.res.headers.set('Cache-Control', `public, max-age=${CACHE_MAX_AGE_ONE_HOUR}`)
      event.res.headers.set('Content-Type', 'application/json')
      return { skills }
    }

    const [skillName, ...rest] = skillsPath!.split('/')
    const fileName = rest.join('/')
    if (fileName === 'SKILL.md' || fileName === '') {
      const content = await fetchSkillFile(
        validated.packageName,
        version,
        `skills/${v.parse(SkillNameSchema, skillName)}/SKILL.md`,
      )
      event.res.headers.set('Cache-Control', `public, max-age=${CACHE_MAX_AGE_ONE_YEAR}, immutable`)
      event.res.headers.set('Content-Type', 'text/markdown; charset=utf-8')
      return content
    }

    throw createError({ status: 404, message: 'File not found' })
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_HOUR,
    swr: true,
    getKey: (event: HTTPEvent) =>
      `well-known-skills:v1:${getRequestURL(event).pathname.replace(/\/+$/, '')}`,
  },
)
