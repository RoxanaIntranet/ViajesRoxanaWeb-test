<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageStorageService
{
    public function store(UploadedFile $file, string $directory): string
    {
        $directory = trim($directory, '/');
        $extension = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'jpg');
        $filename = Str::uuid()->toString().'.'.$extension;

        // storage/app/public sí lo puede escribir el usuario de PHP.
        // public/img en el servidor no: por eso fallaba la subida.
        $stored = Storage::disk('public')->putFileAs($directory, $file, $filename);

        if ($stored === false) {
            throw new \RuntimeException('No se pudo guardar la imagen.');
        }

        return $stored;
    }

    public function url(?string $path): ?string
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return null;
        }

        // Fotos ya guardadas dentro de public/img.
        if (str_starts_with($path, 'img/') || is_file(public_path($path))) {
            return '/'.$path;
        }

        if (is_file(public_path($this->legacyPublicPath($path)))) {
            return '/'.$this->legacyPublicPath($path);
        }

        return '/media/'.$path;
    }

    public function path(?string $path): ?string
    {
        $path = $this->normalizePath($path);

        if ($path === null) {
            return null;
        }

        $publicFile = public_path($this->legacyPublicPath($path));

        if (is_file($publicFile)) {
            return $publicFile;
        }

        // Fotos guardadas antes, cuando el archivo vivía solo en storage.
        foreach ([$path, $this->legacyPublicPath($path)] as $storagePath) {
            if (Storage::disk('public')->exists($storagePath)) {
                return Storage::disk('public')->path($storagePath);
            }
        }

        return $publicFile;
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

        $publicFile = public_path($this->legacyPublicPath($path));

        if (is_file($publicFile)) {
            unlink($publicFile);
        }

        Storage::disk('public')->delete([$path, $this->legacyPublicPath($path)]);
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

    private function legacyPublicPath(string $path): string
    {
        if (str_starts_with($path, 'img/')) {
            return $path;
        }

        return 'img/'.ltrim($path, '/');
    }
}
