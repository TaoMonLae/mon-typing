<?php

declare(strict_types=1);

require __DIR__ . '/stats/store.php';
require __DIR__ . '/stats/details.php';

const APP_FILES = __DIR__ . '/downloads/*.dmg';
const RELEASE_FILE = __DIR__ . '/release.js';
const RELEASES = 'https://github.com/TaoMonLae/mon-typing/releases/download/';
const LONGEST_MESSAGE = 1000;

function answer(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    exit(json_encode($body));
}

function sentDetails(): array
{
    $sent = json_decode((string) file_get_contents('php://input', length: LONGEST_MESSAGE), true);
    return is_array($sent) ? $sent : [];
}

function saveDetails(string $day, string $release): void
{
    $agent = $_SERVER['HTTP_USER_AGENT'] ?? '';
    $details = describeDownload(sentDetails(), $agent, $release);
    try {
        changeDays(DETAIL_FILE, fn(array $days): array => addDetails($days, $day, $details));
    } catch (Throwable $error) {
        error_log('Download details: ' . $error->getMessage());
    }
}

$adding = $_SERVER['REQUEST_METHOD'] === 'POST';
$sentFrom = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
if ($adding && $sentFrom !== 'same-origin') {
    answer(403, ['error' => 'Downloads are only counted from this website.']);
}
$release = is_file(RELEASE_FILE) ? (string) file_get_contents(RELEASE_FILE) : '';
if (!glob(APP_FILES) && !str_contains($release, RELEASES)) {
    answer(404, ['error' => 'There is no app to download yet.']);
}

try {
    if ($adding) {
        $today = gmdate('Y-m-d');
        $days = changeDays(COUNT_FILE, function (array $days) use ($today): array {
            $days[$today] = ($days[$today] ?? 0) + 1;
            return $days;
        });
        saveDetails($today, $release);
    } else {
        $days = loadDays(COUNT_FILE);
    }
} catch (RuntimeException $error) {
    answer(500, ['error' => $error->getMessage()]);
}
answer(200, ['total' => array_sum($days), 'recent' => array_sum(recentOnly($days))]);
