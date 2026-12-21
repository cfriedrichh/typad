module.exports = {
	extends: [
		'@nextcloud/eslint-config/vue3',
	],
	rules: {
		'jsdoc/require-jsdoc': 'off',
		'jsdoc/require-param': 'off',
		'vue/first-attribute-linebreak': 'off',
		// Used intentionally for fire-and-forget promises.
		'no-void': 'off',
	},
}
