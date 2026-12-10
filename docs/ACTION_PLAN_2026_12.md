# Plano de execução — 10/12/2026

Continua WHITE_LABEL_TASKS.md e SUPABASE_MIGRATION_TASKS.md. As autorizações posteriores do usuário permitem Supabase com criptografia no cliente, login por clínica e fotos locais; as restrições originais de ausência de banco remoto são históricas nesse escopo.

| Entrega | Responsável | Aceite | Estado |
| --- | --- | --- | --- |
| Fotos e evolução por atendimento | photos_evolution | excluir com confirmação e proteção de referências; histórico e comparativos vinculados a paciente/atendimento | Implementado localmente; validação física pendente |
| Responsividade e acompanhamento comercial | responsive_followup | celular 390, tablet 768/1024, notebook 1366; retornos e orçamentos acionáveis, sem envio automático | Implementado e testado em Chromium/WebKit; limites abaixo |
| Gates de qualidade | quality_gates | desempenho, segurança, microbenchmarks, revisão; deploy depende dos checks; evidências e limites claros | Workflows e testes locais prontos; execução remota/publicação pendentes; ruleset privado recusado pelo plano atual |
| Isolamento e protocolo por clínica | principal | associação no servidor, chave por clínica, testes entre duas contas e fila isolada | SQL 001/002 e módulos locais preparados, PGlite aprovado; SQL NÃO aplicado no Supabase |
| Login e migração no fluxo normal | principal + quality_gates | leitura não destrutiva, prévia, backup confirmado, comparação de retorno, recuperação e offline | Integração local e E2E nos dois motores aprovados; provisionamento real depende do servidor e e-mail da clínica |
| Marca pública e instalação | responsive_followup | configuração pública sem dados clínicos, manifest/ícones e origem preservada | Gerador, entrada pública, exportação e reset testados; atualização de ícone no iPad não comprovada |
| Integração e publicação | principal | testes locais e GitHub, revisão, HTTPS, registro de limitações | Produção permanece 0.6.0; sem publicação desta rodada |

VoltaCliente/FechaOrçamento: referências confirmadas e analisadas nos chats do próprio usuário. A integração oferece inatividade configurável em 30/45/60/90 dias a partir de atendimento concluído, exclui pacientes arquivados/sem consentimento e com agendamento futuro; prepara contatos manuais, registra histórico, adia e conclui acompanhamentos. Orçamentos considerados são pendentes/enviados dentro da validade, sem confundir oportunidade com receita. Contatos recentes e sugestões já programadas são suprimidos. Não há envio automático. Recorrência específica por procedimento, atribuição automática de receita e métricas de retorno confirmado ainda não estão implementadas; não afirmar paridade completa com os projetos de referência.

Carla é exemplo do fluxo de histórico. Testar exclusivamente com paciente fictícia; não acessar dados reais para validar funcionalidades.

Preservar cofre original, fotos e documentos assinados. Migração real depende de execução voluntária no iPad de origem. Não declarar testes físicos de iPad, configurações remotas ou publicação sem evidência.

## Evidências da rodada

- 141 testes .NET e formatação passaram na integração local.
- E2E de conta em Chromium/WebKit: login, código de recuperação, importação preservando o cofre original, offline e nova entrada. Testes usam dados fictícios e transporte de teste; não demonstram provisionamento remoto.
- Repositório: backup v2, recusa de adulteração e corrupção na sincronização aprovados nos dois motores. SQL 001/002 aprovado em PGlite.
- Oito testes de regras de acompanhamento; fluxo de programação, contato manual, intervalo, adiamento e conclusão aprovado nos dois motores.
- As 18 áreas passaram em 390/768/1024/1366 pixels nos dois motores, sem transbordamento horizontal da página nos cenários medidos.
- Marca pública: allowlist, recusa de campos privados/URLs/SVG, contraste, exportação confirmada, reset e identidade PWA aprovados; gerador de ícones personalizados também exercitado. Detalhes em PUBLIC_BRANDING.md.
- Gates locais de segurança, microbenchmark e performance aprovados; limites e valores em QUALITY_GATES.md. Revisão mecânica não substitui revisão humana.

## Pendências remotas e do piloto

1. Aplicar o SQL testado no Supabase e validar autorização pela API real. A consulta remota de existência de `clinic_vaults` e `clinics` retornou NULL para ambas: nenhuma migração desta entrega foi aplicada.
2. Obter o e-mail que a clínica usará e provisionar a mesma identidade que receberá os dados. Sem senha ou chave secreta no repositório; sem SMTP obrigatório.
3. Executar os gates no GitHub antes da publicação. A consulta de rulesets do repositório privado retornou HTTP 403 por limitação do plano; manter privacidade e não contratar upgrade. O bloqueio do deploy por Actions não impede push direto nem impõe aprovação humana de PR.
4. Publicar somente após integração remota validada e realizar smoke HTTPS. Produção permanece 0.6.0 até comprovação de nova publicação.
5. Validar fisicamente no iPad, conferir as imagens locais e iniciar a migração real naquele aparelho com backup verificado. Nenhum teste fictício comprova migração dos dados atuais da clínica.

