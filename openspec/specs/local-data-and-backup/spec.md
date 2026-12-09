# local-data-and-backup Specification

## Purpose

Define persistência local no navegador, contrato JSON integral de backup/restauração espelhando o modelo persistido, importação por substituição com validação completa antes da troca, resumo e restauração atômica.

## Requirements

### Requirement: Backup and import UI language
Export and import flows in the presentation layer MUST show summaries, errors, confirmations, and notifications in English (`design.md` §9). The JSON backup contract (`design.md` §2.1) MUST NOT be localized: collection names, field names, and enum values in files remain as defined for persistence.

#### Scenario: Export and import copy in English
- **WHEN** the user starts export or import from the application UI
- **THEN** buttons, titles, progress text, and outcome messages are in English

#### Scenario: Import refusal message in English
- **WHEN** the user attempts to import JSON that fails validation
- **THEN** the system refuses import with a understandable message in English
- **AND** the local database remains unchanged

### Requirement: Persistência local
O sistema MUST persistir os dados do usuário localmente no navegador usando IndexedDB, sem sincronização remota na primeira versão.

#### Scenario: Dados isolados por origem e perfil
- **WHEN** o usuário abre o Cultivium em outro navegador, perfil ou origem
- **THEN** os dados locais não são considerados compartilhados automaticamente

#### Scenario: Persistência após atualizar a página
- **GIVEN** que o usuário cadastrou um nutriente válido
- **AND** que o sistema salvou o nutriente no armazenamento local
- **WHEN** o usuário atualiza a página da aplicação
- **THEN** o nutriente continua disponível com o mesmo identificador e dados cadastrados

### Requirement: Envelope do arquivo JSON de backup
O backup MUST ser um único objeto JSON sem campo de versão de formato nem metadados de migração. A raiz MUST conter **exatamente** as nove coleções: `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`. Cada coleção MUST ser um array. O arquivo MUST NOT conter outras chaves na raiz. O inventário de campos por coleção MUST seguir `design.md` §2.1.

#### Scenario: Exportar com todas as coleções presentes
- **WHEN** o usuário exporta o backup com banco local vazio ou parcial
- **THEN** o JSON contém as nove chaves de coleção
- **AND** cada chave aponta para um array (vazio ou com registros)

#### Scenario: Recusar raiz sem coleção obrigatória
- **WHEN** o arquivo de importação omite a chave `dosageSnapshots` ou qualquer outra coleção obrigatória
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar coleção que não é array
- **WHEN** o arquivo contém `fertilizers` que não é um array JSON
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar chave desconhecida na raiz
- **WHEN** o arquivo contém propriedade na raiz fora das nove coleções obrigatórias
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Sem campo de versão no arquivo
- **WHEN** o usuário exporta ou importa backup
- **THEN** o contrato não exige nem define `version` ou `schemaVersion` na raiz

### Requirement: Backup integral em arquivo JSON único
O sistema MUST exportar todos os registros persistidos para um único arquivo JSON, espelhando o contrato §2.1, sem formato paralelo.

#### Scenario: Exportar todo o banco local
- **WHEN** o usuário solicita um backup
- **THEN** o sistema gera um único arquivo JSON
- **AND** inclui todos os registros de todas as nove coleções, sem filtrar por categoria
- **AND** cada registro inclui os campos definidos no inventário para o seu tipo

#### Scenario: Snapshots históricos completos no backup
- **WHEN** o banco local contém registros em `dosageSnapshots` (ativos, substituídos ou órfãos)
- **THEN** o backup inclui todos com `compositionEntries`, `priceCapture`, densidade quando houver, `fertilizerId` e `fertilizerName`
- **AND** não omite snapshots por não serem `activeSnapshotId` de nenhuma dosagem

#### Scenario: Excluir dados não persistidos da exportação
- **WHEN** o sistema exporta o backup
- **THEN** o arquivo não inclui caches temporários, índices derivados nem resultados intermediários de cálculo não persistidos

### Requirement: Inventário do contrato JSON
O contrato de backup MUST usar os nomes de coleção e campos documentados em `design.md` §2.1 para: `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages` e `dosageSnapshots`. Na importação, cada registro MUST respeitar obrigatoriedade, tipos, enums, pares opcionais coerentes (densidade, preço no snapshot) e referências por UUID.

#### Scenario: Recusar propriedade desconhecida em registro
- **WHEN** um registro em qualquer coleção contém propriedade não listada no inventário §2.1 para aquele tipo
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar campo obrigatório ausente em nutriente
- **WHEN** um item em `nutrients` omite `atomicMass` ou `category`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

### Requirement: Identificadores no backup
Cada registro MUST ter `id` UUID versão 4 único dentro da sua coleção. Referências MUST usar esses identificadores. Importação bem-sucedida MUST restaurar identificadores sem reatribuição.

