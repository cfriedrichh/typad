<?php

declare(strict_types=1);

use OCA\Typad\AppInfo\Application;
use OCP\Util;

$appId = Application::APP_ID;
Util::addScript($appId, $appId . '-main');
Util::addStyle($appId, $appId . '-main');

?>

<div id="typad"></div>
