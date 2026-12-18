<?php
// =============================================================================
// HerShield: gera o hash de senha de um administrador (B4).
//
// Uso (num terminal interativo: PowerShell, cmd ou terminal Unix):
//   php database/scripts/gerar-hash-admin.php
//
// - Lê a senha SEM ECO, duas vezes, e confere se são iguais.
//     Windows: PowerShell Read-Host -AsSecureString.
//     Unix:    stty -echo.
// - Imprime em stdout SÓ o hash de password_hash(..., PASSWORD_DEFAULT).
//   Perguntas e erros vão para stderr, então dá para redirecionar o hash.
// - Nunca grava, loga nem passa a senha por argumento de linha de comando.
//
// No Git Bash (mintty) o terminal não é um console do Windows e a leitura sem
// eco falha: rode no PowerShell/cmd ou use `winpty php ...`.
// =============================================================================

declare(strict_types=1);

const TAMANHO_MINIMO = 12;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

function erro(string $msg): never
{
    fwrite(STDERR, $msg . PHP_EOL);
    exit(1);
}

function lerSemEcoWindows(string $pergunta): string
{
    // A senha volta pelo pipe de stdout do PowerShell, nunca por argumento.
    $ps = '$s = Read-Host -AsSecureString ' . "'" . $pergunta . "'" . '; '
        . '$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); '
        // Base64 dos bytes UTF-8: independe da página de código do console, então
        // uma senha com acento gera o mesmo hash que o navegador enviará.
        . 'try { [Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('
        . '[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)))) } '
        . 'finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }';
    $cmd = 'powershell -NoProfile -Command "' . $ps . '"';
    $proc = proc_open($cmd, [0 => STDIN, 1 => ['pipe', 'w'], 2 => STDERR], $pipes);
    if (!is_resource($proc)) {
        erro('Não foi possível abrir o PowerShell.');
    }
    $saida = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    $senha = $saida === false ? false : base64_decode(trim($saida), true);
    if (proc_close($proc) !== 0 || $senha === false) {
        erro('Falha ao ler a senha. Rode num terminal PowerShell ou cmd.');
    }
    return $senha;
}

function lerSemEcoUnix(string $pergunta): string
{
    fwrite(STDERR, $pergunta . ': ');
    shell_exec('stty -echo');
    try {
        $linha = fgets(STDIN);
    } finally {
        shell_exec('stty echo');   // se for interrompido com Ctrl+C, rode `stty echo`
        fwrite(STDERR, PHP_EOL);
    }
    return $linha === false ? '' : rtrim($linha, "\r\n");
}

function lerSenha(string $pergunta): string
{
    // Sem console interativo (pipe, redirecionamento, Git Bash/mintty) a leitura
    // sem eco não funciona e o PowerShell ficaria esperando: recusa logo.
    if (!stream_isatty(STDIN)) {
        erro('Rode num terminal interativo (PowerShell, cmd ou Unix; no Git Bash use winpty). A senha não pode vir de pipe.');
    }
    return PHP_OS_FAMILY === 'Windows' ? lerSemEcoWindows($pergunta) : lerSemEcoUnix($pergunta);
}

$senha = lerSenha('Senha do administrador');
if (mb_strlen($senha, 'UTF-8') < TAMANHO_MINIMO) {
    erro('A senha precisa ter pelo menos ' . TAMANHO_MINIMO . ' caracteres.');
}
$confirmacao = lerSenha('Repita a senha');
if (!hash_equals($senha, $confirmacao)) {
    erro('As senhas não conferem.');
}

$hash = password_hash($senha, PASSWORD_DEFAULT);

if (function_exists('sodium_memzero')) {
    sodium_memzero($senha);
    sodium_memzero($confirmacao);
}
unset($senha, $confirmacao);

fwrite(STDOUT, $hash . PHP_EOL);
