<?php
declare(strict_types=1);

namespace HerShield;

use DateTimeImmutable;
use HerShield\Admin\Estoque;
use HerShield\Admin\Indicadores;
use HerShield\Admin\Login;
use HerShield\Admin\Recursos;
use HerShield\Admin\Sessao;
use HerShield\Http\ErroHttp;
use HerShield\Http\Requisicao;
use HerShield\Http\Resposta;
use PDO;

/**
 * Front controller da API (rotas públicas e painel).
 *
 * Regras transversais:
 *  - Toda rota /api/admin/* (menos o login) exige sessão: sem ela, 401, até
 *    para caminhos que não existem (não revela as rotas do painel).
 *  - POST/PATCH do painel exigem Origin igual a CORS_ORIGIN ou à própria API.
 *  - Nenhuma rota aceita query string (decisão nº 12 e §3.4): nada da usuária em URL.
 *  - Toda resposta é JSON; erro inesperado vira 500 {"erro":"erro_interno"}.
 *  - O log de erro leva só a rota (padrão), o tipo da exceção e o código SQL.
 */
final class App
{
    /** [método, padrão, nome do handler] */
    private const ROTAS = [
        ['GET',   '#^/api/pontos$#',                         'listarPontos'],
        ['GET',   '#^/api/pontos/(\d{1,10})$#',              'detalharPonto'],
        ['POST',  '#^/api/reservas$#',                       'criarReserva'],
        ['POST',  '#^/api/reservas/cancelamento$#',          'cancelarReserva'],
        ['POST',  '#^/api/reservas/status$#',                'statusReserva'],
        ['POST',  '#^/api/tentativas-sem-opcao$#',           'registrarSemOpcao'],
        ['POST',  '#^/api/relatos$#',                        'criarRelato'],
        ['POST',  '#^/api/admin/login$#',                    'login'],
        ['POST',  '#^/api/admin/logout$#',                   'logout'],
        ['GET',   '#^/api/admin/sessao$#',                   'sessao'],
        ['POST',  '#^/api/admin/retiradas$#',                'retirada'],
        ['POST',  '#^/api/admin/reposicoes$#',               'reposicao'],
        ['PATCH', '#^/api/admin/pontos/(\d{1,10})/recursos$#', 'recursos'],
        ['GET',   '#^/api/admin/relatos$#',                  'listarRelatos'],
        ['PATCH', '#^/api/admin/relatos/(\d{1,19})$#',       'moderarRelato'],
        ['GET',   '#^/api/admin/indicadores$#',              'indicadores'],
        ['GET',   '#^/api/admin/estoque$#',                  'estoqueAdmin'],
    ];

    private const CAMINHO_LOGIN = '/api/admin/login';

    private ?PDO $pdo = null;
    private string $rota = 'desconhecida';
    /** @var array{admin_id:int, ponto_id:?int, expira_em:int}|null */
    private ?array $admin = null;

    /** @param array<string,mixed> $cfg */
    private function __construct(private array $cfg, private Requisicao $req)
    {
    }

    /** Ponto de entrada do index.php. */
    public static function executar(): void
    {
        $req = Requisicao::atual();
        try {
            $cfg = Config::carregar();
        } catch (ConfigInvalida $e) {
            error_log('config_invalida: ' . $e->getMessage());
            Resposta::erro(500, 'erro_interno');
            return;
        } catch (\Throwable $e) {
            error_log('config_invalida: ' . get_class($e));
            Resposta::erro(500, 'erro_interno');
            return;
        }
        (new self($cfg, $req))->atender();
    }

