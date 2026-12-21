# HerShield | Primeira publicação no Plano P

Descompacte HerShield-HostGator.zip no computador. Nunca envie o pacote inteiro à pasta pública. Este roteiro pressupõe que a raiz do domínio seja public_html diretamente dentro da pasta principal da conta. Confira em Domínios. Faça backup dos arquivos e do banco antes de alterar algo. Se houver outro site ou .htaccess, pare para revisar conflitos antes de substituir qualquer arquivo.

## 1. Ambiente
No cPanel confira o PHP do domínio (sugestão 8.3 com pdo_mysql, mbstring, ctype, session e putenv habilitado). No phpMyAdmin execute SELECT VERSION(); e anote o resultado. A HostGator lista MySQL 5.7 ou 8.0 para o Plano P. O schema declara compatibilidade com ambos. Versões efetivas ainda pendentes de verificação.
Confirme o certificado SSL para https://hershield.duckdns.org antes do envio. Se o domínio mudar, ajuste o destino HTTPS em .htaccess e CORS_ORIGIN no .env.

## 2. Banco
Em Bancos de dados MySQL crie um banco vazio e um usuário da aplicação com senha exclusiva. Vincule-o ao banco com SELECT, INSERT, UPDATE e DELETE. Anote os nomes com o prefixo da conta. Para instalar, use o acesso administrativo do phpMyAdmin com permissão para criar tabelas e view.
Selecione o banco vazio. Na aba Importar envie um arquivo por vez, nessa ordem.

1. SQL/01-estrutura.sql cria as tabelas e a view. Os DROP do original foram removidos.
2. SQL/02-dados.sql insere o catálogo de demonstração uma única vez.
3. SQL/03-conferir.sql confere as contagens. Compare esperado e obtido, incluindo os 10 pontos.

Pare se ocorrer erro. Nunca rode o schema original em produção. Nas atualizações preserve os dados e não repita a importação.

## 3. Área privada
Em Gerenciador de Arquivos ative Mostrar arquivos ocultos. Envie privado.zip para a pasta principal da conta, um nível acima de public_html, e extraia ali. Confira se hershield-config e public_html estão lado a lado. Remova o ZIP após conferir.
Copie hershield-config/env.modelo para hershield-config/.env e edite a cópia. Use permissões 600 no .env e 700 na pasta sessoes, com o PHP executando como dono da conta.

- DB_NAME, DB_USER e DB_PASS recebem os dados do usuário da aplicação. Confira DB_HOST e DB_PORT com a hospedagem.
- SESSION_SAVE_PATH recebe o caminho absoluto real de hershield-config/sessoes indicado pelo Gerenciador. Substitua inclusive /home/CONTA se o prefixo for diferente.
- CODIGO_PEPPER e RATE_LIMIT_PEPPER recebem um valor diferente de 64 caracteres hexadecimais cada. Execute no terminal local com Node e copie uma linha por variável. Guarde os valores em segurança e mantenha-os nas atualizações.

~~~sh
node -e "for(let i=0;i<2;i++) console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

Confira APP_ENV=production e CORS_ORIGIN com o domínio HTTPS exato sem barra final. Nunca compartilhe o .env nem inclua segredos em VITE_*.

## 4. Site
Envie site.zip à pasta principal e escolha Extrair com destino /public_html no cPanel. Confira public_html/index.html, public_html/.htaccess, public_html/assets e public_html/api/public/index.php. Preserve as configurações PHP geradas pelo cPanel ao conciliar um .htaccess existente. Remova o ZIP.
O arquivo PHP público carrega o controlador original da pasta privada. A API usa a mesma origem do site. Se aparecer erro 500 consulte Erros no cPanel, confira caminhos, extensões e diretivas permitidas. Mantenha os erros internos fora do navegador.

## 5. Reservas e painel
Em Trabalhos Cron confirme o caminho do PHP CLI com a hospedagem e substitua /home/CONTA pelo caminho real. Use o intervalo de 5 minutos previsto pelo projeto se permitido pelo plano. No modo personalizado use */5 no campo minuto e * nos outros quatro. No campo comando digite somente

~~~sh
/usr/local/bin/php /home/CONTA/hershield-config/api/cron/expirar.php
~~~

Confira a primeira execução pela saída do cron. O script limpar.php apaga dados antigos. Não o agende sem revisar e aprovar a retenção em api/cron/limpar.php.
O catálogo não inclui administrador. Para habilitar o painel, gere o hash em um terminal local com PHP e execute o segundo comando em terminal interativo do servidor. Informe e-mail e hash quando solicitado. Sem --ponto o acesso é geral. Para restringir ao ponto 01 acrescente --ponto=01 ao segundo comando.

~~~sh
php database/scripts/gerar-hash-admin.php
php ~/hershield-config/api/scripts/criar-admin.php
~~~

## 6. Aceite
Abra o domínio em janela anônima. Verifique HTTP redirecionando para HTTPS, atualize /cuidados e confira se /api/pontos retorna JSON. Crie uma reserva fictícia em ponto aberto com estoque, consulte o código, cancele e confira a disponibilidade. Faça outra reserva e confirme no banco que o cron atualizou o registro após o prazo de 30 minutos e a próxima execução. Teste o painel e um relato fictício. Não use dados pessoais reais na demonstração. Se a publicação falhar, restaure os arquivos do backup preservando o banco e a configuração privada.

## 7. Gerar outra versão
Na raiz do repositório, Use Bash com Node 22+, npm, zip e sed. Rode bash deploy/montar.sh na raiz. O comando imprime o caminho do novo pacote. Preserve o .env e as sessões no servidor. O modelo original .env.example e o .gitignore já existem.
