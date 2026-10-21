<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageStorageService
{
    public function store(UploadedFile $file, string $directory): string
    {
        $directory = trim($directory, '/');
        $relativeDirectory = 'img/'.$directory;
        $destination = public_path($relativeDirectory);
        File::ensureDirectoryExists($destination);

        $extension = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'jpg');
        $filename = Str::uuid()->toString().'.'.$extension;
        $relativePath = $relativeDirectory.'/'.$filename;
        $contents = (string) file_get_contents($file->getRealPath());

        // La copia pública funciona sin `storage:link`; la copia del disco
        // conserva compatibilidad con procesos y pruebas que leen ese disco.
        File::put($destination.DIRECTORY_SEPARATOR.$filename, $contents);
        Storage::disk('public')->put($relativePath, $contents);

        return $relativePath;
    }

    public function url(?string $path): ?string
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return null;
        }

        if ($this->usesLegacyPublicImage($path)) {
            return '/'.$this->legacyPublicPath($path);
        }

        
        return '/storage/'.$path;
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

    /**
     * DomPDF no lee URLs de /storage. Convierte el archivo local a data URI
     * (JPEG si la foto es WebP, porque GD/DomPDF no siempre lo soportan).
     */
    public function toPdfDataUri(?string $path): ?string
    {
        $imagePath = $this->path($path);

        if (! $imagePath || ! is_file($imagePath)) {
            return null;
        }

        $imageInfo = @getimagesize($imagePath);
        $mime = $imageInfo['mime'] ?? '';
        $isWebp = $mime === 'image/webp' || str_ends_with(strtolower($imagePath), '.webp');

        if ($isWebp) {
            return $this->webpToJpegDataUri($imagePath);
        }

        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/gif'], true)) {
            return null;
        }

        return 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($imagePath));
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

            Storage::disk('public')->delete($path);

            return;
        }

        Storage::disk('public')->delete($path);
    }

    private function webpToJpegDataUri(string $imagePath): ?string
    {
        if (function_exists('imagecreatefromwebp')) {
            $gd = @imagecreatefromwebp($imagePath);

            if ($gd) {
                ob_start();
                imagejpeg($gd, null, 82);
                imagedestroy($gd);

                return 'data:image/jpeg;base64,'.base64_encode((string) ob_get_clean());
            }
        }

        if (class_exists(\Imagick::class)) {
            try {
                $imagick = new \Imagick($imagePath);
                $imagick->setImageFormat('jpeg');
                $imagick->setImageCompressionQuality(82);
                $blob = $imagick->getImageBlob();
                $imagick->clear();

                return 'data:image/jpeg;base64,'.base64_encode($blob);
            } catch (\Throwable $e) {
                return null;
            }
        }

        return null;
    }

    private function normalizePath(?string $path): ?string
    {
        $path = trim((string) $path);

        if ($path === '') {
            return null;
        }

        $path = ltrim($path, '/');

        // Algunas filas antiguas guardaron la URL pública (/storage/equipajes/...).
        if (str_starts_with($path, 'storage/')) {
            $path = substr($path, strlen('storage/'));
        }

        return $path;
    }

    private function usesLegacyPublicImage(string $path): bool
    {
        if (str_starts_with($path, 'img/')) {
            return true;
        }

        return is_file(public_path($this->legacyPublicPath($path)))
            || ! Storage::disk('public')->exists($path);
    }

    private function legacyPublicPath(string $path): string
    {
        if (str_starts_with($path, 'img/')) {
            return $path;
        }

        return 'img/'.ltrim($path, '/');
    }
}
