# Spec Delta: domain-foundations

## MODIFIED Requirements

### Requirement: Modelo de dados da entidade Fertilizante
Cada fertilizante persistido MUST possuir `id`, `name`, `physicalState`, `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams`, `physicalPropertiesStatus`, `isArchived`, `createdAt` e `updatedAt` conforme regras deste change; `description` opcional. MUST NOT persistir `densityValue`, `densityUnit`, marca, fornecedor nem SKU.

#### Scenario: Persistir fertilizante com campos obrigatórios
- **WHEN** o sistema persiste um fertilizante válido
- **THEN** o registro contém `id`, `name`, `physicalState`, `physicalPropertiesStatus`, `isArchived`, `createdAt` e `updatedAt`
- **AND** quando `physicalPropertiesStatus` é `COMPLETE`, contém `packageQuantityValue`, `packageQuantityUnit` e `netWeightGrams`

#### Scenario: Cadastro válido de fertilizante
- **WHEN** o usuário cadastra fertilizante com nome "MAP", física de embalagem válida, descrição opcional e sem declarações de composição
- **THEN** o sistema persiste o fertilizante
- **AND** não persiste campos de densidade editável

#### Scenario: Persistir fertilizante líquido com embalagem
- **WHEN** o usuário cadastra fertilizante com `physicalState` `LIQUID`, `packageQuantityValue` 946, `packageQuantityUnit` `ML` e `netWeightGrams` 1070
- **THEN** o sistema persiste todos os campos obrigatórios
- **AND** `physicalPropertiesStatus` é `COMPLETE`

#### Scenario: Persistir fertilizante sólido com embalagem
- **WHEN** o usuário cadastra fertilizante com `physicalState` `SOLID`, `packageQuantityValue` 1000, `packageQuantityUnit` `G` e `netWeightGrams` 1000
- **THEN** o sistema persiste o registro com `physicalPropertiesStatus` `COMPLETE`
- **AND** `netWeightGrams` é igual a `packageQuantityValue`

### Requirement: Fertilizer planning unit for program cells
For program spreadsheet editing, the system MUST derive `quantityUnit` for a fertilizer row as `ML` when `physicalState` is `LIQUID` and as `G` when `physicalState` is `SOLID`. The derivation MUST use `physicalState` only, not inferred density. The user MUST NOT choose `quantityUnit` per cell.

#### Scenario: Liquid fertilizer uses milliliters
- **GIVEN** fertilizer L has `physicalState` `LIQUID` and `physicalPropertiesStatus` `COMPLETE`
- **WHEN** the user adds L to a program plan
- **THEN** all week dosages for L use `quantityUnit` `ML`

#### Scenario: Solid fertilizer uses grams
- **GIVEN** fertilizer S has `physicalState` `SOLID` and `physicalPropertiesStatus` `COMPLETE`
- **WHEN** the user adds S to a program plan
- **THEN** all week dosages for S use `quantityUnit` `G`

#### Scenario: Incomplete package physics does not infer unit
- **GIVEN** fertilizer X has `physicalPropertiesStatus` `NEEDS_REGISTRATION`
- **WHEN** the user attempts to add X to a program plan
- **THEN** the system refuses the operation until package physics are complete

### Requirement: Conversão entre bases de concentração
Conversão entre `G_PER_L` e `MG_PER_L` MUST ser obrigatória com fator 1.000 e MUST NOT depender de densidade. Conversões entre bases massa/massa e massa/volume MUST exigir densidade derivada válida de embalagem para líquidos `COMPLETE` e MUST NOT presumir densidade.

#### Scenario: Converter G_PER_L para MG_PER_L
- **GIVEN** declaração com `concentrationBase` `G_PER_L` e `declaredValue` 2,5
- **WHEN** o domínio converte para `MG_PER_L` na mesma substância declarada
- **THEN** o resultado numérico é 2.500 mg/L
- **AND** a conversão não utiliza densidade

#### Scenario: Converter MG_PER_L para G_PER_L
- **GIVEN** declaração com `declaredValue` 150 e `concentrationBase` `MG_PER_L`
- **WHEN** o domínio converte para `G_PER_L`
- **THEN** o resultado numérico é 0,15 g/L

#### Scenario: Conversão PERCENT_MASS_MASS para base por volume com densidade
- **WHEN** uma declaração em `PERCENT_MASS_MASS` precisa ser convertida para concentração por volume e o fertilizante líquido possui embalagem completa para densidade derivada
- **THEN** o sistema pode calcular usando densidade derivada
- **AND** não usa densidade digitada pelo usuário

