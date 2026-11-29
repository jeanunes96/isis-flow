# Arquitetura

Blazor WebAssembly standalone .NET 10 executa no navegador do iPad. Domain e Application contêm regras em C#. Infrastructure utiliza JavaScript Interop para IndexedDB e Web Crypto. UI contém componentes reutilizáveis e Web contém bootstrap, navegação e PWA. O servidor de produção distribui apenas arquivos estáticos.

O estado persistente pertence à origem HTTPS e ao perfil do navegador. O mesmo endereço deve ser mantido entre versões. Uma instalação em outro aparelho precisa de restauração de backup. O computador de desenvolvimento não participa da execução no iPad.

Dados são serializados e criptografados antes de persistir. Senha e chave derivada permanecem em memória durante desbloqueio. Índices clínicos não devem revelar CPF ou nomes em texto puro. As consultas de domínio operam sobre registros já descriptografados em memória.

Operações relacionadas exigem transação única, prevenção de atualização perdida e identificadores idempotentes. Prontuários finalizados são preservados e retificados por novas revisões. Valores monetários usam decimal, arredondamento a centavos e distribuição de saldo entre parcelas.

Service Worker mantém recursos estáticos versionados. Instalação offline só pode ser confirmada após cache completo. Atualizações não removem IndexedDB. Uma nova versão deve aguardar confirmação antes de substituir a versão ativa durante trabalho clínico.

Referência técnica consultada em 29/11/2026 [PWA Blazor .NET 10](https://learn.microsoft.com/en-us/aspnet/core/blazor/progressive-web-app/?view=aspnetcore-10.0).
