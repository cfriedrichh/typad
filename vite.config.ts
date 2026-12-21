import { createAppConfig } from '@nextcloud/vite-config'
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const FONT_MANIFEST_ID = 'virtual:typst-font-manifest'
const RESOLVED_FONT_MANIFEST_ID = '\0' + FONT_MANIFEST_ID

function listFontFiles(): string[] {
	return readdirSync(resolve('node_modules/@jsfi/typst-wasm/fonts')).filter((name) =>
		/\.(otf|ttf|ttc)$/i.test(name),
	)
}

/**
 * Prototype: self-host the @jsfi/typst-wasm compiler module and Typst's
 * default fonts as same-origin static assets under js/typst-assets/, so
 * browser-side compilation needs no CDN or external requests. The assets
 * are copied from node_modules on every build; js/ is gitignored.
 *
 * The font list is inlined into the worker bundle via a virtual module
 * instead of being fetched as fonts.json: Nextcloud's .htaccess only passes
 * a whitelist of static extensions through to the webserver (json is not
 * on it), so a .json request under /custom_apps/... is rewritten to
 * index.php and returns an HTML 404 page.
 */
function typstWasmAssets(): Plugin {
	return {
		name: 'typad-typst-wasm-assets',
		apply: 'build',
		resolveId(id) {
			if (id === FONT_MANIFEST_ID) {
				return RESOLVED_FONT_MANIFEST_ID
			}
		},
		load(id) {
			if (id === RESOLVED_FONT_MANIFEST_ID) {
				return `export default ${JSON.stringify(listFontFiles())}`
			}
		},
		closeBundle() {
			const sourceDir = resolve('node_modules/@jsfi/typst-wasm')
			const targetDir = resolve('js/typst-assets')
			mkdirSync(join(targetDir, 'fonts'), { recursive: true })
			copyFileSync(
				join(sourceDir, 'typst_wasm_bg.wasm'),
				join(targetDir, 'typst_wasm_bg.wasm'),
			)
			const fontNames = listFontFiles()
			for (const name of fontNames) {
				copyFileSync(
					join(sourceDir, 'fonts', name),
					join(targetDir, 'fonts', name),
				)
			}
			console.info(
				`[typad prototype] copied typst_wasm_bg.wasm and ${fontNames.length} default fonts to js/typst-assets/`,
			)
		},
	}
}

export default createAppConfig(
	{
		main: resolve(join('src', 'main.ts')),
		files: resolve(join('src', 'files.ts')),
		// Browser-side compilation worker (prototype), emitted as
		// js/typad-typst-worker.mjs and started with new Worker(..., { type: 'module' }).
		'typst-worker': resolve(join('src', 'editor', 'typstWorker.ts')),
	},
	{
		createEmptyCSSEntryPoints: true,
		extractLicenseInformation: true,
		thirdPartyLicense: false,
		config: {
			plugins: [typstWasmAssets()],
		},
	},
)