    private function atender(): void
    {
        $cors = $this->headersCors();
        try {
            // Fora de loopback, só HTTPS (o redirecionamento 80 → 443 fica no .htaccess do site).
            if (Seguranca::exigeHttps($_SERVER)) {
                throw new ErroHttp(403, 'https_obrigatorio');
            }
            if ($this->req->query !== '') {
                throw new ErroHttp(400, 'parametros_nao_aceitos');
            }
            [$handler, $params, $permitidos] = $this->resolver();
            if ($this->req->metodo === 'OPTIONS' && $permitidos !== []) {
                Resposta::json(204, null, $cors + [
                    'Access-Control-Allow-Methods' => implode(', ', array_unique($permitidos)) . ', OPTIONS',
                    'Access-Control-Allow-Headers' => 'Content-Type',
                    'Access-Control-Max-Age' => '600',
                ]);
                return;
            }
            // Painel: sessão antes de tudo (inclusive 404/405), menos no login.
            $caminho = $this->req->caminho;
            if (($caminho === '/api/admin' || str_starts_with($caminho, '/api/admin/')) && $caminho !== self::CAMINHO_LOGIN) {
                // Consultar a sessão não conta como atividade.
                $this->admin = (new Sessao($this->pdo(), $this->cfg))->exigir($handler !== 'sessao');
            }
            if ($handler === null) {
                throw $permitidos === []
                    ? new ErroHttp(404, 'nao_encontrado')
                    : new ErroHttp(405, 'metodo_nao_permitido', ['Allow' => implode(', ', $permitidos) . ', OPTIONS']);
            }
            [$status, $corpo] = $this->{$handler}(...$params);
            Resposta::json($status, $corpo, $cors);
        } catch (ErroHttp $e) {
            Resposta::erro($e->status, $e->erro, $cors + $e->headers, $e->extra);
        } catch (ConfigInvalida $e) {
            // Ex.: SESSION_SAVE_PATH inválido derruba só o painel. A mensagem diz a regra, nunca o valor.
            error_log('config_invalida: ' . $e->getMessage());
            Resposta::erro(500, 'erro_interno', $cors);
        } catch (\Throwable $e) {
            if ($this->pdo?->inTransaction()) {
                $this->pdo->rollBack();
            }
            // Sem mensagem da exceção (pode citar valores) e sem corpo da requisição.
            error_log(sprintf('erro_interno rota=%s tipo=%s sql=%s em %s:%d',
                $this->rota, get_class($e), Db::codigoMysql($e) ?? '-', basename($e->getFile()), $e->getLine()));
            Resposta::erro(500, 'erro_interno', $cors);
        }
    }

    /** @return array{0:?string, 1:list<string>, 2:list<string>} handler, parâmetros, métodos do caminho */
    private function resolver(): array
    {
        $permitidos = [];
        $achado = null;
        $params = [];
        foreach (self::ROTAS as [$metodo, $padrao, $handler]) {
            if (preg_match($padrao, $this->req->caminho, $m)) {
                $permitidos[] = $metodo;
                if ($metodo === $this->req->metodo) {
                    $achado = $handler;
                    $params = array_slice($m, 1);
                    $this->rota = $metodo . ' ' . $padrao;
                }
            }
        }
        return [$achado, $params, $permitidos];
    }

    /** CORS só para a origem do .env; outra origem não recebe header nenhum. */
    private function headersCors(): array
    {
        $origem = $this->cfg['cors_origin'];
        if ($origem === '' || $this->req->origem === '' || !hash_equals($origem, $this->req->origem)) {
            return $this->req->origem !== '' ? ['Vary' => 'Origin'] : [];
        }
        return ['Access-Control-Allow-Origin' => $origem, 'Vary' => 'Origin'];
    }

    private function pontos(): Pontos
    {
        return new Pontos($this->pdo(), (int) $this->cfg['ttl_reserva_min'], (int) $this->cfg['teto_reservas_pct']);
    }

    private function pdo(): PDO
    {
        return $this->pdo ??= Db::conectar($this->cfg);
    }

    /**
     * Entrada dos POST públicos, nesta ordem:
     *  1. Content-Type JSON (415) e Origin permitido (403): ANTES do rate limit,
     *     para que outro site não consiga gastar a cota de reservas da usuária;
     *  2. rate limit da ação (429), que conta inclusive JSON malformado.
     * Origin ausente (curl, mesma origem em navegador antigo) é aceito; presente,
     * tem de ser o CORS_ORIGIN ou a própria origem da API.
     */
    private function protegerPost(string $acao): void
    {
        $this->req->exigirJson();
        if ($this->req->origem !== '' && !$this->origemPermitida($this->req->origem)) {
            throw new ErroHttp(403, 'origem_nao_permitida');
        }
        $this->rateLimit($acao);
    }

    /**
     * Entrada dos POST/PATCH do painel: Origin OBRIGATÓRIO e permitido (403),
     * Content-Type JSON (415) e, se houver, o rate limit da ação. Com o cookie
     * SameSite=Strict, isso fecha o CSRF sem token.
     */
    private function protegerAdmin(?string $acao): void
    {
        if (!$this->origemPermitida($this->req->origem)) {
            throw new ErroHttp(403, 'origem_nao_permitida');
        }
        $this->req->exigirJson();
        if ($acao !== null) {
            $this->rateLimit($acao);
        }
    }

    private function origemPermitida(string $origem): bool
    {
        return $origem !== '' && (hash_equals(Requisicao::propriaOrigem(), $origem)
            || ($this->cfg['cors_origin'] !== '' && hash_equals($this->cfg['cors_origin'], $origem)));
    }

    /** @return array{admin_id:int, ponto_id:?int, expira_em:int} */
    private function admin(): array
    {
        return $this->admin ?? throw new ErroHttp(401, 'nao_autenticado');
    }

