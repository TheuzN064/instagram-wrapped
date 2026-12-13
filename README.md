# Instagram Wrapped

Uma retrospectiva interativa criada a partir do download de informações do Instagram. O processamento acontece no navegador, sem backend ou envio dos arquivos para serviços externos.

## Acessar online

[Abra o Instagram Wrapped](https://theuzn064.github.io/instagram-wrapped/). Selecione seu arquivo do Instagram para montar a retrospectiva diretamente no navegador.

## Usar

1. Baixe este repositório e abra `index.html` no Chrome, Edge ou Firefox.
2. Selecione o ZIP original do Instagram ou uma pasta extraída com os arquivos HTML/JSON.
3. Confira seu perfil, escolha seu nome nas conversas e selecione o período.
4. Monte o Wrapped e gere seu card PNG.

O HTML é independente e funciona offline. Fotos e vídeos do download não precisam ser carregados para montar as estatísticas. Os arquivos importados ficam na memória da página; ao recarregar, importe novamente.

## Recursos

- Importação de ZIP e pastas em HTML/JSON, com verificação de integridade dos dados selecionados.
- Rankings de conversas individuais e grupos.
- Mensagens enviadas e recebidas, tipos de conteúdo, dias ativos e sequências.
- Palavras, risadas, emojis, curtidas, salvos e stories.
- Filtro por período e gráficos mensais.
- Ocultação de nomes e card PNG de 1080 × 1920 pixels.

Chamadas, reações e eventos automáticos são separados das mensagens. Categorias ausentes não são tratadas como zero. Quando nomes iguais impedem distinguir a origem, a mensagem fica sem atribuição. As regras de cálculo podem ser consultadas no botão de estatísticas.

## Desenvolver

Requer Node.js 22 ou superior.

```sh
npm ci
npm test
npm run build
```

O build combina os arquivos de `src/` e a biblioteca ZIP em um único `index.html`. Nenhuma conta ou exportação pessoal é incorporada ao build.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `src/core.js` | Estatísticas e reconciliação de totais |
| `src/importer.js` | Leitura das estruturas HTML e JSON |
| `src/files.js` | Leitura de ZIP e integridade CRC |
| `src/card.js` | Desenho do card PNG |
| `src/app.js` | Fluxo de importação e retrospectiva |
| `scripts/build.mjs` | Geração do HTML independente |
| `tests/smoke.cjs` | Testes com dados fictícios, sem informações de uma conta real |

## Limites de leitura

Até 32 MB por arquivo de texto e 200 MB de texto no conjunto. Para ZIP64, arquivos protegidos por senha ou outros métodos de compactação, extraia e use a seleção de pasta.

Este é um projeto independente, sem vínculo com o Instagram ou a Meta. As informações disponíveis dependem do conteúdo de cada exportação.

As licenças das dependências estão em `THIRD_PARTY_NOTICES.md` e nos respectivos pacotes.