#### Scenario: Identificador duplicado na mesma coleção
- **WHEN** dois itens em `dosages` compartilham o mesmo `id`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Formato de identificador inválido
- **WHEN** qualquer `id` ou referência UUID não é UUID versão 4 válido
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

### Requirement: Validação integral antes da substituição
O sistema MUST validar estrutura, tipos, nulabilidade, enums, unicidade, integridade referencial e regras numéricas do domínio **antes** de alterar qualquer dado local. Falha em qualquer etapa MUST abortar sem substituição parcial.

#### Scenario: Arquivo incompatível mantém banco intacto
- **WHEN** o usuário tenta importar JSON fora do contrato
- **THEN** the system refuses import with a understandable message in English
- **AND** o banco local permanece inalterado

#### Scenario: Integridade referencial completa
- **WHEN** o arquivo passa pela validação estrutural
- **THEN** o sistema verifica referências: `fertilizerCompositions` → `fertilizers`, `nutrients`; `fertilizerPrices` → `fertilizers`; `weeks` → `nutritionPrograms`; `recipes` → `weeks` (unicidade de `weekId`); `dosages` → `recipes`, `fertilizers`, `dosageSnapshots`; `dosageSnapshots` → `fertilizers`; `compositionEntries[].nutrientId` → `nutrients`
- **AND** recusa se qualquer referência obrigatória estiver ausente no arquivo

#### Scenario: Duplicidade de par fertilizante e nutriente
- **WHEN** `fertilizerCompositions` contém dois registros com o mesmo `fertilizerId` e `nutrientId`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Composição e densidade inválidas na importação
- **WHEN** o arquivo contém `declaredValue` negativo ou não finito, `chemicalForm` inválida, `concentrationBase` fora do enum, densidade incompleta em `fertilizers` ou snapshot, ou `densityUnit` inválida
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Preços inválidos na importação
- **WHEN** `fertilizerPrices` contém `monetaryAmount` ou `packageContent` zero, negativo ou não finito, `currencyCode` ausente, ou `fertilizerId` inexistente
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: currencyCode inválido na importação
- **WHEN** `fertilizerPrices` ou `priceCapture` com `status` `PRESENT` contém `currencyCode` que não é três letras maiúsculas ou não existe na lista ISO 4217
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: effectiveDate com horário na importação
- **WHEN** `fertilizerPrices` ou `priceCapture` `PRESENT` contém `effectiveDate` fora do formato `YYYY-MM-DD` ou com componente de horário
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: priceCapture inválido em snapshot
- **WHEN** item em `dosageSnapshots` possui `priceCapture` ausente, com `status` desconhecido, ou `PRESENT` sem campos obrigatórios do preço copiado (`monetaryAmount`, `currencyCode`, `packageContent`, `packageContentUnit`, `effectiveDate`)
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: snapshotOrigin inválido em snapshot
- **WHEN** item em `dosageSnapshots` omite `snapshotOrigin` ou usa valor fora de `USER_CREATION`, `USER_REVISION`, `FERTILIZER_REPLACEMENT`, `PROGRAM_DUPLICATION`, `SCHEMA_MIGRATION`, `BACKUP_IMPORT`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: applicationCapture inválido em snapshot
- **WHEN** item em `dosageSnapshots` omite `applicationCapture`, possui quantidade ou volume inválidos, omite `captureDate` civil, possui `unitPriceAmount` quando `priceCapture.status` é `ABSENT`, ou omite `unitPriceAmount` e `unitPriceCurrencyCode` quando `priceCapture.status` é `PRESENT`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Relações programa semana receita
- **WHEN** duas receitas compartilham o mesmo `weekId`, duas semanas do mesmo programa compartilham `sortOrder`, ou `nutritionProgramId` / `weekId` apontam para registros inexistentes
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Dosagem e snapshot ativo
- **WHEN** dosagem referencia `activeSnapshotId` inexistente em `dosageSnapshots`, ou unidades fora de `G`/`ML` e `L`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Snapshots órfãos permitidos no arquivo
- **GIVEN** arquivo com snapshots em `dosageSnapshots` sem dosagem apontando para alguns deles
- **WHEN** demais validações passam
- **THEN** o arquivo é considerado válido para confirmação de importação

#### Scenario: Validação concluída antes de qualquer escrita local
- **WHEN** o usuário seleciona arquivo para importação
- **THEN** o sistema conclui toda a validação antes de solicitar confirmação ou escrever no armazenamento local
- **AND** não inicia substituição parcial entre coleções

### Requirement: Importação por substituição integral
Após validação e confirmação explícita, a importação MUST substituir integralmente o banco local, sem mesclagem nem migração de versão.

#### Scenario: Resumo pré-importação com contagens
- **WHEN** o arquivo é válido
- **THEN** the system presents record counts for `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages`, and `dosageSnapshots` in English in the UI
- **AND** clearly states in English that local data will be fully replaced
- **AND** aguarda confirmação explícita

