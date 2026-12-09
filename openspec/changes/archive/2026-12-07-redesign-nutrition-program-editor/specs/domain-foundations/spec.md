# Spec Delta: domain-foundations

## ADDED Requirements

### Requirement: Program reference volume field
Each persisted nutrition program MUST include `referenceVolume` (finite, strictly positive) and `referenceVolumeUnit` (`L` in this version). These fields define the single reference volume for interpreting all dosage amounts in that program’s spreadsheet. They MUST NOT be duplicated as user-editable fields on each dosage in the program editor.

#### Scenario: Default reference volume on new program
- **WHEN** the user creates a new nutrition program
- **THEN** the program is persisted with a positive default `referenceVolume` in liters
- **AND** `referenceVolumeUnit` is `L`

#### Scenario: Reject invalid program reference volume
- **WHEN** the user sets program `referenceVolume` to zero, negative, or non-finite
- **THEN** the system rejects the update

### Requirement: Default twelve weeks on program creation
Creating a nutrition program MUST automatically create exactly twelve weeks with labels `Week 1` through `Week 12` and `sortOrder` 1 through 12 respectively, each with one empty recipe.

#### Scenario: New program has twelve weeks
- **WHEN** the user creates a program with a valid name
- **THEN** the program is persisted
- **AND** twelve weeks exist with labels Week 1 … Week 12
- **AND** each week has exactly one recipe

### Requirement: Fertilizer planning unit for program cells
For program spreadsheet editing, the system MUST derive `quantityUnit` for a fertilizer row as `ML` when the fertilizer is a liquid product and `G` when it is a solid product. Liquid products MUST be those with a complete valid density pair (`densityValue` and `densityUnit`); solid products MUST be those without a complete density pair. The user MUST NOT choose `quantityUnit` per cell.

#### Scenario: Liquid fertilizer uses milliliters
- **GIVEN** fertilizer L has valid density `densityValue` and `densityUnit`
- **WHEN** the user adds L to a program plan
- **THEN** all week dosages for L use `quantityUnit` `ML`

#### Scenario: Solid fertilizer uses grams
- **GIVEN** fertilizer S has no complete density pair
- **WHEN** the user adds S to a program plan
- **THEN** all week dosages for S use `quantityUnit` `G`

### Requirement: Add fertilizer to program plan
The application MUST allow adding a fertilizer to a program plan. The operation MUST create exactly one dosage per existing week recipe for that fertilizer with `quantity` 0 and the derived `quantityUnit`, each with an active snapshot captured at creation. Archived fertilizers and fertilizers without valid composition MUST be rejected.

#### Scenario: Initialize all weeks to zero
- **GIVEN** a program with twelve weeks
- **WHEN** the user adds fertilizer F to the program plan
- **THEN** twelve dosages exist for F (one per week)
- **AND** each dosage has `quantity` 0

### Requirement: Unique dosage per fertilizer per recipe
A recipe MUST contain at most one dosage per `fertilizerId`. Attempts to create a second dosage for the same fertilizer in the same recipe MUST be rejected.

#### Scenario: Reject duplicate fertilizer in same week
- **GIVEN** recipe R for Week 2 already has a dosage for fertilizer F
- **WHEN** the system tries to insert another dosage for F in R
- **THEN** the operation is refused

### Requirement: Remove week from program
The system MUST allow removing a week from a program, which deletes that week, its recipe, and all dosages in that recipe, after explicit user confirmation in the presentation layer.

#### Scenario: Remove week deletes dosages
- **GIVEN** Week 5 has dosages
- **WHEN** the user removes Week 5 and confirms
- **THEN** Week 5 and its recipe and dosages no longer exist

## MODIFIED Requirements

### Requirement: Modelo de dados do programa nutricional
Cada programa persistido MUST possuir `id` (UUID v4), `name` (texto obrigatório não vazio), `description` (opcional), `referenceVolume`, `referenceVolumeUnit` (`L` na primeira versão), `createdAt` e `updatedAt`.

#### Scenario: Persistir programa com campos obrigatórios
- **WHEN** o sistema persiste um programa válido
- **THEN** o registro contém `id`, `name`, `referenceVolume`, `referenceVolumeUnit`, `createdAt` e `updatedAt`

#### Scenario: Recusar programa com nome vazio
- **WHEN** o usuário tenta salvar programa com nome ausente ou apenas espaços em branco
- **THEN** o sistema recusa a operação