    private function rateLimit(string $acao): void
    {
        $ipHash = Seguranca::ipHash(Seguranca::ipCliente(), $this->cfg['rate_limit_pepper']);
        (new RateLimit($this->pdo(), $ipHash))->registrar($acao);
    }

    private static function agora(): DateTimeImmutable
    {
        return new DateTimeImmutable('now');
    }

    // ------------------------------------------------------------------ rotas

    /** GET /api/pontos: lista completa, sem filtro (o front filtra). */
    private function listarPontos(): array
    {
        $agora = self::agora();
        return [200, [
            'pontos' => $this->pontos()->listar($agora),
            'gerado_em' => $agora->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z'),
        ]];
    }

    /** GET /api/pontos/{id} */
    private function detalharPonto(string $id): array
    {
        $pid = Pontos::idInterno($id);
        $ponto = $pid === null ? null : $this->pontos()->buscar($pid, self::agora());
        if ($ponto === null) {
            throw new ErroHttp(404, 'ponto_inexistente');
        }
        return [200, ['ponto' => $ponto]];
    }

    /** POST /api/reservas {"ponto_id":"01"} → 201 {codigo, ponto_id, criada_em, expira_em} */
    private function criarReserva(): array
    {
        // Content-Type, Origin e o limite de TENTATIVAS antes do corpo; a cota de
        // reservas CRIADAS ('reserva') é gasta só no commit, dentro de Reservas::criar.
        $this->protegerPost('reserva_tentativa');
        $corpo = $this->req->corpoJson();
        self::somenteChaves($corpo, ['ponto_id']);
        $pid = Pontos::idInterno($corpo['ponto_id'] ?? null);
        if ($pid === null) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        $cota = new RateLimit($this->pdo(), Seguranca::ipHash(Seguranca::ipCliente(), $this->cfg['rate_limit_pepper']));
        $reserva = (new Reservas($this->pdo(), $this->cfg))->criar($pid, self::agora(), $cota);
        return [201, $reserva];
    }

    /** POST /api/reservas/cancelamento {"codigo":"482 913"} → 200 {"status":"cancelada"} */
    private function cancelarReserva(): array
    {
        $this->protegerPost('cancelamento');
        $corpo = $this->req->corpoJson();
        self::somenteChaves($corpo, ['codigo']);
        (new Reservas($this->pdo(), $this->cfg))->cancelar($corpo['codigo'] ?? null);
        return [200, ['status' => 'cancelada']];
    }

    /** POST /api/reservas/status {"codigo":"482 913"} → 200 {"status":"ativa|retirada|cancelada|expirada"} ou 404 neutro */
    private function statusReserva(): array
    {
        $this->protegerPost('status');
        $corpo = $this->req->corpoJson();
        self::somenteChaves($corpo, ['codigo']);
        return [200, ['status' => (new Reservas($this->pdo(), $this->cfg))->status($corpo['codigo'] ?? null)]];
    }

