<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Controller;

use OCA\Typad\Controller\PageController;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IRequest;
use PHPUnit\Framework\TestCase;

final class PageControllerTest extends TestCase {
	public function testIndexRendersTheMainTemplate(): void {
		$request = $this->createMock(IRequest::class);
		$controller = new PageController('typad', $request);

		$response = $controller->index();

		$this->assertInstanceOf(TemplateResponse::class, $response);
		$this->assertSame('typad', $response->getApp());
		$this->assertSame('index', $response->getTemplateName());
		$this->assertSame(TemplateResponse::RENDER_AS_USER, $response->getRenderAs());
		$this->assertSame(200, $response->getStatus());
	}
}
