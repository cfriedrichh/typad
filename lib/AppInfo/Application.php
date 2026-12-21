<?php

declare(strict_types=1);

namespace OCA\Typad\AppInfo;

use OCA\Files\Event\LoadAdditionalScriptsEvent;
use OCA\Typad\Listener\LoadFilesScript;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\Files\IMimeTypeDetector;

class Application extends App implements IBootstrap {
	public const APP_ID = 'typad';

	private const MIME_TYPES = [
		'typ' => 'text/x-typst',
		'bib' => 'text/x-bibtex',
	];

	/** @psalm-suppress PossiblyUnusedMethod */
	public function __construct() {
		parent::__construct(self::APP_ID);
	}

	public function register(IRegistrationContext $context): void {
		// Load the Typad file-action script inside the Files app so .typ and
		// .bib files can be opened with Typad.
		$context->registerEventListener(
			LoadAdditionalScriptsEvent::class,
			LoadFilesScript::class,
		);
	}

	public function boot(IBootContext $context): void {
		// Recognise .typ and .bib files (best-effort; never break the app).
		try {
			/** @psalm-suppress DeprecatedInterface */
			$container = $context->getServerContainer();
			/** @var IMimeTypeDetector $detector */
			$detector = $container->get(IMimeTypeDetector::class);
			if (method_exists($detector, 'registerType')) {
				foreach (self::MIME_TYPES as $extension => $mimeType) {
					$detector->registerType($extension, $mimeType);
				}
			}
		} catch (\Throwable) {
			// Ignore — mimetype registration is optional.
		}
	}
}
