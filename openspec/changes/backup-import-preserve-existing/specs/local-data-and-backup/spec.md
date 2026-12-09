# Spec Delta: local-data-and-backup

## ADDED Requirements

### Requirement: Importação incremental preservando registros existentes

O sistema MUST permitir importar um arquivo válido inserindo apenas registros cujo `id` ainda não existe localmente na respectiva coleção, preservando integralmente os registros já persistidos com o mesmo `id`. Registros do arquivo com `id` já presente localmente MUST ser ignorados sem atualizar o registro local. A comparação MUST ocorrer por coleção usando o campo `id` do registro.

#### Scenario: Inserir apenas ids ausentes localmente

- **GIVEN** nutriente com `id` N já existe localmente
- **AND** arquivo válido contém nutriente com `id` N e nutriente com `id` M ausente localmente
- **WHEN** o usuário confirma importação incremental
- **THEN** o nutriente local com `id` N permanece inalterado
- **AND** o nutriente com `id` M do arquivo é persistido
- **AND** nenhum outro dado local é removido

#### Scenario: Ignorar registro com id já existente em qualquer coleção

- **GIVEN** fertilizante com `id` F existe localmente
- **WHEN** o usuário confirma importação incremental de arquivo que inclui fertilizante com o mesmo `id` F e dados diferentes
- **THEN** o fertilizante local com `id` F permanece inalterado
- **AND** o registro do arquivo para `id` F não substitui nem mescla campos

#### Scenario: Validação de integridade referencial do plano de merge

- **GIVEN** arquivo válido pelo contrato JSON
- **WHEN** o usuário solicita importação incremental
- **THEN** o sistema valida que cada registro marcado para inserção referencia apenas ids presentes no banco local ou em registros também marcados para inserção no mesmo arquivo
- **AND** recusa a operação com mensagem em inglês antes de qualquer escrita se alguma referência obrigatória não puder ser satisfeita

#### Scenario: Plano vazio quando todos os ids já existem

- **GIVEN** todos os registros do arquivo possuem `id` já presentes localmente em suas coleções
- **WHEN** o usuário confirma importação incremental
- **THEN** o banco local permanece equivalente ao estado anterior
- **AND** o sistema informa em inglês que nenhum registro novo foi importado

#### Scenario: Falha por restrição de unicidade não-id na importação incremental

- **GIVEN** arquivo com fertilizante novo cujo `id` não existe localmente mas cujo nome normalizado conflita com fertilizante já cadastrado
- **WHEN** o usuário confirma importação incremental
- **THEN** a operação falha sem persistir inserções parciais
- **AND** o sistema informa em inglês que a restauração não completou

### Requirement: Escolha explícita do modo de importação na interface

Após validação bem-sucedida do arquivo, a interface MUST oferecer ao usuário duas ações distintas e explícitas: substituição integral do banco local e importação incremental por `id`. Os textos, resumos e confirmações MUST estar em inglês.

#### Scenario: Resumo pré-confirmação com duas ações

- **WHEN** o arquivo é válido
- **THEN** the system presents record counts for the nine backup collections in English
- **AND** offers a destructive action that clearly states local data will be fully replaced
- **AND** offers a separate action that clearly states only records with ids not already local will be added
- **AND** for importação incremental, presents em inglês quantos registros serão adicionados e quantos serão ignorados por coleção
- **AND** aguarda confirmação explícita para a ação escolhida

#### Scenario: Cancelar antes de importar

- **WHEN** o usuário cancela na confirmação
- **THEN** o banco local permanece inalterado

#### Scenario: Sem migração de versão de formato

- **WHEN** o arquivo passa na validação do contrato vigente
- **THEN** o sistema não oferece migração de versão do arquivo JSON
- **AND** o usuário escolhe entre substituição integral ou importação incremental por `id`

## MODIFIED Requirements

### Requirement: Importação por substituição integral

Após validação e confirmação explícita da ação de substituição integral, a importação MUST substituir integralmente o banco local, sem mesclagem nem migração de versão de formato.

#### Scenario: Resumo pré-importação com contagens

- **WHEN** o arquivo é válido e o usuário escolhe substituição integral
- **THEN** the system presents record counts for `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages`, and `dosageSnapshots` in English in the UI
- **AND** clearly states in English that local data will be fully replaced
- **AND** aguarda confirmação explícita

#### Scenario: Cancelar substituição

- **WHEN** o usuário cancela na confirmação de substituição integral
- **THEN** o banco local permanece inalterado

#### Scenario: Importação válida preserva IDs e snapshots do arquivo

- **GIVEN** arquivo válido com dados B
- **WHEN** o usuário confirma substituição integral
- **THEN** o banco local passa a refletir B integralmente
- **AND** identificadores e `activeSnapshotId` são os do arquivo
- **AND** todos os `dosageSnapshots` de B são restaurados, inclusive históricos
- **AND** nenhum dado anterior permanece mesclado

#### Scenario: Importar sem escolha de versão ou mesclagem

- **WHEN** o arquivo passa na validação do contrato vigente
- **THEN** o usuário escolhe explicitamente substituição integral ou importação incremental por `id`
- **AND** o sistema não oferece migração de versão do arquivo JSON

### Requirement: Restauração atômica

Substituição integral e importação incremental MUST ser atômicas: falha após o início não pode deixar o banco parcialmente atualizado.

#### Scenario: Falha durante restauração

- **WHEN** ocorre falha depois do início da substituição integral ou da importação incremental
- **THEN** o banco anterior permanece íntegro e utilizável
- **AND** the user is informed in English that restoration did not complete