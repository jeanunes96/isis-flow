# Dependências locais

As bibliotecas do navegador são distribuídas com os arquivos estáticos e ficam no cache offline. A aplicação não carrega scripts de CDN.

| Biblioteca | Versão | Arquivo local | Licença |
| --- | --- | --- | --- |
| Dexie | 4.4.7 | Infrastructure/wwwroot/vendor/dexie.mjs | Apache-2.0 |
| jsPDF | 4.2.1 | Web/wwwroot/vendor/jspdf.umd.min.js | MIT |
| Playwright | 1.62.1 | Dependência de testes no package.json | Apache-2.0 |

Os tarballs Dexie e jsPDF vieram de registry.npmjs.org. Seu SHA-512 foi conferido contra o campo integrity retornado pelo registro antes da extração. As licenças estão preservadas ao lado dos bundles. package.json registra as mesmas versões para auditoria e atualização controlada.

Dexie 4.4.7 tem integridade `sha512-wemFiCl3DTCnfzyqepUTX1ugbYbkTrw3aEZOG7YjAOUoEQB5g5PrEywPzk5JpbX/SxqQ9IvjUpxCDIEjoOWEfA==`.

jsPDF 4.2.1 tem integridade `sha512-YyAXyvnmjTbR4bHQRLzex3CuINCDlQnBqoSYyjJwTP2x9jDLuKDzy7aKUl0hgx3uhcl7xzg32agn5vlie6HIlQ==`.

Atualizações devem passar pela regressão de criptografia, documentos, backup, offline e navegadores. O projeto usa componentes Blazor próprios para a interface. MudBlazor e FluentValidation não foram adicionados nesta implementação.