#### Scenario: Criar programa provisiona doze semanas
- **WHEN** o usuário cria um programa nutricional com nome válido
- **THEN** o sistema persiste o programa com `referenceVolume` padrão válido
- **AND** cria automaticamente doze semanas com rótulos Week 1 a Week 12

### Requirement: Modelo de dados da dosagem
Cada dosagem persistida MUST possuir `id`, `recipeId`, `fertilizerId`, `activeSnapshotId`, `quantity`, `quantityUnit` (`G` ou `ML`, derivado do fertilizante no plano do programa) e `sortOrder` inteiro fixo 1 quando há no máximo uma dosagem por fertilizante por receita. A dosagem MUST referenciar somente o snapshot ativo; MUST NOT manter lista de snapshots anteriores. `referenceVolume` e `referenceVolumeUnit` MUST NOT ser campos editáveis por dosagem no editor de programa; o domínio MUST usar o `referenceVolume` do programa ao construir snapshots e normalizações.

#### Scenario: Persistir dosagem com campos obrigatórios
- **WHEN** o usuário cria dosagem válida em uma receita
- **THEN** o registro contém `activeSnapshotId` apontando para registro em `dosageSnapshots`
- **AND** não contém coleção de snapshots substituídos

#### Scenario: Recusar dosagem com fertilizante sem composição válida
- **GIVEN** que o Fertilizante X não possui declaração de composição válida
- **WHEN** o usuário tenta criar dosagem do Fertilizante X
- **THEN** o sistema recusa a operação
- **AND** não cria registro em `dosageSnapshots`

#### Scenario: Recusar dosagem com fertilizante arquivado
- **GIVEN** que o Fertilizante A está arquivado e possui composição válida
- **WHEN** o usuário tenta criar nova dosagem do Fertilizante A
- **THEN** o sistema recusa a operação

#### Scenario: Snapshot usa volume de referência do programa
- **GIVEN** programa com `referenceVolume` 100 L e dosagem com `quantity` 10 e `quantityUnit` `G`
- **WHEN** o sistema cria ou revisa snapshot da dosagem
- **THEN** `applicationCapture` referencia volume 100 L do programa
- **AND** não exige que o usuário informe volume por dosagem

### Requirement: Dosagem com unidade e volume de referência
Cada dosagem MUST preservar `quantity` e `quantityUnit` derivado. O volume de referência efetivo MUST ser o do programa pai da semana da receita (`referenceVolume`, `referenceVolumeUnit` `L`). `quantity` MUST ser finita e **maior ou igual a zero** (zero representa célula planejada sem aplicação). Quando `quantity` é zero, o sistema MUST still persistir dosagem e snapshot conforme regras de inclusão no plano. O sistema MUST NOT implementar conversão de galões nesta versão.

#### Scenario: Quantidade zero permitida no plano
- **WHEN** o usuário define `quantity` 0 para uma dosagem no plano do programa
- **THEN** o sistema persiste a dosagem

#### Scenario: Quantidade negativa recusada
- **WHEN** o usuário informa `quantity` negativa
- **THEN** o sistema recusa a dosagem

#### Scenario: Normalizar dosagem em gramas para gramas por litro
- **GIVEN** programa com `referenceVolume` 100 L e dosagem com `quantity` 10 e `quantityUnit` `G`
- **WHEN** o domínio normaliza por litro
- **THEN** o resultado é 0,1 g/L
- **AND** os campos `quantity` e `quantityUnit` da dosagem permanecem inalterados

#### Scenario: Volume de referência do programa zero recusado
- **WHEN** o programa possui `referenceVolume` igual a zero
- **THEN** o sistema recusa criar ou atualizar dosagens até o volume do programa ser válido

#### Scenario: quantityUnit inválida recusada
- **WHEN** o sistema tenta persistir dosagem com `quantityUnit` fora de `G` e `ML`
- **THEN** o sistema recusa a dosagem

## REMOVED Requirements

### Requirement: Mesmo fertilizante em mais de uma dosagem na receita
**Reason:** The program spreadsheet allows one cell per fertilizer per week; duplicate dosagens of the same fertilizer in one recipe are no longer supported.
**Migration:** Consolidate duplicate dosagens manually before upgrade, or keep the higher `sortOrder` entry and drop others in a one-time migration script.

### Requirement: Cada nova dosagem cria snapshot distinto
**Reason:** Replaced by uniqueness rule—only one dosage per fertilizer per recipe; distinct snapshot rule still applies per dosage create/revise, not per duplicate fertilizer rows.
**Migration:** N/A after duplicate consolidation.