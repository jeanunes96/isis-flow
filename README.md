# ISIS Flow

Gestão clínica local para ISIS VITALITÉ, executada no iPad como PWA Blazor WebAssembly .NET 10. Projeto em desenvolvimento, ainda sem liberação para dados clínicos reais.

[Abrir ISIS Flow](https://isis-flow.pages.dev/) · [Instalação no iPad](docs/IPAD_INSTALLATION.md) · [Tutorial de uso](docs/USER_GUIDE.md)

Tour do sistema e Como usar esta tela permanecem disponíveis dentro da aplicação, inclusive offline após preparar o cache.

## Desenvolvimento

Instale .NET SDK 10 e Node.js LTS. Execute na raiz.

```sh
dotnet restore IsisFlow.sln
dotnet build IsisFlow.sln -c Release
dotnet test IsisFlow.sln -c Release --no-build
dotnet publish src/IsisFlow.Web -c Release
```

O diretório publicável é `src/IsisFlow.Web/bin/Release/net10.0/publish/wwwroot`. Sirva somente esse diretório por HTTPS em produção. O computador não participa do atendimento no iPad.

No ambiente desta sessão, o SDK está em `.tools/dotnet/dotnet.exe`. Defina `DOTNET_CLI_HOME` como `.tools/cli` e `NUGET_PACKAGES` como `.tools/nuget` usando caminhos absolutos para repetir os comandos em sandbox.

## Documentação

- [Requisitos](docs/REQUIREMENTS.md)
- [Estado real da implementação](docs/IMPLEMENTATION_STATUS.md)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Referência analisada](docs/REFERENCE_ANALYSIS.md)
- [Segurança](docs/SECURITY.md)
- [Instalação no iPad](docs/IPAD_INSTALLATION.md)
- [Backup e restauração](docs/BACKUP_RESTORE.md)
- [Backup diário privado e recuperação](docs/DAILY_BACKUP.md)

Nenhum dado de paciente deve ser incluído no repositório, nos testes ou nos artefatos publicados. Os testes utilizam dados fictícios.

Backup diário privado e recuperação guiada: consulte [as instruções](docs/DAILY_BACKUP.md). A ativação em produção depende do deploy com acesso R2 autorizado.
