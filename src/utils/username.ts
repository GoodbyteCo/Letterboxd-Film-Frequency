// Only the username goes to the API. Never forward a pasted URL or query string.
export function usernameFromInput(input: string): string {
	const value = input.trim()
	if (/^@?[\w-]+$/.test(value)) {
		return value.replace(/^@/, '')
	}
	const link = value.match(/^(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/([\w-]+)(?:\/(?:diary(?:\/films)?|films\/diary)(?:\/page\/\d+)?)?\/?(?:[?#].*)?$/i)
	return link?.[1] ?? ''
}
