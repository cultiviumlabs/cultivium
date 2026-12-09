# Spec Delta: domain-foundations

## MODIFIED Requirements

### Requirement: Modelo de dados do programa nutricional
Cada programa persistido MUST possuir `id` (UUID v4), `name` (texto obrigatório não vazio), `description` (opcional), `referenceVolume`, `referenceVolumeUnit` (`L` na primeira versão), `createdAt` e `updatedAt`. O programa MAY possuir `fertilizerDisplayOrderIds` (array opcional de UUID v4 de fertilizantes). Quando presente, o array MUST NOT conter identificadores duplicados. Quando ausente ou vazio, as linhas de fertilizante na planilha MUST usar ordenação por nome ascendente.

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

#### Scenario: Recusar ordem de fertilizante com id duplicado
- **WHEN** o usuário ou importação tenta persistir `fertilizerDisplayOrderIds` com o mesmo fertilizer id duas vezes
- **THEN** o sistema recusa a operação antes de persistir o programa

### Requirement: Duplicação de programa nutricional
Duplicar um programa MUST copiar programa, semanas, receitas e dosagens e MUST clonar cada snapshot referenciado por `activeSnapshotId` com **novos** UUIDs e `snapshotOrigin` `PROGRAM_DUPLICATION` no clone, atualizando `activeSnapshotId` nas dosagens da cópia. Quando o programa fonte possui `fertilizerDisplayOrderIds` não vazio, a cópia MUST preservar a mesma sequência de ids de fertilizante.

#### Scenario: Duplicar programa clona snapshots com novos identificadores
- **GIVEN** programa original com dosagem cuja `activeSnapshotId` é S
- **WHEN** o usuário duplica o programa
- **THEN** a dosagem na cópia possui `activeSnapshotId` S' diferente de S
- **AND** existe registro S' em `dosageSnapshots` com conteúdo equivalente ao de S no momento da duplicação
- **AND** o snapshot S original do programa fonte permanece inalterado

#### Scenario: Duplicar programa gera novos identificadores na árvore
- **GIVEN** programa P com semana W, receita R e dosagem D
- **WHEN** o usuário duplica o programa
- **THEN** a cópia possui novo `id` de programa, semana, receita e dosagem
- **AND** nenhum desses identificadores coincide com P, W, R ou D

#### Scenario: Duplicar programa copia ordem de linhas de fertilizante
- **GIVEN** programa fonte com `fertilizerDisplayOrderIds` definindo ordem personalizada
- **WHEN** o usuário duplica o programa
- **THEN** o programa cópia possui a mesma sequência `fertilizerDisplayOrderIds`