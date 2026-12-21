import { createAppConfig } from '@nextcloud/vite-config'
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Prototype: self-host the @jsfi/typst-wasm compiler module and Typst's
 * default fonts as same-origin static assets under js/typst-assets/, so
 * browser-side compilation needs no CDN or external requests. The assets
 * are copied from node_modules on every build; js/ is gitignored.
 */
function typstWasmAssets(): Plugin {
	return {
		name: 'typad-typst-wasm-assets',
		apply: 'build',
		closeBundle() {
			const sourceDir = resolve('node_modules/@jsfi/typst-wasm')
			const targetDir = resolve('js/typst-assets')
			mkdirSync(join(targetDir, 'fonts'), { recursive: true })
			copyFileSync(
				join(sourceDir, 'typst_wasm_bg.wasm'),
				join(targetDir, 'typst_wasm_bg.wasm'),
			)
			const fontNames = readdirSync(join(sourceDir, 'fonts')).filter((name) =>
				/\.(otf|ttf|ttc)$/i.test(name),
			)
			for (const name of fontNames) {
				copyFileSync(
					join(sourceDir, 'fonts', name),
					join(targetDir, 'fonts', name),
				)
			}
			writeFileSync(join(targetDir, 'fonts.json'), JSON.stringify(fontNames))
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
