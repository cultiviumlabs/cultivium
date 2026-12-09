# Spec Delta: domain-foundations

## MODIFIED Requirements

### Requirement: Exclusão definitiva com integridade referencial
O sistema MUST impedir a exclusão definitiva de nutrientes referenciados por composições ou snapshots. Para fertilizantes, o sistema MUST remover referências persistidas em cascata e então remover o registro do fertilizante, conforme os cenários abaixo.

#### Scenario: Impedir exclusão definitiva de nutriente referenciado
- **WHEN** o usuário tenta excluir definitivamente um nutriente referenciado por composição ou snapshot
- **THEN** o sistema impede a exclusão e informa que o nutriente está em uso

#### Scenario: Impedir exclusão definitiva de fertilizante referenciado por dosagem ou snapshot
- **GIVEN** o Fertilizante F possui ao menos uma dosagem em programa nutricional e snapshots em `dosageSnapshots` referenciando F
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante F e confirma
- **THEN** o sistema remove as dosagens e os snapshots referenciando F
- **AND** remove o registro do Fertilizante F

#### Scenario: Impedir exclusão por snapshot órfão em dosageSnapshots
- **GIVEN** registro em `dosageSnapshots` que referencia o Fertilizante F (inclusive snapshot órfão após exclusão de dosagem)
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante F e confirma
- **THEN** o sistema remove os snapshots referenciando F
- **AND** remove o registro do Fertilizante F

#### Scenario: Impedir exclusão definitiva de fertilizante com composição cadastrada
- **GIVEN** que o Fertilizante D possui ao menos uma declaração de composição
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante D e confirma
- **THEN** o sistema remove as declarações de composição do Fertilizante D
- **AND** remove o registro do Fertilizante D

#### Scenario: Impedir exclusão definitiva de fertilizante com registro de preço
- **GIVEN** que o Fertilizante E possui ao menos um registro de preço associado
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante E e confirma
- **THEN** o sistema remove os registros de preço do Fertilizante E
- **AND** remove o registro do Fertilizante E

#### Scenario: Permitir exclusão definitiva de fertilizante sem referências
- **GIVEN** que o Fertilizante C não é referenciado por declaração de composição, registro de preço, dosagem nem snapshot
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante C
- **THEN** o sistema remove o registro

## ADDED Requirements

### Requirement: Cascata de exclusão de fertilizante em programas nutricionais
Ao excluir definitivamente um fertilizante, o sistema MUST remover o identificador do fertilizante de `fertilizerDisplayOrderIds` quando presente e MUST recalcular entregas nutricionais das receitas afetadas após remover dosagens.

#### Scenario: Remover ordem de exibição sem dosagens
- **GIVEN** programa P lista o Fertilizante F em `fertilizerDisplayOrderIds` mas não possui dosagens de F
- **WHEN** o usuário exclui definitivamente o Fertilizante F
- **THEN** F não consta mais em `fertilizerDisplayOrderIds` de P

#### Scenario: Recalcular receita após remover dosagens na cascata
- **GIVEN** receita R possui dosagem do Fertilizante F com quantidade maior que zero
- **WHEN** o usuário exclui definitivamente o Fertilizante F
- **THEN** a dosagem de F em R deixa de existir
- **AND** as entregas nutricionais persistidas de R são recalculadas sem F