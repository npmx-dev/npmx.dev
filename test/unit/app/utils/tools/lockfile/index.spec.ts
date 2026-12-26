import { describe, expect, it } from 'vite-plus/test'
import { parseLockfile } from '~/utils/tools/lockfile'

describe('parseLockfile', () => {
  it('rejects unsupported and broken files', () => {
    expect(() => parseLockfile('#!/usr/bin/env bun\nbun-lockfile-format-v0\n')).toThrow(
      /bun\.lockb/,
    )
    expect(() => parseLockfile('{ "name": "demo" }')).toThrow(/unknown format/)
    expect(() => parseLockfile('{ "lockfileVersion": 3, "packages": {')).toThrow(
      /could not parse JSON/,
    )
    expect(() => parseLockfile('lockfileVersion: "9.0"\n  a: [')).toThrow(/could not parse YAML/)
    expect(() => parseLockfile('')).toThrow(/unknown format/)
  })
})
