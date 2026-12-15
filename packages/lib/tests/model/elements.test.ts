import { describe, it, expect } from 'vitest'
import { Entity } from '../../src/model/entity.js'
import { Activity } from '../../src/model/activity.js'
import { Agent } from '../../src/model/agent.js'

describe('Entity', () => {
  it('creates with id only', () => {
    const e = new Entity('ex:thing')
    expect(e.id).toBe('ex:thing')
    expect(e.label).toBeUndefined()
    expect(e.type).toBeUndefined()
  })

  it('creates with attributes', () => {
    const e = new Entity('ex:dataset', { type: 'Dataset', label: 'Test', size: 100 })
    expect(e.type).toBe('Dataset')
    expect(e.label).toBe('Test')
    expect(e.getAttribute('size')).toBe(100)
  })

  it('filters undefined attributes in constructor', () => {
    const e = new Entity('ex:thing', { label: undefined, type: 'X' })
    expect(e.hasAttribute('label')).toBe(false)
    expect(e.hasAttribute('type')).toBe(true)
  })

  it('getAttribute/setAttribute/hasAttribute', () => {
    const e = new Entity('ex:thing')
    expect(e.hasAttribute('color')).toBe(false)
    expect(e.getAttribute('color')).toBeUndefined()

    e.setAttribute('color', 'blue')
    expect(e.hasAttribute('color')).toBe(true)
    expect(e.getAttribute('color')).toBe('blue')

    e.setAttribute('color', 'red')
    expect(e.getAttribute('color')).toBe('red')
  })

  it('handles complex attribute values', () => {
    const e = new Entity('ex:thing')
    e.setAttribute('tags', ['a', 'b', 'c'])
    e.setAttribute('meta', { nested: true })
    e.setAttribute('count', 42)
    e.setAttribute('active', false)

    expect(e.getAttribute('tags')).toEqual(['a', 'b', 'c'])
    expect(e.getAttribute('meta')).toEqual({ nested: true })
    expect(e.getAttribute('count')).toBe(42)
    expect(e.getAttribute('active')).toBe(false)
  })

  it('supports multiple types as array', () => {
    const e = new Entity('ex:thing', { type: ['Dataset', 'Collection'] })
    expect(e.type).toEqual(['Dataset', 'Collection'])
  })

  it('returns attributes as plain object', () => {
    const e = new Entity('ex:thing', { type: 'X', label: 'Y' })
    const attrs = e.attributes
    expect(attrs).toEqual({ type: 'X', label: 'Y' })
    // Verify it's a copy
    attrs.type = 'Z'
    expect(e.type).toBe('X')
  })

  it('equals compares by id', () => {
    const e1 = new Entity('ex:thing', { type: 'A' })
    const e2 = new Entity('ex:thing', { type: 'B' })
    const e3 = new Entity('ex:other')
    expect(e1.equals(e2)).toBe(true)
    expect(e1.equals(e3)).toBe(false)
  })

  it('location accessor', () => {
    const e = new Entity('ex:thing', { location: 'bzz://abc123' })
    expect(e.location).toBe('bzz://abc123')
  })

  it('handles special characters in id', () => {
    const e = new Entity('ex:data/set-2026.v1')
    expect(e.id).toBe('ex:data/set-2026.v1')
  })
})

describe('Activity', () => {
  it('creates with id only', () => {
    const a = new Activity('ex:process')
    expect(a.id).toBe('ex:process')
    expect(a.startTime).toBeUndefined()
    expect(a.endTime).toBeUndefined()
  })

  it('creates with timestamps', () => {
    const a = new Activity('ex:process', {
      startTime: '2026-05-15T00:00:00Z',
      endTime: '2026-05-20T12:00:00Z',
    })
    expect(a.startTime).toBe('2026-05-15T00:00:00Z')
    expect(a.endTime).toBe('2026-05-20T12:00:00Z')
  })

  it('start/end time setters', () => {
    const a = new Activity('ex:process')
    a.startTime = '2026-01-01T00:00:00Z'
    expect(a.startTime).toBe('2026-01-01T00:00:00Z')

    a.startTime = undefined
    expect(a.startTime).toBeUndefined()
  })

  it('activity with only startTime', () => {
    const a = new Activity('ex:running', { startTime: '2026-05-15T00:00:00Z' })
    expect(a.startTime).toBe('2026-05-15T00:00:00Z')
    expect(a.endTime).toBeUndefined()
  })

  it('equals compares by id', () => {
    const a1 = new Activity('ex:p', { startTime: '2026-01-01T00:00:00Z' })
    const a2 = new Activity('ex:p', { startTime: '2026-06-01T00:00:00Z' })
    expect(a1.equals(a2)).toBe(true)
  })
})

describe('Agent', () => {
  it('creates with id only', () => {
    const ag = new Agent('ex:user')
    expect(ag.id).toBe('ex:user')
  })

  it('creates with type', () => {
    const ag = new Agent('ex:user', { type: 'Person' })
    expect(ag.type).toBe('Person')
  })

  it('supports SoftwareAgent type', () => {
    const ag = new Agent('ex:bot', { type: 'SoftwareAgent', version: '1.0' })
    expect(ag.type).toBe('SoftwareAgent')
    expect(ag.getAttribute('version')).toBe('1.0')
  })

  it('equals compares by id', () => {
    const a1 = new Agent('ex:user')
    const a2 = new Agent('ex:user', { type: 'Person' })
    expect(a1.equals(a2)).toBe(true)
  })
})
