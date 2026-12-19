<?php
declare(strict_types=1);

namespace HerShield\Admin;

use HerShield\Http\ErroHttp;
use PDO;

/**
 * Login do painel. Mensagem única para e-mail inexistente e senha errada, e
 * password_verify sempre executado (mesmo sem admin), para o tempo de resposta
 * não revelar quais e-mails existem. Nada de e-mail ou senha em log.
 */
final class Login
{

    public function __construct(private PDO $pdo)
    {
    }

    /**
     * Hashes CONSTANTES de senhas aleatórias descartadas (ninguém as conhece),
     * bcrypt nos custos 10 a 13. O PHP 8.2 usa custo 10 em PASSWORD_DEFAULT; o
     * 8.4 usa 12. Para e-mail inexistente, o login roda só UM password_verify
     * contra o hash do custo atual: o tempo fica igual ao de uma senha errada de
     * um admin real (o login regrava os hashes reais no custo atual), e não
     * revela quais e-mails existem. Nada é gerado por requisição.
     */
    private const HASHES_FALSOS = [
        '$2y$10$bJDl/4YnmOQkg0JQE5Cc4uAKqlyCT7PGT7PKLj/g479yTAHx1rbne',
        '$2y$11$vZkInzUQrthOKuoXJ4TbmuKFnW/yTzKLmFLOYmy07HIYj.bTd2gia',
        '$2y$12$XWCRn5k.RFo7TRKVa9PJR.8aW6bINpyLo5JFJAjQg3qA6jU.QvCPa',
        '$2y$13$AV61ApnvyaRMfPvsabn.z.A.IzTQf1wH.ec41jlPObxABt9n1HZYS',
    ];

    /** O hash falso no custo de PASSWORD_DEFAULT (o de custo 10, se nenhum bater). */
    private static function hashFalso(): string
    {
        foreach (self::HASHES_FALSOS as $hash) {
            if (!password_needs_rehash($hash, PASSWORD_DEFAULT)) {
                return $hash;
            }
        }
        return self::HASHES_FALSOS[0];
    }

    /**
     * @param array<string,mixed> $corpo {email, senha}
     * @return array{admin_id:int, ponto_id:?int}
     * @throws ErroHttp 400 requisicao_invalida, 401 credenciais_invalidas
     */
    public function verificar(array $corpo): array
    {
        $email = $corpo['email'] ?? null;
        $senha = $corpo['senha'] ?? null;
        if (!is_string($email) || !is_string($senha) || $email === '' || $senha === ''
            || strlen($email) > 191 || strlen($senha) > 1024
            || array_diff(array_keys($corpo), ['email', 'senha']) !== []) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }

        $st = $this->pdo->prepare('SELECT id, senha_hash, ponto_id FROM administradores WHERE email = ?');
        $st->execute([trim($email)]);
        $admin = $st->fetch();

        $ok = password_verify($senha, $admin === false ? self::hashFalso() : (string) $admin['senha_hash']);
        if ($admin === false || !$ok) {
            throw new ErroHttp(401, 'credenciais_invalidas');
        }

        if (password_needs_rehash((string) $admin['senha_hash'], PASSWORD_DEFAULT)) {
            $this->pdo->prepare('UPDATE administradores SET senha_hash = ? WHERE id = ?')
                ->execute([password_hash($senha, PASSWORD_DEFAULT), (int) $admin['id']]);
        }
        return [
            'admin_id' => (int) $admin['id'],
            'ponto_id' => $admin['ponto_id'] === null ? null : (int) $admin['ponto_id'],
        ];
    }
}
