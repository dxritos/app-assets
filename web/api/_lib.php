<?php
declare(strict_types=1);

// Recomendo apontar PLAYTV_DB para fora da pasta pública.
define('DB_PATH', getenv('PLAYTV_DB') ?: __DIR__ . '/../data/playtv.sqlite');
const MAX_PLAYLISTS = 20;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    if (!is_dir(dirname(DB_PATH))) mkdir(dirname(DB_PATH), 0770, true);
    $pdo = new PDO('sqlite:' . DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    $pdo->exec(<<<SQL
        CREATE TABLE IF NOT EXISTS devices (
            mac TEXT PRIMARY KEY,
            key_hash TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            last_seen INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS playlists (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mac TEXT NOT NULL REFERENCES devices(mac) ON DELETE CASCADE,
            name TEXT NOT NULL,
            type TEXT NOT NULL CHECK (type IN ('m3u','xtream')),
            url TEXT NOT NULL DEFAULT '',
            dns TEXT NOT NULL DEFAULT '',
            username TEXT NOT NULL DEFAULT '',
            password TEXT NOT NULL DEFAULT '',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_playlists_mac ON playlists(mac);
        CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);
    SQL);
    return $pdo;
}

function out(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $msg, int $code = 400): never
{
    out(['error' => $msg], $code);
}

function body(): array
{
    if (!str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) fail('Content-Type inválido.', 415);
    $d = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($d) ? $d : [];
}

function normalize_mac(string $s): ?string
{
    $hex = strtoupper(preg_replace('/[^0-9a-fA-F]/', '', $s));
    if (strlen($hex) !== 12) return null;
    return implode(':', str_split($hex, 2));
}

function valid_key(string $k): bool
{
    return (bool) preg_match('/^\d{6}$/', $k);
}

function normalize_url(string $u, bool $stripSlash): string
{
    $u = trim($u);
    if ($u !== '' && !preg_match('#^https?://#i', $u)) $u = 'http://' . $u;
    return $stripSlash ? rtrim($u, '/') : $u;
}

function start_session(): void
{
    $https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    session_name('playtv');
    session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 30, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

function require_mac(): string
{
    start_session();
    $mac = $_SESSION['mac'] ?? null;
    if (!$mac) fail('Sessão expirada. Entre novamente.', 401);
    $st = db()->prepare('SELECT 1 FROM devices WHERE mac = ?');
    $st->execute([$mac]);
    if (!$st->fetchColumn()) fail('Dispositivo não encontrado.', 401);
    return $mac;
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

function playlist_row(array $r): array
{
    return [
        'id' => (int) $r['id'], 'name' => $r['name'], 'type' => $r['type'],
        'url' => $r['url'], 'dns' => $r['dns'], 'user' => $r['username'], 'pass' => $r['password'],
        'updatedAt' => (int) $r['updated_at'],
    ];
}

function list_playlists(string $mac): array
{
    $st = db()->prepare('SELECT * FROM playlists WHERE mac = ? ORDER BY id');
    $st->execute([$mac]);
    return array_map('playlist_row', $st->fetchAll());
}

function too_many_attempts(): bool
{
    $pdo = db();
    $pdo->prepare('DELETE FROM attempts WHERE at < ?')->execute([time() - 900]);
    $st = $pdo->prepare('SELECT COUNT(*) FROM attempts WHERE ip = ?');
    $st->execute([client_ip()]);
    return (int) $st->fetchColumn() >= 10;
}

function record_attempt(): void
{
    db()->prepare('INSERT INTO attempts (ip, at) VALUES (?, ?)')->execute([client_ip(), time()]);
}
