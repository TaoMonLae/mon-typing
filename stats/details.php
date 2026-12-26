<?php

declare(strict_types=1);

const UNKNOWN = 'Unknown';
const DIRECT = 'Direct or unknown';
const OTHER_WEBSITE = 'Other website';
const MOST_SOURCES = 50;
const OWN_HOST = 'montypingtutor.com';
const OLD_ZONES = [
    'Asia/Rangoon' => 'MM',
    'Asia/Calcutta' => 'IN',
    'Asia/Saigon' => 'VN',
    'Asia/Katmandu' => 'NP',
    'Asia/Dacca' => 'BD',
    'Europe/Kiev' => 'UA',
    'America/Buenos_Aires' => 'AR',
];
const BETA_SYSTEMS = ['windows' => 'Windows', 'linux' => 'Linux'];
const COMPUTERS = [
    'iPhone or iPad' => '/iPhone|iPad/',
    'Android' => '/Android/',
    'Windows' => '/Windows/',
    'Chromebook' => '/CrOS/',
    'Mac' => '/Macintosh/',
    'Linux' => '/Linux/',
];
const SOURCES = [
    'Facebook' => '/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$|^com\.facebook\./',
    'Google' => '/(^|\.)google(\.[a-z]{2,3}){1,2}$|^com\.google\./',
    'YouTube' => '/(^|\.)(youtube\.com|youtu\.be)$/',
    'TikTok' => '/(^|\.)tiktok\.com$/',
    'Instagram' => '/(^|\.)instagram\.com$/',
    'Telegram' => '/(^|\.)(t\.me|telegram\.org)$|^org\.telegram\./',
    'X' => '/(^|\.)(x\.com|twitter\.com|t\.co)$/',
    'GitHub' => '/(^|\.)github\.com$/',
];
const HOST = '/^(?=.{4,60}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/';

function firstMatch(array $patterns, string $text): ?string
{
    foreach ($patterns as $name => $pattern) {
        if (preg_match($pattern, $text)) {
            return $name;
        }
    }
    return null;
}

function countryOf(mixed $zone): string
{
    if (!is_string($zone) || strlen($zone) > 64) {
        return UNKNOWN;
    }
    try {
        $code = OLD_ZONES[$zone] ?? (new DateTimeZone($zone))->getLocation()['country_code'] ?? '';
    } catch (Exception) {
        return UNKNOWN;
    }
    return preg_match('/^[A-Z]{2}$/', $code) ? $code : UNKNOWN;
}

function sourceOf(mixed $host): string
{
    $host = is_string($host) ? strtolower($host) : '';
    if (!preg_match(HOST, $host) || preg_match('/(^|\.)' . preg_quote(OWN_HOST, '/') . '$/', $host)) {
        return DIRECT;
    }
    return firstMatch(SOURCES, $host) ?? preg_replace('/^(www|m)\./', '', $host);
}

function versionOf(string $release, mixed $app): string
{
    $system = is_string($app) ? BETA_SYSTEMS[$app] ?? null : null;
    $name = strtoupper($system ?? 'mac') . '_RELEASE';
    $pattern = '/' . $name . ' = \{[^}]*version: "(\d+\.\d+\.\d+(-beta\.\d+)?)"/';
    if (!preg_match($pattern, $release, $found)) {
        return UNKNOWN;
    }
    return $system ? "$system $found[1]" : $found[1];
}

function describeDownload(array $sent, string $agent, string $release): array
{
    return [
        'country' => countryOf($sent['timeZone'] ?? null),
        'version' => versionOf($release, $sent['app'] ?? null),
        'computer' => firstMatch(COMPUTERS, $agent) ?? UNKNOWN,
        'source' => sourceOf($sent['source'] ?? null),
    ];
}

function addDetails(array $days, string $day, array $details): array
{
    foreach ($details as $kind => $value) {
        $counts = $days[$day][$kind] ?? [];
        if ($kind === 'source' && !isset($counts[$value]) && count($counts) >= MOST_SOURCES) {
            $value = OTHER_WEBSITE;
        }
        $days[$day][$kind][$value] = ($counts[$value] ?? 0) + 1;
    }
    return $days;
}
