import tsParser from '@typescript-eslint/parser'
import vueParser from 'vue-eslint-parser'

export default [
	{ ignores: ['dist/**', '.vercel/**'] },
	{ rules: { curly: ['error', 'all'] } },
	{
		files: ['**/*.{ts,tsx,cts,mts}'],
		languageOptions: { parser: tsParser }
	},
	{
		files: ['**/*.vue'],
		languageOptions: {
			parser: vueParser,
			parserOptions: { parser: tsParser }
		}
	}
]
