<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\AppInfo;

use OCA\Typad\AppInfo\Application;
use OCA\Typad\Listener\LoadFilesScript;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\Files\IMimeTypeDetector;
use OCP\IServerContainer;
use PHPUnit\Framework\TestCase;

final class ApplicationTest extends TestCase {
	private function applicationWithoutConstructor(): Application {
		$reflection = new \ReflectionClass(Application::class);
		/** @var Application $app */
		$app = $reflection->newInstanceWithoutConstructor();
		return $app;
	}

	public function testRegisterLoadsTheFilesScriptListener(): void {
		$context = $this->createMock(IRegistrationContext::class);
		$context->expects($this->once())->method('registerEventListener')->with(
			\OCA\Files\Event\LoadAdditionalScriptsEvent::class,
			LoadFilesScript::class,
		);

		$this->applicationWithoutConstructor()->register($context);
	}

	public function testBootRegistersMimeTypesWhenSupported(): void {
		$container = $this->createMock(IServerContainer::class);
		$detector = $this->createMock(IMimeTypeDetector::class);
		$container->expects($this->once())
			->method('get')
			->with(IMimeTypeDetector::class)
			->willReturn($detector);

		$context = $this->createMock(IBootContext::class);
		$context->method('getServerContainer')->willReturn($container);

		$this->applicationWithoutConstructor()->boot($context);
	}

	public function testBootIgnoresContainerErrors(): void {
		$context = $this->createMock(IBootContext::class);
		$context->method('getServerContainer')->willThrowException(new \RuntimeException('boom'));

		$this->applicationWithoutConstructor()->boot($context);

		$this->addToAssertionCount(1);
	}
}
