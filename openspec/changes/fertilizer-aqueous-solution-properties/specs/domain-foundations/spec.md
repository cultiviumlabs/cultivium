# Spec Delta: domain-foundations

## ADDED Requirements

### Requirement: Propriedades opcionais de solução aquosa do fertilizante
O fertilizante MAY persistir `waterSolubilityGramsPerLiterAt20C`, `aqueousSolutionPhOnePercent` e `aqueousSolutionConductivityMicrosiemensPerCm` conforme requisitos seguintes. Ausência de cada campo MUST significar não informado. O domínio MUST NOT inventar valores em registros legados ou importados sem esses campos.

#### Scenario: Persistir fertilizante sem propriedades de solução aquosa
- **WHEN** o sistema persiste fertilizante válido sem informar solubilidade, pH ou condutividade
- **THEN** os três campos permanecem ausentes no registro
- **AND** o fertilizante é considerado válido

#### Scenario: Persistir propriedades informadas
- **WHEN** o usuário salva fertilizante sólido com `waterSolubilityGramsPerLiterAt20C` 350, `aqueousSolutionPhOnePercent` 5,2 e `aqueousSolutionConductivityMicrosiemensPerCm` 1200
- **THEN** o sistema persiste os três valores com os tipos exigidos

### Requirement: Solubilidade em água somente para sólidos
`waterSolubilityGramsPerLiterAt20C` MUST ser permitido apenas quando `physicalState` é `SOLID`. Para `physicalState` `LIQUID`, o campo MUST estar ausente. Tentativa de persistir solubilidade em fertilizante líquido MUST ser recusada.

#### Scenario: Recusar solubilidade em fertilizante líquido
- **WHEN** o usuário tenta salvar fertilizante com `physicalState` `LIQUID` e `waterSolubilityGramsPerLiterAt20C` informado
- **THEN** o sistema recusa a operação

#### Scenario: Solubilidade ausente em líquido válido
- **WHEN** o usuário salva fertilizante líquido com pH ou condutividade opcionais e sem solubilidade
- **THEN** o sistema persiste o fertilizante
- **AND** `waterSolubilityGramsPerLiterAt20C` permanece ausente

### Requirement: Validação numérica das propriedades de solução aquosa
Quando presentes: `waterSolubilityGramsPerLiterAt20C` e `aqueousSolutionConductivityMicrosiemensPerCm` MUST ser inteiros ≥ 0. `aqueousSolutionPhOnePercent` MUST ser finito e estar no intervalo fechado 0 a 14. Valores não inteiros onde se exige inteiro, não finitos ou fora do intervalo de pH MUST ser recusados.

#### Scenario: Recusar solubilidade não inteira
- **WHEN** o usuário tenta salvar `waterSolubilityGramsPerLiterAt20C` 12,5 em fertilizante sólido
- **THEN** o sistema recusa a operação

#### Scenario: Recusar condutividade negativa ou não inteira
- **WHEN** o usuário tenta salvar `aqueousSolutionConductivityMicrosiemensPerCm` -1 ou 10,2
- **THEN** o sistema recusa a operação

#### Scenario: Recusar pH fora de faixa
- **WHEN** o usuário tenta salvar `aqueousSolutionPhOnePercent` 14,5 ou não finito
- **THEN** o sistema recusa a operação

#### Scenario: Aceitar pH decimal na faixa
- **WHEN** o usuário salva `aqueousSolutionPhOnePercent` 6,25
- **THEN** o sistema persiste o valor

### Requirement: Propriedades de solução aquosa fora do motor nutricional
Valores de solubilidade, pH e condutividade no cadastro de fertilizante MUST NOT alterar conversão de concentração, unidade de planejamento, captura de snapshot, entrega de nutrientes em receitas ou custo. São metadados de catálogo apenas.

#### Scenario: Dosagem não depende de pH cadastrado
- **GIVEN** fertilizante com composição válida e `aqueousSolutionPhOnePercent` informado
- **WHEN** o usuário inclui dosagem em um programa
- **THEN** o sistema aplica as mesmas regras de quantidade e snapshot que para fertilizante sem pH informado