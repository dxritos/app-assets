<?php
// Login do site com MAC + senha do dispositivo.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $mac = require_mac();
    $st = db()->prepare('SELECT last_seen FROM devices WHERE mac = ?');
    $st->execute([$mac]);
    out(['mac' => $mac, 'lastSeen' => (int) $st->fetchColumn()]);
}

if ($method === 'DELETE') {
    start_session();
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);
}

if ($method !== 'POST') fail('Método não permitido.', 405);

$d = body();
$pdo = db();
if (too_many_attempts()) fail('Muitas tentativas. Aguarde alguns minutos.', 429);

$mac = normalize_mac((string) ($d['mac'] ?? ''));
$key = (string) ($d['key'] ?? '');
if (!$mac) fail('Endereço MAC inválido.');
if (!valid_key($key)) fail('A senha do dispositivo tem 6 dígitos.');

$st = $pdo->prepare('SELECT key_hash FROM devices WHERE mac = ?');
$st->execute([$mac]);
$hash = $st->fetchColumn();

if ($hash === false || !password_verify($key, $hash)) {
    record_attempt();
    if ($hash === false) fail('Dispositivo não encontrado. Abra o PlayTV na TV e confira o MAC.', 404);
    fail('Senha do dispositivo incorreta.', 401);
}

start_session();
session_regenerate_id(true);
$_SESSION['mac'] = $mac;
$st = $pdo->prepare('SELECT last_seen FROM devices WHERE mac = ?');
$st->execute([$mac]);
out(['mac' => $mac, 'lastSeen' => (int) $st->fetchColumn()]);