    /** POST /api/tentativas-sem-opcao {} ou {"necessidade":"kit"} → 201 */
    private function registrarSemOpcao(): array
    {
        $this->protegerPost('evento');
        $corpo = $this->req->corpoJson();
        // Só o tipo do evento: nenhum termo de busca, bairro ou filtro é aceito.
        self::somenteChaves($corpo, ['necessidade']);
        if (array_key_exists('necessidade', $corpo) && $corpo['necessidade'] !== 'kit') {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
        Eventos::registrar($this->pdo(), 'busca_sem_opcao', null);
        return [201, ['status' => 'registrado']];
    }

    /** POST /api/relatos {ponto_id, categorias_ids, descricao?, especificar_outros?} → 201 */
    private function criarRelato(): array
    {
        $this->protegerPost('relato');
        (new Relatos($this->pdo()))->criar($this->req->corpoJson());
        // Sem id: a ordem de chegada dos relatos não sai do painel.
        return [201, ['status' => 'recebido']];
    }

    // ------------------------------------------------------------------ painel

    /** POST /api/admin/login {email, senha} → 200 + cookie de sessão */
    private function login(): array
    {
        $this->protegerAdmin('login');
        $sessao = new Sessao($this->pdo(), $this->cfg);   // SESSION_SAVE_PATH inválido → 500 já aqui
        $admin = (new Login($this->pdo()))->verificar($this->req->corpoJson());
        $expira = $sessao->iniciar($admin['admin_id']);
        return [200, $this->dadosSessao($admin['ponto_id'], $expira)];
    }

    /** POST /api/admin/logout {} → 200 */
    private function logout(): array
    {
        $this->protegerAdmin(null);
        (new Sessao($this->pdo(), $this->cfg))->encerrar();
        return [200, ['autenticado' => false]];
    }

    /** GET /api/admin/sessao → 200 (com sessão) ou 401 */
    private function sessao(): array
    {
        $a = $this->admin();
        return [200, $this->dadosSessao($a['ponto_id'], $a['expira_em'])];
    }

    private function dadosSessao(?int $pontoId, int $expira): array
    {
        $nome = null;
        if ($pontoId !== null) {
            $st = $this->pdo()->prepare('SELECT nome FROM pontos_apoio WHERE id = ?');
            $st->execute([$pontoId]);
            $nome = $st->fetchColumn() ?: null;
        }
        return [
            'autenticado' => true,
            'ponto_id' => $pontoId === null ? null : Pontos::idPublico($pontoId),
            'ponto_nome' => $nome,
            'inatividade_min' => (int) $this->cfg['admin_inatividade_min'],
            'expira_em' => gmdate('Y-m-d\TH:i:s\Z', $expira),
        ];
    }

    /** POST /api/admin/retiradas {"codigo":"482 913"} → 200 */
    private function retirada(): array
    {
        $this->protegerAdmin('validacao');                   // por IP
        // E por admin: trocar de IP não dá mais tentativas ao mesmo login.
        $chaveAdmin = hash_hmac('sha256', 'admin:' . $this->admin()['admin_id'], (string) hex2bin($this->cfg['rate_limit_pepper']));
        (new RateLimit($this->pdo(), $chaveAdmin))->registrar('validacao');
        $corpo = $this->req->corpoJson();
        self::somenteChaves($corpo, ['codigo']);
        return [200, (new Estoque($this->pdo(), $this->cfg, $this->admin()))->retirar($corpo['codigo'] ?? null)];
    }

    /** POST /api/admin/reposicoes {ponto_id, tipo: reposicao|ajuste, quantidade} → 200 */
    private function reposicao(): array
    {
        $this->protegerAdmin(null);
        return [200, (new Estoque($this->pdo(), $this->cfg, $this->admin()))->movimentar($this->req->corpoJson())];
    }

    /** PATCH /api/admin/pontos/{id}/recursos {"recursos":{"01":"disponivel"}} → 200 */
    private function recursos(string $id): array
    {
        $this->protegerAdmin(null);
        $pid = (int) Pontos::idInterno($id);
        (new Estoque($this->pdo(), $this->cfg, $this->admin()))->exigirEscopo($pid);
        (new Recursos($this->pdo()))->atualizar($pid, $this->req->corpoJson());
        $ponto = $this->pontos()->buscar($pid, self::agora());
        return [200, ['ponto_id' => Pontos::idPublico($pid), 'recursos' => $ponto['recursos'] ?? null]];
    }

    /**
     * Relatos (texto livre e moderação) só para o admin GERAL: o admin de um
     * ponto não lê nem modera as queixas contra o próprio ponto (conflito de
     * interesse, e o texto + a hora ajudariam a identificar quem relatou).
     */
    private function exigirAdminGeral(): void
    {
        if ($this->admin()['ponto_id'] !== null) {
            throw new ErroHttp(403, 'somente_admin_geral');
        }
    }

    /** GET /api/admin/relatos (sem filtro na URL) → 200 */
    private function listarRelatos(): array
    {
        $this->exigirAdminGeral();
        $lista = (new Relatos($this->pdo()))->listar(null);
        return [200, ['relatos' => $lista, 'total' => count($lista)]];
    }

    /** PATCH /api/admin/relatos/{id} {"status":"aprovado"|"rejeitado"} → 200 */
    private function moderarRelato(string $id): array
    {
        $this->protegerAdmin(null);
        $this->exigirAdminGeral();
        return [200, (new Relatos($this->pdo()))->moderar((int) $id, $this->req->corpoJson(), $this->admin())];
    }

    /** GET /api/admin/indicadores → 200 (agregados, com denominadores) */
    /** GET /api/admin/estoque → 200 {"pontos": [{ponto_id, nome, saldo_fisico, reservas_ativas, kits_disponiveis}]} (só o próprio ponto para admin de ponto) */
    private function estoqueAdmin(): array
    {
        return [200, ['pontos' => (new Estoque($this->pdo(), $this->cfg, $this->admin()))->listar()]];
    }

    private function indicadores(): array
    {
        return [200, (new Indicadores($this->pdo()))->calcular($this->admin()['ponto_id'])];
    }

    /** Recusa chaves fora da lista (ex.: bairro, termo). */
    private static function somenteChaves(array $corpo, array $permitidas): void
    {
        if (array_diff(array_keys($corpo), $permitidas) !== []) {
            throw new ErroHttp(400, 'requisicao_invalida');
        }
    }
}
