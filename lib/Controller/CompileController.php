<?php

declare(strict_types=1);

namespace OCA\Typad\Controller;

use OCA\Typad\Service\TypstService;
use OCA\Typad\Util\JsonBody;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;

class CompileController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly TypstService $typst,
	) {
		parent::__construct($appName, $request);
	}

	/**
	 * Compile a Typst source (and its sibling files) server-side.
	 *
	 * Expects a JSON body:
	 * { source, format: 'pdf'|'svg', files: [{name, content, binary}] }
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/compile')]
	public function compile(): JSONResponse | DataDownloadResponse {
		$data = JsonBody::read();

		$source = $data['source'] ?? null;
		$format = $data['format'] ?? 'pdf';
		$files = is_array($data['files'] ?? null) ? $data['files'] : [];

		if (!is_string($source) || $source === '') {
			return $this->errorResponse('No source provided');
		}

		try {
			if ($format === 'svg') {
				$svg = $this->typst->compileToSvg($source, $files);
				return new JSONResponse(['ok' => true, 'svg' => $svg]);
			}

			$pdf = $this->typst->compileToPdf($source, $files);
			return new DataDownloadResponse($pdf, 'document.pdf', 'application/pdf');
		} catch (\Throwable $e) {
			return $this->errorResponse($e->getMessage());
		}
	}

	private function errorResponse(string $message): JSONResponse {
		return new JSONResponse(
			['ok' => false, 'error' => $message],
			Http::STATUS_BAD_REQUEST,
		);
	}
}