#### Scenario: Cancelar substituição
- **WHEN** o usuário cancela na confirmação
- **THEN** o banco local permanece inalterado

#### Scenario: Importação válida preserva IDs e snapshots do arquivo
- **GIVEN** arquivo válido com dados B
- **WHEN** o usuário confirma a importação
- **THEN** o banco local passa a refletir B integralmente
- **AND** identificadores e `activeSnapshotId` são os do arquivo
- **AND** todos os `dosageSnapshots` de B são restaurados, inclusive históricos
- **AND** nenhum dado anterior permanece mesclado

#### Scenario: Importar sem escolha de versão ou mesclagem
- **WHEN** o arquivo passa na validação do contrato vigente
- **THEN** o usuário só confirma substituição integral
- **AND** o sistema não oferece migração nem mesclagem

### Requirement: Catálogo de templates de dados para importação

O sistema MUST manter um catálogo extensível de templates de backup curados, cada um com identificador estável, rótulo em inglês para a interface e arquivo JSON correspondente sob `data/` no repositório canônico. Inicialmente o catálogo MUST incluir o template **General Hydroponics Feed Chart** apontando para `data/general-hydroponics-feed-chart.json`.

#### Scenario: Registro único do template General Hydroponics

- **WHEN** o usuário abre a seção de importação de backup
- **THEN** o combobox de templates lista **General Hydroponics Feed Chart** entre as opções curadas disponíveis

#### Scenario: Preparado para novos templates

- **WHEN** um novo arquivo JSON é adicionado sob `data/` e registrado no catálogo
- **THEN** o template aparece no combobox sem alterar o contrato de validação ou modos de importação

### Requirement: Importação de template remoto com os mesmos modos que arquivo local

Ao escolher um template e solicitar importação, o sistema MUST obter o JSON via HTTPS a partir da URL `raw.githubusercontent.com` do repositório canônico, caminho `data/<arquivo>`, MUST validar o envelope pelo contrato vigente e MUST apresentar a mesma confirmação com **Replace local data** e **Import new records only** usada para arquivo local, incluindo resumos em inglês.

#### Scenario: Carregar template do GitHub

- **WHEN** o usuário seleciona **General Hydroponics Feed Chart** e confirma importação do template
- **THEN** o sistema faz download do arquivo em `data/general-hydroponics-feed-chart.json` no branch `main` do repositório canônico
- **AND** valida o conteúdo antes de qualquer escrita local

#### Scenario: Mesmo diálogo de modos após template válido

- **WHEN** o JSON do template é válido
- **THEN** o sistema apresenta contagens das nove coleções e resumo de merge como na importação por arquivo
- **AND** oferece substituição integral e importação incremental por `id`
- **AND** cancelar deixa o banco local inalterado

#### Scenario: Falha de download ou rede

- **WHEN** o download do template falha ou retorna resposta não bem-sucedida
- **THEN** o sistema não altera o banco local
- **AND** informa o erro em inglês na interface

#### Scenario: Arquivo local permanece disponível

- **WHEN** o usuário prefere um backup próprio
- **THEN** a interface continua oferecendo seleção de arquivo JSON local independentemente do combobox de templates

### Requirement: Migração de schema IndexedDB distinta do backup JSON
Upgrade automático de versão do IndexedDB no navegador (por exemplo migração local `nutritionTables` → modelo P1) MUST NOT adicionar campo de versão ao arquivo JSON de exportação. Essa migração MUST executar validação prévia, relatório de inconsistências em inglês, transação abortável que preserva stores legados em falha, e recomendação de exportação de backup quando o fluxo de export P1 estiver disponível (`design.md` §11). A remoção definitiva de object stores legados MUST ocorrer somente em versão de schema posterior, após estabilidade comprovada.

#### Scenario: Falha na migração local preserva nutritionTables
- **WHEN** a validação pré-migração encontra linha com fertilizante inexistente
- **THEN** a migração transacional é abortada
- **AND** os dados em `nutritionTables` e `nutritionTableRows` permanecem utilizáveis na versão anterior do schema

#### Scenario: Export JSON após migração segue nove coleções
- **GIVEN** migração local concluída com sucesso
- **WHEN** o usuário exporta backup
- **THEN** o JSON contém apenas as nove coleções normativas
- **AND** snapshots migrados aparecem com `snapshotOrigin` `SCHEMA_MIGRATION`

### Requirement: Restauração atômica
A substituição MUST ser atômica: falha após o início não pode deixar o banco parcialmente atualizado.

#### Scenario: Falha durante restauração
- **WHEN** ocorre falha depois do início da substituição
- **THEN** o banco anterior permanece íntegro e utilizável
- **AND** the user is informed in English that restoration did not complete