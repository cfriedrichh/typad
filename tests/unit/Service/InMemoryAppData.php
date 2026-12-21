<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Service;

use OCP\Files\IAppData;
use OCP\Files\NotFoundException;
use OCP\Files\SimpleFS\ISimpleFile;
use OCP\Files\SimpleFS\ISimpleFolder;

/**
 * Minimal in-memory implementation of the app-data filesystem used by
 * FontService, so its behaviour can be tested without a Nextcloud server.
 */
final class InMemoryAppData implements IAppData {
	/** @var array<string, InMemoryFolder> */
	public array $folders = [];

	public function getFolder(string $name): ISimpleFolder {
		if (!isset($this->folders[$name])) {
			throw new NotFoundException("Folder $name not found");
		}
		return $this->folders[$name];
	}

	public function getDirectoryListing(): array {
		return array_values($this->folders);
	}

	public function newFolder(string $name): ISimpleFolder {
		$this->folders[$name] = new InMemoryFolder($name);
		return $this->folders[$name];
	}
}

final class InMemoryFolder implements ISimpleFolder {
	/** @var array<string, InMemoryFile> */
	public array $files = [];

	/** @var array<string, InMemoryFolder> */
	public array $subfolders = [];

	public function __construct(
		private string $name,
	) {
	}

	public function getDirectoryListing(): array {
		return array_values($this->files);
	}

	public function fileExists(string $name): bool {
		return isset($this->files[$name]);
	}

	public function getFile(string $name): ISimpleFile {
		if (!isset($this->files[$name])) {
			throw new NotFoundException("File $name not found");
		}
		return $this->files[$name];
	}

	public function newFile(string $name, $content = null): ISimpleFile {
		if (is_resource($content)) {
			$content = stream_get_contents($content);
		}
		$this->files[$name] = new InMemoryFile($name, (string)$content, $this);
		return $this->files[$name];
	}

	public function delete(): void {
		$this->files = [];
		$this->subfolders = [];
	}

	public function getName(): string {
		return $this->name;
	}

	public function getFolder(string $name): ISimpleFolder {
		if (!isset($this->subfolders[$name])) {
			throw new NotFoundException("Folder $name not found");
		}
		return $this->subfolders[$name];
	}

	public function newFolder(string $path): ISimpleFolder {
		$this->subfolders[$path] = new InMemoryFolder($path);
		return $this->subfolders[$path];
	}

	public function removeFile(string $name): void {
		unset($this->files[$name]);
	}
}

final class InMemoryFile implements ISimpleFile {
	public function __construct(
		private string $name,
		private string $content,
		private ?InMemoryFolder $folder = null,
	) {
	}

	public function getName(): string {
		return $this->name;
	}

	public function getSize(): int|float {
		return strlen($this->content);
	}

	public function getETag(): string {
		return md5($this->content);
	}

	public function getMTime(): int {
		return 0;
	}

	public function getContent(): string {
		return $this->content;
	}

	public function putContent($data): void {
		if (is_resource($data)) {
			$data = stream_get_contents($data);
		}
		$this->content = (string)$data;
	}

	public function delete(): void {
		$this->folder?->removeFile($this->name);
	}

	public function getMimeType(): string {
		return 'application/octet-stream';
	}

	public function getExtension(): string {
		return pathinfo($this->name, PATHINFO_EXTENSION);
	}

	public function read() {
		return false;
	}

	public function write() {
		return false;
	}
}