#### Scenario: Conversão PERCENT_MASS_MASS sem densidade
- **WHEN** uma declaração em `PERCENT_MASS_MASS` precisa ser convertida para concentração por volume e o fertilizante não possui física de embalagem suficiente para densidade derivada
- **THEN** o resultado da conversão é indisponível
- **AND** nenhuma concentração por volume substituta é inventada

#### Scenario: Bases diferentes sem conversão válida
- **WHEN** duas declarações usam `concentrationBase` distintas sem conversão dimensional possível
- **THEN** o sistema não as trata como equivalentes

#### Scenario: Sólido sem conversão massa para volume fictícia
- **GIVEN** fertilizante com `physicalState` `SOLID` e composição em `PERCENT_MASS_MASS`
- **WHEN** uma operação exigiria densidade para tratar gramas de produto como mililitros
- **THEN** o sistema não aplica densidade
- **AND** o resultado permanece baseado em massa

### Requirement: Modelo de dados do snapshot de dosagem
Cada registro em `dosageSnapshots` MUST incluir `compositionEntries`, física de embalagem capturada (`physicalState`, `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams`), `priceCapture`, `snapshotOrigin`, `applicationCapture` e `createdAt`, além de `id`, `fertilizerId` e `fertilizerName`. MUST NOT persistir par editável `densityValue`/`densityUnit`.

#### Scenario: Criar dosagem cria snapshot na coleção dosageSnapshots
- **WHEN** o usuário cria uma dosagem válida
- **THEN** o sistema persiste novo registro em `dosageSnapshots`
- **AND** define `activeSnapshotId` da dosagem para o `id` desse snapshot

#### Scenario: Não criar snapshot ao criar receita vazia
- **WHEN** o usuário cria programa, semana e receita sem dosagens
- **THEN** nenhum registro novo é criado em `dosageSnapshots`

#### Scenario: Snapshot captura composição completa no instante
- **GIVEN** fertilizante com duas declarações de composição válidas
- **WHEN** o usuário cria dosagem desse fertilizante
- **THEN** o snapshot persistido contém `compositionEntries` com as duas declarações capturadas
- **AND** cada entrada preserva valores declarados e normalizados do momento da inclusão
- **AND** copia física de embalagem do fertilizante na captura

#### Scenario: Renomear fertilizante não altera fertilizerName no snapshot
- **GIVEN** dosagem com snapshot cuja `fertilizerName` capturada é "Solução A"
- **WHEN** o usuário renomeia o fertilizante no cadastro para "Solução A Plus"
- **THEN** o snapshot mantém `fertilizerName` "Solução A"

#### Scenario: Snapshot na criação usa origem USER_CREATION
- **WHEN** o usuário cria uma dosagem válida
- **THEN** o snapshot persistido possui `snapshotOrigin` `USER_CREATION`
- **AND** possui `applicationCapture` com os quatro campos de aplicação informados

## REMOVED Requirements

### Requirement: Densidade opcional e coerente do fertilizante
**Reason:** Densidade passa a ser derivada da embalagem para líquidos; sólidos não possuem densidade cadastral.
**Migration:** Remover campos do cadastro e do backup; registros legados recebem `physicalPropertiesStatus` `NEEDS_REGISTRATION` até o usuário informar embalagem e peso líquido. Não inferir mL ou g a partir de densidade antiga.

### Requirement: Unidades de densidade do fertilizante
**Reason:** Unidades `KG_PER_L` e `G_PER_ML` deixam de ser persistidas no fertilizante.
**Migration:** Importações com densidade legada rejeitam ou convertem para fluxo de migração documentado sem persistir o par antigo.

## ADDED Requirements

### Requirement: Coerência entre estado físico e unidade da embalagem
`packageQuantityUnit` MUST ser `ML` se e somente se `physicalState` é `LIQUID`, e MUST ser `G` se e somente se `physicalState` é `SOLID`. Valores de `packageQuantityValue` e `netWeightGrams` MUST ser finitos e estritamente positivos. O sistema MUST recusar pares inconsistentes no cadastro e na importação.

#### Scenario: Recusar mL em sólido
- **WHEN** o usuário tenta salvar fertilizante `SOLID` com `packageQuantityUnit` `ML`
- **THEN** o sistema recusa a operação

#### Scenario: Recusar gramas em líquido
- **WHEN** o usuário tenta salvar fertilizante `LIQUID` com `packageQuantityUnit` `G`
- **THEN** o sistema recusa a operação

