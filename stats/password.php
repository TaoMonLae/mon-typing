<?php

declare(strict_types=1);

const PASSWORD_FILE = DATA_FOLDER . '/mon-typing-stats-password.txt';
const SHORTEST_PASSWORD = 12;

function sentPassword(): ?string
{
    if (isset($_SERVER['PHP_AUTH_PW'])) {
        return $_SERVER['PHP_AUTH_PW'];
    }
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Basic\s+(\S+)$/i', $header, $found)) {
        return null;
    }
    $parts = explode(':', (string) base64_decode($found[1]), 2);
    return $parts[1] ?? null;
}

function savedPassword(): string
{
    return is_file(PASSWORD_FILE) ? trim((string) file_get_contents(PASSWORD_FILE)) : '';
}

function isHashed(string $saved): bool
{
    return password_get_info($saved)['algo'] !== null;
}

function isReady(string $saved): bool
{
    return isHashed($saved) || strlen($saved) >= SHORTEST_PASSWORD;
}

function isRight(string $saved, string $sent): bool
{
    if (isHashed($saved)) {
        return password_verify($sent, $saved);
    }
    if (!hash_equals($saved, $sent)) {
        return false;
    }
    file_put_contents(PASSWORD_FILE, password_hash($sent, PASSWORD_DEFAULT), LOCK_EX);
    return true;
}
