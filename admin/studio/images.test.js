/* eslint-disable test/no-import-node-test -- Pages runs Studio tests with node --test. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { clipboardImages, imagePath } from './images.js'

const png = new File(['png'], 'image.png', { type: 'image/png' })
const jpeg = new File(['jpg'], 'image.jpg', { type: 'image/jpeg' })
const text = new File(['text'], 'note.txt', { type: 'text/plain' })
const items = [png, text, jpeg].map(file => ({ kind: 'file', type: file.type, getAsFile: () => file }))

test('clipboard keeps image order, falls back to items and never inserts a file twice', () => {
  assert.deepEqual(clipboardImages({ files: [png, text, jpeg], items }), [png, jpeg])
  assert.deepEqual(clipboardImages({ files: [], items }), [png, jpeg])
  assert.deepEqual(clipboardImages({ items: [{ kind: 'file', type: 'image/png', getAsFile: () => null }] }), [])
})

test('plain text and HTML pastes are left to the Markdown editor', () => {
  assert.deepEqual(clipboardImages(null), [])
  assert.deepEqual(clipboardImages({ items: [{ kind: 'string', type: 'text/html' }] }), [])
  assert.deepEqual(clipboardImages({ files: [text] }), [])
})

test('paths use unique safe names and reject empty, unsupported or oversized files', () => {
  assert.match(imagePath(png), /^notes\/[\da-f-]+\.png$/)
  assert.match(imagePath(jpeg), /\.jpg$/)
  assert.notEqual(imagePath(png), imagePath(png))
  assert.match(imagePath({ type: 'image/webp', size: 10 * 1024 * 1024 }), /\.webp$/)
  for (const file of [text, { type: 'image/svg+xml', size: 10 }, { type: 'image/png', size: 0 }, { type: 'image/gif', size: 10 * 1024 * 1024 + 1 }])
    assert.throws(() => imagePath(file), /10 MB/)
})