### Requirement: Peso líquido acoplado ao conteúdo em sólidos
Para `physicalState` `SOLID`, o sistema MUST definir `netWeightGrams` igual a `packageQuantityValue` em toda persistência. O usuário MUST NOT editar `netWeightGrams` independentemente do conteúdo da embalagem em sólidos.

#### Scenario: Atualizar embalagem sólida atualiza peso líquido
- **WHEN** o usuário altera `packageQuantityValue` de 1000 para 500 em fertilizante `SOLID`
- **THEN** `netWeightGrams` persistido é 500
- **AND** não existe divergência entre os dois campos

#### Scenario: Impedir edição manual divergente em sólido
- **WHEN** o domínio recebe tentativa de persistir sólido com `netWeightGrams` diferente de `packageQuantityValue`
- **THEN** o sistema recusa a operação

### Requirement: Densidade derivada para líquidos
Para `physicalState` `LIQUID` com `physicalPropertiesStatus` `COMPLETE`, o domínio MUST calcular densidade em gramas por litro como `netWeightGrams / packageQuantityValue * 1000`. A densidade derivada MUST NOT ser campo editável nem persistido no fertilizante. A densidade derivada MUST ser usada apenas quando uma conversão exige relação massa–volume.

#### Scenario: Exemplo normativo 946 mL e 1070 g
- **GIVEN** fertilizante líquido com `packageQuantityValue` 946, `packageQuantityUnit` `ML` e `netWeightGrams` 1070
- **WHEN** o domínio resolve densidade derivada
- **THEN** o valor é 1131,078 g/L com precisão IEEE-754 completa em etapas intermediárias

#### Scenario: Sem densidade sem dados suficientes
- **WHEN** fertilizante líquido tem `physicalPropertiesStatus` `NEEDS_REGISTRATION`
- **THEN** densidade derivada é indisponível
- **AND** conversões que dependem dela são indisponíveis

### Requirement: Exibição de densidade derivada no cadastro
A camada de apresentação MAY exibir densidade derivada para líquidos como informação somente leitura. MUST NOT oferecer campo editável de densidade.

#### Scenario: Densidade derivada somente leitura
- **WHEN** o usuário edita fertilizante líquido com embalagem válida
- **THEN** a interface pode mostrar densidade calculada em g/L
- **AND** não há campo para alterar densidade diretamente

### Requirement: Alternância de estado físico sem conversão silenciosa
Quando o usuário altera `physicalState` no cadastro, o sistema MUST NOT converter automaticamente valores numéricos entre massa e volume. O sistema MUST ajustar unidade permitida e regras de peso líquido conforme o novo estado.

#### Scenario: Trocar líquido para sólido
- **WHEN** o usuário muda `physicalState` de `LIQUID` para `SOLID`
- **THEN** `packageQuantityUnit` passa a `G`
- **AND** valores existentes não são multiplicados ou divididos silenciosamente pela densidade anterior

### Requirement: Cálculo normativo de nitrogênio líquido em massa por embalagem
Com fertilizante `LIQUID`, embalagem 946 mL, `netWeightGrams` 1070 e declaração 2 % `PERCENT_MASS_MASS` de N, o domínio MUST calcular 21,4 g de N na embalagem inteira, 21400 mg de N total, aproximadamente 22,62156 mg de N por mL de produto, e aproximadamente 226,22 mg de N para dosagem de 10 mL em planejamento que use essa quantidade de produto, arredondando somente na apresentação.

#### Scenario: Embalagem inteira de N
- **GIVEN** composição normalizada 2 % m/m de N e física de embalagem do exemplo normativo
- **WHEN** o domínio calcula massa total de N na embalagem
- **THEN** o resultado é 21400 mg

#### Scenario: N por mL de produto
- **GIVEN** o mesmo fertilizante
- **WHEN** o domínio calcula concentração de N por mL de produto
- **THEN** o resultado é aproximadamente 22,62156 mg/mL antes do arredondamento de exibição

#### Scenario: Dosagem 10 mL
- **GIVEN** o mesmo fertilizante
- **WHEN** a calculadora de nutrientes aplica 10 mL de produto
- **THEN** o resultado é aproximadamente 226,22 mg de N na apresentação

### Requirement: Cálculo normativo de nitrogênio sólido
Com fertilizante `SOLID`, `packageQuantityValue` 1000 g, `netWeightGrams` 1000 e declaração 2 % `PERCENT_MASS_MASS` de N, o domínio MUST calcular 20 mg de N por grama de produto e 100 mg de N para dosagem de 5 g, sem usar densidade.

