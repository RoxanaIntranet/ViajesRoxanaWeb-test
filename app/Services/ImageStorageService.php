<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class ImageStorageService
{
    public function store(UploadedFile $file, string $directory): string
    {
        return $file->store($directory, 'public');
    }

    public function url(?string $path): ?string
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return null;
        }

        if ($this->usesLegacyPublicImage($path)) {
            return '/' . $this->legacyPublicPath($path);
        }

        return Storage::disk('public')->url($path);
    }

    public function path(?string $path): ?string
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return null;
        }

        if ($this->usesLegacyPublicImage($path)) {
            return public_path($this->legacyPublicPath($path));
        }

        return Storage::disk('public')->path($path);
    }

    public function delete(?string $path): void
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return;
        }

        if ($this->usesLegacyPublicImage($path)) {
            $fullPath = public_path($this->legacyPublicPath($path));

            if (is_file($fullPath)) {
                unlink($fullPath);
            }

            return;
        }

        Storage::disk('public')->delete($path);
    }

    private function normalizePath(?string $path): ?string
    {
        $path = trim((string) $path);

        if ($path === '') {
            return null;
        }

        return ltrim($path, '/');
    }

    private function usesLegacyPublicImage(string $path): bool
    {
        if (str_starts_with($path, 'img/')) {
            return true;
        }

        return is_file(public_path($this->legacyPublicPath($path)))
            && !Storage::disk('public')->exists($path);
    }

    private function legacyPublicPath(string $path): string
    {
        if (str_starts_with($path, 'img/')) {
            return $path;
        }

        return 'img/' . ltrim($path, '/');
    }
}
