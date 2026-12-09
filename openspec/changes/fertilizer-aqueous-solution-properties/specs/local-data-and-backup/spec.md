# Spec Delta: local-data-and-backup

## ADDED Requirements

### Requirement: Campos opcionais de solução aquosa em fertilizers no backup
O inventário §2.1 para `fertilizers` MUST incluir as chaves opcionais `waterSolubilityGramsPerLiterAt20C`, `aqueousSolutionPhOnePercent` e `aqueousSolutionConductivityMicrosiemensPerCm` com os mesmos tipos e regras do domínio. Exportação MUST emitir cada chave somente quando o valor estiver persistido. Importação MUST aceitar registros que omitam todas as chaves (retrocompatibilidade).

#### Scenario: Importar backup legado sem propriedades de solução aquosa
- **WHEN** o arquivo contém `fertilizers` válidos sem `waterSolubilityGramsPerLiterAt20C`, `aqueousSolutionPhOnePercent` nem `aqueousSolutionConductivityMicrosiemensPerCm`
- **THEN** o sistema conclui a importação conforme demais validações
- **AND** os fertilizantes importados não possuem esses campos

#### Scenario: Exportar fertilizante com condutividade
- **GIVEN** fertilizante persistido com `aqueousSolutionConductivityMicrosiemensPerCm` 800
- **WHEN** o usuário exporta backup
- **THEN** o registro em `fertilizers` inclui `aqueousSolutionConductivityMicrosiemensPerCm` 800

#### Scenario: Recusar propriedade desconhecida permanece
- **WHEN** um registro em `fertilizers` contém propriedade não listada no inventário §2.1
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

## MODIFIED Requirements

### Requirement: Inventário do contrato JSON
O contrato de backup MUST usar os nomes de coleção e campos documentados em `design.md` §2.1 para: `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages` e `dosageSnapshots`. Na importação, cada registro MUST respeitar obrigatoriedade, tipos, enums, pares opcionais coerentes (densidade, preço no snapshot), regras de solução aquosa em `fertilizers` quando informadas, e referências por UUID.

#### Scenario: Recusar propriedade desconhecida em registro
- **WHEN** um registro em qualquer coleção contém propriedade não listada no inventário §2.1 para aquele tipo
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar campo obrigatório ausente em nutriente
- **WHEN** um item em `nutrients` omite `atomicMass` ou `category`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar solubilidade em fertilizante líquido na importação
- **WHEN** o arquivo contém fertilizante com `physicalState` `LIQUID` e `waterSolubilityGramsPerLiterAt20C` presente
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: Recusar tipo inválido de propriedade de solução aquosa
- **WHEN** o arquivo contém fertilizante com `aqueousSolutionConductivityMicrosiemensPerCm` não inteiro ou `aqueousSolutionPhOnePercent` fora de 0–14
- **THEN** o sistema recusa o arquivo antes de substituir o banco local