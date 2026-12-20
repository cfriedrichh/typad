<?php

declare(strict_types=1);

$serverBootstrap = __DIR__ . '/../../../tests/bootstrap.php';

if (is_file($serverBootstrap)) {
	require_once $serverBootstrap;
	require_once __DIR__ . '/../vendor/autoload.php';

	\OC_App::loadApp(OCA\Typad\AppInfo\Application::APP_ID);
	OC_Hook::clear();
} else {
	// Standalone runs (outside a Nextcloud server checkout): use the composer
	// autoloader and the OCP stubs from nextcloud/ocp.
	require_once __DIR__ . '/../vendor/autoload.php';

	spl_autoload_register(static function (string $class): void {
		if (!str_starts_with($class, 'OCP\\') && !str_starts_with($class, 'NCU\\')) {
			return;
		}
		$file = __DIR__ . '/../vendor/nextcloud/ocp/' . str_replace('\\', '/', $class) . '.php';
		if (is_file($file)) {
			require_once $file;
		}
	});
}
