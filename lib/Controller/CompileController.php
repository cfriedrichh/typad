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

/** @psalm-suppress UnusedClass */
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
	public function compile(): JSONResponse|DataDownloadResponse {
		$data = JsonBody::read();

		$source = $data['source'] ?? null;
		$format = 'pdf';
		if (isset($data['format']) && is_string($data['format'])) {
			$format = $data['format'];
		}
		$files = $this->readFiles($data['files'] ?? null);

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

	/**
	 * @return list<array{name: string, content: string, binary?: bool}>
	 */
	private function readFiles(mixed $rawFiles): array {
		if (!is_array($rawFiles)) {
			return [];
		}

		$files = [];
		foreach ($rawFiles as $rawFile) {
			if (!is_array($rawFile)) {
				continue;
			}
			$name = $rawFile['name'] ?? null;
			$content = $rawFile['content'] ?? null;
			if (!is_string($name) || !is_string($content)) {
				continue;
			}
			$files[] = [
				'name' => $name,
				'content' => $content,
				'binary' => !empty($rawFile['binary']),
			];
		}

		return $files;
	}

	private function errorResponse(string $message): JSONResponse {
		return new JSONResponse(
			['ok' => false, 'error' => $message],
			Http::STATUS_BAD_REQUEST,
		);
	}
}