#### Scenario: mg por grama de produto sólido
- **GIVEN** composição 2 % m/m de N e embalagem 1000 g
- **WHEN** o domínio calcula mg de N por grama de produto
- **THEN** o resultado é 20 mg/g

#### Scenario: Dosagem 5 g de sólido
- **GIVEN** o mesmo fertilizante
- **WHEN** a calculadora aplica 5 g de produto
- **THEN** o resultado é 100 mg de N

### Requirement: Migração de dados legados de densidade
Na migração de schema local, fertilizantes que possuíam apenas `densityValue` e `densityUnit` MUST receber `physicalPropertiesStatus` `NEEDS_REGISTRATION` sem preencher `packageQuantityValue` ou `netWeightGrams` inferidos a partir da densidade. O sistema MUST NOT descartar nome, composição nem histórico. O sistema MUST reportar em inglês na interface quais fertilizantes precisam de atualização cadastral.

#### Scenario: Densidade legada não reconstrói embalagem
- **GIVEN** fertilizante persistido apenas com densidade 1,12 kg/L legada
- **WHEN** a migração conclui
- **THEN** o registro não contém `packageQuantityValue` inventado
- **AND** `physicalPropertiesStatus` é `NEEDS_REGISTRATION`

#### Scenario: Relatório de atualização cadastral
- **WHEN** existem fertilizantes com `NEEDS_REGISTRATION` após migração
- **THEN** o usuário vê lista ou aviso identificando cada fertilizante a completar

### Requirement: Percentual do cadastro padrão sem escolha m/v ou m/m
No formulário padrão de nutrientes do fertilizante (grade de percentuais), o usuário MUST informar apenas um valor percentual por nutriente. O sistema MUST NOT exigir seleção entre massa/volume e massa/massa. Ao persistir, o domínio MUST definir `concentrationBase` `PERCENT_MASS_MASS` para fertilizantes `SOLID` e `LIQUID`.

#### Scenario: Sólido persiste percentual como m/m
- **WHEN** o usuário cadastra 2 % de N em fertilizante `SOLID` pelo formulário padrão
- **THEN** a declaração persistida usa `concentrationBase` `PERCENT_MASS_MASS`
- **AND** o cálculo de nutrientes em dosagem gramas não usa densidade do produto

#### Scenario: Líquido persiste percentual como m/m com densidade derivada na dosagem
- **WHEN** o usuário cadastra 2 % de N em fertilizante `LIQUID` com embalagem completa pelo formulário padrão
- **THEN** a declaração persistida usa `concentrationBase` `PERCENT_MASS_MASS`
- **AND** dosagens em mililitros usam densidade derivada de mL e peso líquido para obter massa de produto

#### Scenario: Sólido não trata gramas como mililitros
- **GIVEN** fertilizante `SOLID` com 2 % m/m de N
- **WHEN** a dosagem planejada é 5 g
- **THEN** o sistema calcula 100 mg de N
- **AND** não aplica densidade 1 g/L como conversão volumétrica fictícia

### Requirement: Fertilizante completo obrigatório ao salvar
Criar ou atualizar fertilizante MUST exigir `physicalPropertiesStatus` `COMPLETE` com `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams` e `physicalState` válidos e coerentes. O sistema MUST recusar salvar fertilizante novo ou editado com física de embalagem incompleta.

#### Scenario: Recusar salvar líquido sem peso líquido
- **WHEN** o usuário tenta salvar fertilizante `LIQUID` com mL de embalagem mas sem `netWeightGrams` válido
- **THEN** o sistema recusa a operação

#### Scenario: Migrado incompleto até edição bem-sucedida
- **GIVEN** fertilizante carregado com `physicalPropertiesStatus` `NEEDS_REGISTRATION` após migração
- **WHEN** o usuário tenta salvar sem preencher embalagem completa
- **THEN** o sistema recusa o salvamento
- **WHEN** o usuário preenche embalagem e peso válidos e salva
- **THEN** `physicalPropertiesStatus` passa a `COMPLETE`

### Requirement: Preservação da normalização estequiométrica
Alterações de física de embalagem MUST NOT alterar regras de `chemicalForm`, conversão P₂O₅ para P nem K₂O para K já normatizadas. Testes de conversão estequiométrica existentes MUST continuar válidos após a refatoração da calculadora.

#### Scenario: P2O5 após refatoração
- **WHEN** declaração de fósforo com `chemicalForm` `P2O5` é normalizada
- **THEN** `normalizedValue` obedece ao fator estequiométrico vigente
- **AND** a entrega de nutrientes usa o valor normalizado com a nova física de embalagem