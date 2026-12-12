const test = require('node:test')
const assert = require('node:assert/strict')
const { usernameFromInput } = require('../src/utils/username.ts')

test('accepts a username, handle, profile link or public diary link', () => {
	for (const input of [' holopollock ', '@holopollock', 'letterboxd.com/holopollock',
		'https://letterboxd.com/holopollock/?ref=share#part',
		'https://www.letterboxd.com/holopollock/diary/',
		'https://letterboxd.com/holopollock/diary/films/page/2/',
		'https://letterboxd.com/holopollock/films/diary/']) {
		assert.equal(usernameFromInput(input), 'holopollock')
	}
})

test('never treats an arbitrary URL or a film link as a profile', () => {
	for (const input of ['https://example.org/sam', 'letterboxd.com/film/abc/',
		'letterboxd.com@other.test/sam', 'sam&year=2020', 'a b', '../sam', '']) {
		assert.equal(usernameFromInput(input), '')
	}
})
