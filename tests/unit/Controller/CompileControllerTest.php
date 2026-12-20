<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Controller;

use OCA\Typad\Controller\CompileController;
use OCA\Typad\Service\TypstService;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;
use PHPUnit\Framework\TestCase;

final class CompileControllerTest extends TestCase {
	public function testRejectsAnEmptyRequest(): void {
		$request = $this->createMock(IRequest::class);
		$typst = $this->createMock(TypstService::class);
		$typst->expects($this->never())->method('compileToPdf');
		$typst->expects($this->never())->method('compileToSvg');
		$controller = new CompileController('typad', $request, $typst);

		$response = $controller->compile();

		$this->assertInstanceOf(JSONResponse::class, $response);
		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'No source provided'], $response->getData());
	}
}
