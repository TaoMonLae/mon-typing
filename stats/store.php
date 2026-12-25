<?php

declare(strict_types=1);

const DATA_FOLDER = __DIR__ . '/../..';
const COUNT_FILE = DATA_FOLDER . '/mon-typing-downloads.json';
const DETAIL_FILE = DATA_FOLDER . '/mon-typing-download-details.json';
const RECENT_DAYS = 30;

function openStore(string $path)
{
    $file = @fopen($path, 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        throw new RuntimeException('The count can’t be opened.');
    }
    return $file;
}

function readStore($file): array
{
    $saved = stream_get_contents($file);
    if ($saved === '') {
        return [];
    }
    $days = json_decode($saved, true);
    if (!is_array($days)) {
        throw new RuntimeException('The count can’t be read.');
    }
    return $days;
}

function writeStore($file, array $days): void
{
    $text = json_encode($days, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    rewind($file);
    if (fwrite($file, $text) !== strlen($text)) {
        throw new RuntimeException('The count can’t be saved.');
    }
    ftruncate($file, strlen($text));
}

function loadDays(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $file = openStore($path);
    try {
        return readStore($file);
    } finally {
        fclose($file);
    }
}

function changeDays(string $path, callable $change): array
{
    $file = openStore($path);
    try {
        $days = $change(readStore($file));
        writeStore($file, $days);
        return $days;
    } finally {
        fclose($file);
    }
}

function firstRecentDay(): string
{
    return gmdate('Y-m-d', time() - (RECENT_DAYS - 1) * 86400);
}

function recentOnly(array $days): array
{
    $first = firstRecentDay();
    return array_filter($days, fn(string $day): bool => $day >= $first, ARRAY_FILTER_USE_KEY);
}
