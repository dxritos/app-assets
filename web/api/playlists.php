<?php
// CRUD das listas do dispositivo logado.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

$mac = require_mac();
$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];

function validated(array $d): array
{
    $name = trim((string) ($d['name'] ?? ''));
    $type = (string) ($d['type'] ?? '');
    if ($name === '' || mb_strlen($name) > 60) fail('Dê um nome à lista (até 60 caracteres).');
    if ($type === 'm3u') {
        $url = normalize_url((string) ($d['url'] ?? ''), false);
        if (!filter_var($url, FILTER_VALIDATE_URL)) fail('URL da lista inválida.');
        return [$name, $type, $url, '', '', ''];
    }
    if ($type === 'xtream') {
        $dns = normalize_url((string) ($d['dns'] ?? ''), true);
        $user = trim((string) ($d['user'] ?? ''));
        $pass = trim((string) ($d['pass'] ?? ''));
        if (!filter_var($dns, FILTER_VALIDATE_URL)) fail('DNS inválido. Ex.: http://servidor.com:8080');
        if ($user === '' || $pass === '') fail('Informe usuário e senha.');
        return [$name, $type, '', $dns, $user, $pass];
    }
    fail('Tipo de lista inválido.');
}

if ($method === 'GET') out(['playlists' => list_playlists($mac)]);

if ($method === 'POST') {
    $st = $pdo->prepare('SELECT COUNT(*) FROM playlists WHERE mac = ?');
    $st->execute([$mac]);
    if ((int) $st->fetchColumn() >= MAX_PLAYLISTS) fail('Limite de ' . MAX_PLAYLISTS . ' listas atingido.');
    $v = validated(body());
    $now = time();
    $pdo->prepare('INSERT INTO playlists (mac, name, type, url, dns, username, password, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$mac, ...$v, $now, $now]);
    out(['playlists' => list_playlists($mac)], 201);
}

if ($method === 'PUT') {
    $d = body();
    $v = validated($d);
    $st = $pdo->prepare('UPDATE playlists SET name=?, type=?, url=?, dns=?, username=?, password=?, updated_at=? WHERE id=? AND mac=?');
    $st->execute([...$v, time(), (int) ($d['id'] ?? 0), $mac]);
    if (!$st->rowCount()) fail('Lista não encontrada.', 404);
    out(['playlists' => list_playlists($mac)]);
}

if ($method === 'DELETE') {
    $st = $pdo->prepare('DELETE FROM playlists WHERE id = ? AND mac = ?');
    $st->execute([(int) ($_GET['id'] ?? 0), $mac]);
    if (!$st->rowCount()) fail('Lista não encontrada.', 404);
    out(['playlists' => list_playlists($mac)]);
}

fail('Método não permitido.', 405);
