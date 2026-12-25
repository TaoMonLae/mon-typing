<?php

declare(strict_types=1);

require __DIR__ . '/store.php';
require __DIR__ . '/password.php';

const KINDS = [
    'country' => 'Country',
    'source' => 'Where they came from',
    'computer' => 'Computer',
    'version' => 'App version',
];

function text(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE);
}

function stop(int $status, string $title, string $message): never
{
    http_response_code($status);
    require __DIR__ . '/message.php';
    exit;
}

function totalsOf(array $details, string $kind): array
{
    $totals = [];
    foreach ($details as $day) {
        foreach ($day[$kind] ?? [] as $value => $number) {
            $totals[$value] = ($totals[$value] ?? 0) + $number;
        }
    }
    arsort($totals);
    return $totals;
}

function lastDays(array $days): array
{
    $last = [];
    for ($i = RECENT_DAYS - 1; $i >= 0; $i--) {
        $day = gmdate('Y-m-d', time() - $i * 86400);
        $last[$day] = $days[$day] ?? 0;
    }
    return $last;
}

function sendTable(array $days, array $details): never
{
    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="mon-typing-downloads-' . gmdate('Y-m-d') . '.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\u{FEFF}");
    $write = fn(array $row) => fputcsv($out, $row, escape: '');
    $write(['Date', 'Detail', 'Value', 'Downloads']);
    foreach ($days as $day => $number) {
        $write([$day, 'All downloads', '', $number]);
        foreach (KINDS as $kind => $name) {
            foreach ($details[$day][$kind] ?? [] as $value => $count) {
                $write([$day, $name, $value, $count]);
            }
        }
    }
    exit;
}

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'");

$saved = savedPassword();
if (!isReady($saved)) {
    stop(503, 'Not set up yet', 'Save a password of at least ' . SHORTEST_PASSWORD . ' characters in mon-typing-stats-password.txt, one folder above the website.');
}
$sent = sentPassword();
if ($sent === null || !isRight($saved, $sent)) {
    if ($sent !== null) {
        sleep(1);
    }
    header('WWW-Authenticate: Basic realm="Mon Typing downloads", charset="UTF-8"');
    stop(401, 'Password needed', 'Reload the page and enter the password. Any user name works.');
}

try {
    $days = loadDays(COUNT_FILE);
    $details = loadDays(DETAIL_FILE);
} catch (RuntimeException $error) {
    stop(500, 'The numbers can’t be read', $error->getMessage());
}
ksort($days);
if (($_GET['format'] ?? '') === 'csv') {
    sendTable($days, $details);
}
$all = ($_GET['period'] ?? '') === 'all';
$shown = $all ? $details : recentOnly($details);
$recentDays = lastDays($days);
$most = max(1, ...array_values($recentDays));
require __DIR__ . '/page.php';
