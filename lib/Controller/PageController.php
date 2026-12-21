<?php

declare(strict_types=1);

namespace OCA\Typad\Controller;

use OCA\Typad\AppInfo\Application;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\OpenAPI;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\TemplateResponse;

/**
 * @psalm-suppress UnusedClass
 */
class PageController extends Controller {
	#[NoCSRFRequired]
	#[NoAdminRequired]
	#[OpenAPI(OpenAPI::SCOPE_IGNORE)]
	#[FrontpageRoute(verb: 'GET', url: '/')]
	public function index(): TemplateResponse {
		$response = new TemplateResponse(Application::APP_ID, 'index');

		// Prototype: narrowly scoped CSP additions for optional browser-side
		// Typst compilation. Nextcloud merges this policy with its default
		// policy for this response only (see CSPMiddleware); other pages are
		// unaffected. 'wasm-unsafe-eval' permits WebAssembly compilation and
		// worker-src 'self' permits same-origin workers. No general
		// 'unsafe-eval' is added.
		$policy = new ContentSecurityPolicy();
		$policy->allowEvalWasm();
		$policy->addAllowedWorkerSrcDomain("'self'");

		$response->setContentSecurityPolicy($policy);

		return $response;
	}
}
