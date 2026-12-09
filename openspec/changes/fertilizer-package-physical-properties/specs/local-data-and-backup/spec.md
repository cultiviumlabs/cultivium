# Spec Delta: local-data-and-backup

## MODIFIED Requirements

### Requirement: Inventário do contrato JSON
O contrato de backup MUST usar os nomes de coleção e campos documentados em `design.md` §2.1 para: `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages` e `dosageSnapshots`. Na importação, cada registro MUST respeitar obrigatoriedade, tipos, enums, coerência de física de embalagem em fertilizantes e snapshots, preço no snapshot, e referências por UUID.

#### Scenario: Recusar propriedade desconhecida em registro
- **WHEN** um registro em qualquer coleção contém propriedade não listada no inventário §2.1 para aquele tipo
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar campo obrigatório ausente em nutriente
- **WHEN** um item em `nutrients` omite `atomicMass` ou `category`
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
- **WHEN** o arquivo contém `declaredValue` negativo ou não finito, `chemicalForm` inválida, `concentrationBase` fora do enum, embalagem inconsistente em `fertilizers` ou snapshot, ou campos legados `densityValue`/`densityUnit` sem migração explícita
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

## ADDED Requirements

### Requirement: Exportação inclui physicalState e status de migração
A exportação MUST incluir `physicalState`, `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams` e `physicalPropertiesStatus` em cada fertilizante quando aplicável. MUST NOT exportar `densityValue` nem `densityUnit` em fertilizantes após este change.

#### Scenario: Backup exportado sem densidade cadastral
- **WHEN** o usuário exporta backup após migração concluída
- **THEN** registros em `fertilizers` não contêm chaves `densityValue` ou `densityUnit`
- **AND** contêm campos de embalagem quando `physicalPropertiesStatus` é `COMPLETE`