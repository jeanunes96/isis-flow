# Identidade pública e aplicativo instalado

A marca anterior ao login vem exclusivamente de `branding/public-brand.json`. Esse arquivo é público: admite somente versão, identificador público da clínica, nomes comerciais, tema, cor e logos PNG. Não copiar o registro Settings do cofre, nomes de pacientes, dados de contato privados ou credenciais para ele. O identificador público não concede acesso a dados; a autorização depende do vínculo autenticado no servidor.

Execute `node scripts/build-public-brand.mjs` antes de `dotnet publish`. O gerador cria configuração JavaScript, manifesto e ícones com 192/512 pixels em wwwroot, para que o build inclua seus hashes no cache offline. O padrão ISIS reaproveita os ícones existentes. Outras marcas usam Playwright/Chromium já instalado no ambiente de build para desenhar um PNG local, sem carregamento de URLs externas. `PLAYWRIGHT_MODULE`, `PLAYWRIGHT_BROWSERS_PATH` e `BROWSER_CHANNEL` podem indicar a instalação local. Logos precisam ser PNG de até 2 MB e 2048 pixels por dimensão.

Para outra clínica, preparar um arquivo público próprio e passar seu caminho como primeiro argumento. Esse fluxo muda a identidade do deployment inteiro; não identifica uma clínica com base no último usuário logado e não publica automaticamente as preferências do cofre. Uma origem compartilhada mantém a marca pública do deployment, enquanto a área desbloqueada aplica a configuração privada da clínica.

O manifesto conserva `id`, `start_url` e `scope` na raiz relativa atual. Não mudar domínio nem apagar/reinstalar a PWA para aplicar uma marca: cofre e fotos pertencem à origem. O iPad pode manter o nome/ícone de um atalho já instalado; conferir no aparelho real, preservando os dados. Alterar ícone no build não comprova atualização do atalho existente.

Validação automatizada: `node scripts/public-brand-tests.mjs`. Abranger também login/bloqueio, atualização offline e marca nas áreas desbloqueadas nos testes de integração. Nenhuma publicação é confirmada apenas pela geração desses arquivos.
