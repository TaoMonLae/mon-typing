<?php

declare(strict_types=1);

const COUNT_FILE = __DIR__ . '/../mon-typing-downloads.json';
const APP_FILES = __DIR__ . '/downloads/*.dmg';
const RELEASE_FILE = __DIR__ . '/release.js';
const RECENT_DAYS = 30;

function answer(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    exit(json_encode($body));
}

function openCounts()
{
    $file = @fopen(COUNT_FILE, 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        answer(500, ['error' => 'The count can’t be opened.']);
    }
    return $file;
}

function readDays($file): array
{
    $saved = stream_get_contents($file);
    if ($saved === '') {
        return [];
    }
    $days = json_decode($saved, true);
    if (!is_array($days)) {
        answer(500, ['error' => 'The count can’t be read.']);
    }
    return $days;
}

function writeDays($file, array $days): void
{
    $text = json_encode($days);
    rewind($file);
    if (fwrite($file, $text) !== strlen($text)) {
        answer(500, ['error' => 'The count can’t be saved.']);
    }
    ftruncate($file, strlen($text));
}

function summary(array $days): array
{
    $firstRecentDay = gmdate('Y-m-d', time() - (RECENT_DAYS - 1) * 86400);
    $isRecent = fn(string $day): bool => $day >= $firstRecentDay;
    return [
        'total' => array_sum($days),
        'recent' => array_sum(array_filter($days, $isRecent, ARRAY_FILTER_USE_KEY)),
    ];
}

$adding = $_SERVER['REQUEST_METHOD'] === 'POST';
$sentFrom = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
if ($adding && $sentFrom !== 'same-origin') {
    answer(403, ['error' => 'Downloads are only counted from this website.']);
}
$release = is_file(RELEASE_FILE) ? file_get_contents(RELEASE_FILE) : '';
if (!glob(APP_FILES) && !str_contains((string) $release, 'https://github.com/TaoMonLae/mon-typing/releases/download/')) {
    answer(404, ['error' => 'There is no app to download yet.']);
}

$file = openCounts();
$days = readDays($file);
if ($adding) {
    $today = gmdate('Y-m-d');
    $days[$today] = ($days[$today] ?? 0) + 1;
    writeDays($file, $days);
}
fclose($file);
answer(200, summary($days));
