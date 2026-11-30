# Versionamento

A versão exibida na interface vem do assembly instalado no aparelho, não de uma consulta à versão mais nova no servidor. Assim, um iPad offline identifica corretamente a versão que está usando.

`Directory.Build.props` define a fonte única de versão (`Version`) e data (`ReleaseDate`). O primeiro número público é **0.1.0**, em homologação; versões anteriores eram identificadas somente por commits e não receberam números retroativos.

Usamos MAJOR.MINOR.PATCH: correções incrementam PATCH, funcionalidades incrementam MINOR e mudanças incompatíveis incrementam MAJOR. Durante a homologação mantemos MAJOR em zero. Não incrementar automaticamente em todo commit: um conjunto testado de alterações forma uma versão.

Antes de publicar uma versão:

1. Atualizar Version e ReleaseDate em Directory.Build.props.
2. Atualizar as novidades em AppRelease.cs e acrescentar uma entrada em CHANGELOG.md, preservando as anteriores.
3. Executar os testes e publicar pela pipeline. A numeração do código não comprova publicação bem-sucedida.
4. Registrar commit e execução aprovada no documento de implantação. Opcionalmente criar uma tag vX.Y.Z no commit efetivamente publicado, somente depois de validá-lo.

O histórico técnico completo continua no GitHub. A interface apresenta as novidades da versão instalada. A versão do aplicativo é independente do schema do cofre e do formato de backup: aumentar Version não migra nem apaga dados.

A atualização da PWA exige confirmação e aguarda o término de formulários. Um aparelho offline pode continuar na versão anterior até voltar à internet e aplicar a atualização.
