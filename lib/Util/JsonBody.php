<?php

declare(strict_types=1);

namespace OCA\Typad\Util;

/**
 * Decode a JSON request body from `php://input`.
 */
final class JsonBody {
	/**
	 * @return array<string, mixed>
	 */
	public static function read(): array {
		$raw = file_get_contents('php://input');
		$data = $raw === false ? [] : json_decode($raw, true);

		return is_array($data) ? $data : [];
	}
}
