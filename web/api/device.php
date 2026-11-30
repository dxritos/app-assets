<?php
// Chamado pela TV: registra o dispositivo (1º acesso) e devolve as listas.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

$mac = normalize_mac((string) ($_GET['mac'] ?? ''));
$key = (string) ($_GET['key'] ?? '');
if (!$mac || !valid_key($key)) fail('Parâmetros inválidos.');

$pdo = db();
$st = $pdo->prepare('SELECT key_hash FROM devices WHERE mac = ?');
$st->execute([$mac]);
$hash = $st->fetchColumn();
$now = time();

if ($hash === false) {
    $pdo->prepare('INSERT INTO devices (mac, key_hash, created_at, last_seen) VALUES (?, ?, ?, ?)')
        ->execute([$mac, password_hash($key, PASSWORD_DEFAULT), $now, $now]);
} elseif (!password_verify($key, $hash)) {
    if (too_many_attempts()) fail('Muitas tentativas. Aguarde alguns minutos.', 429);
    record_attempt();
    fail('Senha do dispositivo não confere.', 403);
} else {
    $pdo->prepare('UPDATE devices SET last_seen = ? WHERE mac = ?')->execute([$now, $mac]);
}

out(['mac' => $mac, 'playlists' => list_playlists($mac)]);
