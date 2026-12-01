# Dependências locais

As bibliotecas do navegador são distribuídas com os arquivos estáticos e ficam no cache offline. A aplicação não carrega scripts de CDN.

| Biblioteca | Versão | Arquivo local | Licença |
| --- | --- | --- | --- |
| Dexie | 4.4.7 | Infrastructure/wwwroot/vendor/dexie.mjs | Apache-2.0 |
| jsPDF | 4.2.1 | Web/wwwroot/vendor/jspdf.umd.min.js | MIT |
| Playwright | 1.62.1 | Dependência de testes no package.json | Apache-2.0 |
| PDF.js | 6.5.438 | Web/wwwroot/vendor/document-import/pdf.min.mjs e worker | Apache-2.0 |
| Mammoth | 1.13.0 | Web/wwwroot/vendor/document-import/mammoth.min.js | BSD-2-Clause |

`scripts/build-document-import.py` prepara PDF.js/Mammoth antes do publish, com versões e SHA-512 fixos. Extrai somente os bundles e licenças explicitamente nomeados; os arquivos gerados são ignorados pelo Git. A CI gera esses arquivos antes de construir o manifesto offline. Não há download de dependências em runtime. Documentação de origem: https://github.com/mozilla/pdf.js e https://github.com/mwilliamson/mammoth.js.

A importação usa apenas texto, nunca HTML produzido pelo Word. Limites: arquivo de 10 MB, PDF de 50 páginas, 200 mil caracteres, metadados de ZIP com até 24 MB descompactados/2.000 entradas. Não há OCR ou preservação completa da diagramação. Os limites reduzem consumo de recursos; não constituem auditoria independente dos parsers.

Os tarballs Dexie e jsPDF vieram de registry.npmjs.org. Seu SHA-512 foi conferido contra o campo integrity retornado pelo registro antes da extração. As licenças estão preservadas ao lado dos bundles. package.json registra as mesmas versões para auditoria e atualização controlada.

Dexie 4.4.7 tem integridade `sha512-wemFiCl3DTCnfzyqepUTX1ugbYbkTrw3aEZOG7YjAOUoEQB5g5PrEywPzk5JpbX/SxqQ9IvjUpxCDIEjoOWEfA==`.

jsPDF 4.2.1 tem integridade `sha512-YyAXyvnmjTbR4bHQRLzex3CuINCDlQnBqoSYyjJwTP2x9jDLuKDzy7aKUl0hgx3uhcl7xzg32agn5vlie6HIlQ==`.

Atualizações devem passar pela regressão de criptografia, documentos, backup, offline e navegadores. O projeto usa componentes Blazor próprios para a interface. MudBlazor e FluentValidation não foram adicionados nesta implementação.
