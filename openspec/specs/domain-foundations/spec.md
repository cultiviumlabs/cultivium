# domain-foundations Specification

## Purpose

Define entidades, relações, unidades, conversões, snapshots, integridade e regras de ciclo de vida do domínio Cultivium, incluindo os limites do que este change cobre no motor de cálculo.

## Requirements

### Requirement: Domain values independent of UI language
Domain enums, persisted field values, seed catalog text, snapshot-captured names, and backup JSON contracts MUST remain defined by this capability and `design.md` without automatic translation for UI localization. The presentation layer MUST display user-facing labels in English per `design.md` §9 and `specs/application-architecture/spec.md` without rewriting stored values or altering the validation rules in this spec.

#### Scenario: Category enum unchanged in persistence
- **WHEN** a nutrient is stored with `category` `macronutriente`, `micronutriente` or `benéfico`
- **THEN** the persisted value remains one of those domain enum strings
- **AND** the application may show an English category label in the UI without changing the stored value

#### Scenario: User-entered names not auto-translated
- **WHEN** a user saves a fertilizer or nutrient name in any human language
- **THEN** the system persists and validates that name as entered
- **AND** the system does not automatically translate the stored name because the UI is English

#### Scenario: Domain rules authoritative regardless of UI copy
- **WHEN** a scenario in this spec describes observable domain behavior
- **THEN** that behavior remains the acceptance criterion
- **AND** UI language policy does not relax or replace domain invariants

### Requirement: Identificadores UUID versão 4
O sistema MUST gerar identificadores UUID versão 4 para cada entidade persistida. Cada identificador MUST ser único dentro do seu tipo de entidade, MUST permanecer inalterado na exportação e na importação e MUST ser usado em todas as referências entre entidades.

#### Scenario: Referência entre entidades por identificador
- **WHEN** uma declaração de composição vincula um fertilizante a um nutriente
- **THEN** a declaração armazena os identificadores UUID do fertilizante e do nutriente, não cópias desconectadas dos dados

#### Scenario: Unicidade por tipo de entidade
- **WHEN** o sistema tenta persistir dois nutrientes com o mesmo identificador
- **THEN** a operação é recusada

### Requirement: Biblioteca independente de nutrientes
O sistema MUST manter nutrientes como entidades independentes de fertilizantes.

#### Scenario: Reutilizar nutriente
- **WHEN** dois fertilizantes possuem fósforo em suas composições
- **THEN** ambos podem referenciar o mesmo nutriente fósforo da biblioteca

### Requirement: Nutriente como elemento químico
Um nutriente MUST representar um elemento químico utilizado na nutrição vegetal, identificado pelo símbolo químico do elemento. Um nutriente MUST NOT representar um composto químico nem uma forma de declaração de fertilizante (por exemplo P₂O₅ ou K₂O). Formas de declaração MUST ser modeladas na declaração de composição do fertilizante, não como registros de nutriente adicionais.

#### Scenario: Fósforo elementar é nutriente
- **GIVEN** que o nutriente fósforo possui símbolo químico P na biblioteca
- **WHEN** o usuário declara fósforo na composição de um fertilizante como P₂O₅
- **THEN** a declaração referencia o nutriente P
- **AND** preserva P₂O₅ como forma química declarada na composição, não como outro nutriente

#### Scenario: Potássio elementar é nutriente
- **GIVEN** que o nutriente potássio possui símbolo químico K na biblioteca
- **WHEN** o usuário declara potássio na composição como K₂O
- **THEN** a declaração referencia o nutriente K
- **AND** não cria nem referencia um nutriente separado para K₂O

### Requirement: Modelo de dados da entidade Nutriente
Cada nutriente persistido MUST possuir os campos: `id` (UUID v4, gerado pela aplicação, imutável), `name` (texto obrigatório não vazio), `symbol` (texto obrigatório não vazio, símbolo químico), `category` (macronutriente, micronutriente ou benéfico), `atomicMass` (decimal em g/mol, finito e estritamente positivo), `description` (texto opcional), `isArchived` (boolean), `createdAt` e `updatedAt` (data/hora gerenciadas pela aplicação).

#### Scenario: Persistir nutriente com campos obrigatórios
- **WHEN** o sistema persiste um nutriente válido
- **THEN** o registro contém `id`, `name`, `symbol`, `category`, `atomicMass`, `isArchived`, `createdAt` e `updatedAt`
- **AND** `description` pode estar ausente ou vazia

#### Scenario: Recusar nutriente sem nome
- **WHEN** o usuário tenta salvar um nutriente com nome vazio ou ausente
- **THEN** o sistema recusa a operação

#### Scenario: Recusar nutriente sem símbolo
- **WHEN** o usuário tenta salvar um nutriente com símbolo vazio ou ausente
- **THEN** o sistema recusa a operação

#### Scenario: Recusar categoria inválida
- **WHEN** o usuário tenta salvar um nutriente com valor de `category` fora de macronutriente, micronutriente ou benéfico
- **THEN** o sistema recusa a operação

### Requirement: Seed normativo de dezesseis nutrientes
O sistema MUST provisionar na biblioteca inicial exatamente dezesseis nutrientes mantidos pelo domínio, com símbolo químico e `category` conforme os cenários deste requisito. Quando a persistência já contém parte do catálogo normativo, o sistema MUST completar apenas os símbolos ausentes, sem duplicar símbolos já presentes nem substituir registros existentes.

#### Scenario: Biblioteca inicial contém os dezesseis nutrientes normativos
- **WHEN** o usuário utiliza o sistema pela primeira vez em um ambiente sem dados locais de nutrientes
- **THEN** a biblioteca disponível inclui exatamente dezesseis nutrientes do seed com símbolos N, P, K, Ca, Mg, S, Fe, Mn, Zn, B, Cu, Co, Mo, Cl, Si e Na
- **AND** não há outros registros provisionados automaticamente além desses dezesseis

#### Scenario: Macronutrientes do seed com categoria macronutriente
- **GIVEN** que a biblioteca inicial foi provisionada
- **WHEN** o usuário consulta os nutrientes com símbolos N, P, K, Ca, Mg e S
- **THEN** cada registro possui `category` macronutriente

#### Scenario: Micronutrientes do seed com categoria micronutriente
- **GIVEN** que a biblioteca inicial foi provisionada
- **WHEN** o usuário consulta os nutrientes com símbolos Fe, Mn, Zn, B, Cu, Co, Mo e Cl
- **THEN** cada registro possui `category` micronutriente

#### Scenario: Benéficos do seed com categoria benéfico
- **GIVEN** que a biblioteca inicial foi provisionada
- **WHEN** o usuário consulta os nutrientes com símbolos Si e Na
- **THEN** cada registro possui `category` benéfico

### Requirement: Nitrogênio único na biblioteca de nutrientes
O nitrogênio MUST existir como um único nutriente com símbolo N. O sistema MUST NOT cadastrar nitrogênio nítrico e nitrogênio amoniacal como nutrientes distintos na biblioteca.

#### Scenario: Nitrogênio aparece uma única vez no catálogo inicial
- **GIVEN** que a biblioteca inicial foi provisionada
- **WHEN** o usuário consulta todos os nutrientes cujo símbolo corresponde a nitrogênio ou variantes de declaração de fertilizante
- **THEN** existe exatamente um nutriente com símbolo N
- **AND** não existe nutriente do seed para nitrogênio nítrico, nitrogênio amoniacal ou outras formas fracionadas de N na biblioteca de nutrientes

### Requirement: Seed sem formas de declaração como nutrientes
O seed MUST NOT incluir formas químicas de declaração de fertilizante como registros de nutriente separados.

#### Scenario: Seed sem nutrientes para formas de declaração de fertilizante
- **GIVEN** que a biblioteca inicial foi provisionada
- **WHEN** o usuário consulta a biblioteca de nutrientes
- **THEN** não existem nutrientes com símbolo ou identidade de P₂O₅, K₂O nem outras formas químicas de declaração de rótulo no lugar do elemento químico

### Requirement: Cadastro de nutrientes além do seed
O sistema MUST permitir que o usuário cadastre novos nutrientes além da biblioteca inicial. Nutrientes do seed e nutrientes criados pelo usuário MUST obedecer às mesmas regras de integridade e validação.

#### Scenario: Cadastrar nutriente além do seed
- **GIVEN** que o símbolo Ni não está presente na biblioteca inicial de dezesseis nutrientes
- **WHEN** o usuário cadastra um novo nutriente com símbolo Ni válido na tabela de referência de massa atômica
- **THEN** o sistema persiste o nutriente com as mesmas regras aplicadas aos nutrientes do seed

#### Scenario: Catálogo inicial não impede novos cadastros
- **GIVEN** que a biblioteca inicial contém os dezesseis nutrientes normativos
- **WHEN** o usuário consulta a biblioteca
- **THEN** o sistema não impede o cadastro de outros elementos químicos válidos não presentes no seed

### Requirement: Categoria exclusiva do nutriente
Cada nutriente MUST possuir exatamente uma `category` entre macronutriente, micronutriente e benéfico. O modelo MUST NOT suportar múltiplas categorias simultâneas, tags secundárias de classificação nem vínculo a mais de um valor de `category` no mesmo registro.

#### Scenario: Registro com uma única categoria
- **GIVEN** o nutriente sódio (símbolo Na) provisionado no seed
- **WHEN** o usuário consulta o registro persistido
- **THEN** `category` é benéfico
- **AND** o registro não contém lista, conjunto ou metadado adicional de categorias secundárias

### Requirement: Massa atômica atribuída pela referência do domínio
O campo `atomicMass` MUST ser atribuído pelo domínio a partir de uma tabela de referência interna. O usuário MUST NOT editar `atomicMass` livremente no cadastro ou na edição do nutriente.

#### Scenario: Massa atômica do seed vem da referência do domínio
- **WHEN** o nutriente fósforo (símbolo P) é provisionado na biblioteca inicial
- **THEN** `atomicMass` é o valor definido na tabela de referência interna para P
- **AND** o usuário não pode alterar `atomicMass` por edição livre no cadastro do nutriente

#### Scenario: Recusar massa atômica inválida na persistência
- **WHEN** um registro de nutriente chega à persistência com `atomicMass` zero, negativa, ausente ou não finita
- **THEN** o sistema recusa a operação

### Requirement: Resolução de massa atômica no cadastro de nutriente
Ao cadastrar nutriente pelo usuário, o sistema MUST resolver `atomicMass` automaticamente pelo `symbol` informado (comparação case-insensitive, após normalização de espaços). Se o símbolo não existir na tabela de referência, o cadastro MUST ser recusado.

#### Scenario: Resolver massa atômica ao cadastrar nutriente pelo usuário
- **GIVEN** que o símbolo Ni existe na tabela de referência interna
- **WHEN** o usuário cadastra nutriente com símbolo `ni` (diferente capitalização)
- **THEN** o sistema normaliza o símbolo conforme regras de persistência
- **AND** atribui `atomicMass` a partir da referência para Ni
- **AND** persiste `atomicMass` finita e estritamente positiva

#### Scenario: Recusar nutriente com símbolo sem referência de massa atômica
- **WHEN** o usuário tenta cadastrar nutriente com símbolo que não existe na tabela de referência interna
- **THEN** o sistema recusa o cadastro
- **AND** não persiste massa atômica arbitrária

### Requirement: Imutabilidade da massa atômica após persistência
Depois que um nutriente é persistido, `atomicMass` MUST NOT ser atualizada automaticamente quando a tabela de referência interna do domínio for alterada. A massa atômica gravada na criação do registro permanece até alteração explícita suportada pelo produto em change futuro. Alterações de `name`, `category` ou `description` MUST NOT recalcular `atomicMass` a partir do símbolo.

#### Scenario: Atualização da referência não altera massa atômica persistida
- **GIVEN** que o nutriente fósforo (símbolo P) foi persistido com `atomicMass` igual ao valor M definido na referência na época da criação
- **AND** que a tabela de referência interna passa a definir valor M2 diferente de M para P
- **WHEN** o sistema carrega o registro persistido de fósforo sem operação explícita de revisão de massa atômica
- **THEN** o registro mantém `atomicMass` M
- **AND** o domínio não substitui M por M2 automaticamente

#### Scenario: Novo nutriente usa referência vigente na criação
- **GIVEN** que a tabela de referência interna define valor R para o símbolo Se no momento do cadastro
- **WHEN** o usuário cadastra nutriente com símbolo Se ausente da biblioteca
- **THEN** o sistema persiste `atomicMass` R conforme a referência vigente na criação

### Requirement: Unicidade de símbolo e nome de nutriente
O símbolo químico MUST ser único entre nutrientes, com comparação case-insensitive. O nome MUST ser único após normalização de espaços consecutivos e comparação case-insensitive.

#### Scenario: Recusar símbolo duplicado
- **GIVEN** que já existe nutriente com símbolo Fe
- **WHEN** o usuário tenta cadastrar outro nutriente com símbolo `fe`
- **THEN** o sistema recusa o cadastro

#### Scenario: Recusar nome duplicado após normalização
- **GIVEN** que já existe nutriente com nome "Fósforo"
- **WHEN** o usuário tenta cadastrar nutriente com nome "  fósforo  "
- **THEN** o sistema recusa o cadastro

### Requirement: Identidade e imutabilidade do nutriente
O identificador `id` MUST ser gerado pela aplicação e MUST NOT ser alterado após a criação. O símbolo químico MUST NOT ser alterado após a criação do nutriente. `createdAt` MUST ser definido na criação. `updatedAt` MUST refletir alterações efetivas no registro (por exemplo `name`, `category`, `description` ou `isArchived`).

#### Scenario: Identificador imutável
- **GIVEN** um nutriente persistido com identificador UUID conhecido
- **WHEN** o usuário edita o nome do nutriente
- **THEN** o identificador permanece inalterado

#### Scenario: Recusar alteração de símbolo
- **GIVEN** um nutriente persistido com símbolo P
- **WHEN** o usuário tenta alterar o símbolo para K
- **THEN** o sistema recusa a operação

#### Scenario: Atualizar data de modificação em alteração efetiva
- **GIVEN** um nutriente com `updatedAt` anterior a T0
- **WHEN** o usuário altera a categoria do nutriente em T1
- **THEN** `updatedAt` passa a refletir T1 (ou instante da persistência em T1)
- **AND** `createdAt` permanece inalterado

### Requirement: Alterações em nutriente não alteram snapshots históricos
Alterações no cadastro de um nutriente (por exemplo nome, categoria ou descrição) MUST NOT modificar snapshots de fertilizantes ou composições normalizadas já gravados em dosagens anteriores.

#### Scenario: Renomear nutriente preserva snapshot
- **GIVEN** que um programa nutricional possui dosagem com snapshot de composição que referencia o nutriente potássio
- **WHEN** o usuário altera o nome exibido do nutriente potássio
- **THEN** o snapshot da dosagem existente permanece com os dados capturados no momento da inclusão
- **AND** novas dosagens em outros programas usam o cadastro atualizado onde aplicável fora do snapshot

### Requirement: Modelo de dados da entidade Fertilizante
Cada fertilizante persistido MUST possuir os campos: `id` (UUID v4, gerado pela aplicação, imutável), `name` (texto obrigatório não vazio), `description` (texto opcional), `densityValue` e `densityUnit` (opcionais e coerentes entre si; `densityUnit` somente `KG_PER_L` ou `G_PER_ML`), `isArchived` (boolean), `createdAt` e `updatedAt` (data/hora gerenciadas pela aplicação). O modelo MUST NOT incluir marca, fornecedor nem SKU nesta versão.

#### Scenario: Persistir fertilizante com campos obrigatórios
- **WHEN** o sistema persiste um fertilizante válido
- **THEN** o registro contém `id`, `name`, `isArchived`, `createdAt` e `updatedAt`
- **AND** `description`, `densityValue` e `densityUnit` podem estar ausentes em conjunto

#### Scenario: Cadastro válido de fertilizante
- **WHEN** o usuário cadastra fertilizante com nome "MAP" e descrição opcional, sem densidade e sem declarações de composição
- **THEN** o sistema persiste o fertilizante
- **AND** `densityValue` e `densityUnit` permanecem ausentes explicitamente

### Requirement: Unicidade e validação de nome de fertilizante
O nome do fertilizante MUST ser obrigatório e MUST NOT ser aceito quando composto apenas por espaços em branco. O nome MUST ser único no banco local após remoção de espaços no início e no fim e comparação case-insensitive. O sistema MUST permitir renomear fertilizantes existentes respeitando unicidade.

#### Scenario: Recusar nome vazio de fertilizante
- **WHEN** o usuário tenta salvar um fertilizante com nome ausente ou apenas espaços em branco
- **THEN** o sistema recusa a operação

#### Scenario: Recusar nome duplicado após normalização
- **GIVEN** que já existe fertilizante com nome "Sulfato de magnésio"
- **WHEN** o usuário tenta cadastrar outro fertilizante com nome "  SULFATO DE MAGNÉSIO  "
- **THEN** o sistema recusa o cadastro

#### Scenario: Renomear fertilizante respeitando unicidade
- **GIVEN** que existem fertilizantes "Produto A" e "Produto B"
- **WHEN** o usuário renomeia "Produto A" para "Produto A Refinado" e esse nome não conflita com outro registro após normalização
- **THEN** o sistema persiste o novo nome
- **AND** o identificador do fertilizante permanece inalterado

### Requirement: Densidade opcional e coerente do fertilizante
Ausência de densidade MUST ser representada pela ausência conjunta de `densityValue` e `densityUnit`, sem presumir densidade. Quando informados, `densityValue` e `densityUnit` MUST ser persistidos em conjunto; o sistema MUST NOT aceitar valor sem unidade nem unidade sem valor. `densityValue` MUST ser finita e estritamente positiva.

#### Scenario: Recusar densidade zero ou negativa
- **WHEN** o usuário tenta salvar fertilizante com `densityValue` zero, negativa ou não finita
- **THEN** o sistema recusa a operação

#### Scenario: Recusar densidade incompleta com valor sem unidade
- **WHEN** o usuário tenta salvar fertilizante com `densityValue` informado e `densityUnit` ausente
- **THEN** o sistema recusa a operação

#### Scenario: Recusar densidade incompleta com unidade sem valor
- **WHEN** o usuário tenta salvar fertilizante com `densityUnit` informada e `densityValue` ausente
- **THEN** o sistema recusa a operação

#### Scenario: Densidade ausente não presume valor em conversão
- **GIVEN** fertilizante sem `densityValue` nem `densityUnit`
- **WHEN** uma operação requer densidade para conversão dimensional
- **THEN** o resultado é indisponível
- **AND** o domínio não atribui densidade implícita ao fertilizante

### Requirement: Unidades de densidade do fertilizante
O campo `densityUnit` MUST aceitar somente `KG_PER_L` ou `G_PER_ML`. As unidades são numericamente equivalentes (1 kg/L = 1 g/mL). Cadastro e importação MUST recusar `densityUnit` desconhecida. A implementação MAY usar representação canônica interna sem alterar `densityValue` e `densityUnit` persistidos.

#### Scenario: Persistir densidade em KG_PER_L
- **WHEN** o usuário cadastra fertilizante com `densityValue` 1,12 e `densityUnit` `KG_PER_L`
- **THEN** o sistema persiste ambos os campos no fertilizante

#### Scenario: Recusar unidade de densidade desconhecida no cadastro
- **WHEN** o usuário tenta salvar fertilizante com `densityValue` 1 e `densityUnit` fora de `KG_PER_L` e `G_PER_ML`
- **THEN** o sistema recusa a operação

#### Scenario: Recusar unidade de densidade desconhecida na importação
- **WHEN** o arquivo de backup contém fertilizante com `densityUnit` inválida ou ausente enquanto `densityValue` está presente
- **THEN** o sistema recusa a importação antes de substituir o banco local

### Requirement: Renomeação de fertilizante e snapshots históricos
Alterações ao `name` de um fertilizante MUST NOT modificar o nome gravado em snapshots de dosagens já existentes. O snapshot MUST preservar o nome capturado no momento da inclusão da dosagem.

#### Scenario: Renomear fertilizante preserva nome no snapshot
- **GIVEN** que um programa nutricional possui dosagem com snapshot do Fertilizante A cujo nome capturado é "Solução A"
- **WHEN** o usuário renomeia o Fertilizante A no cadastro para "Solução A Plus"
- **THEN** o snapshot da dosagem existente continua registrando o nome "Solução A"
- **AND** novas dosagens em outras receitas capturam o nome vigente no momento da inclusão

### Requirement: Fertilizante sem composição nutricional
O sistema MUST permitir persistir fertilizante sem nenhuma declaração de composição. Fertilizante sem pelo menos uma declaração de composição válida MUST NOT ser incluído em nova dosagem. Ao recusar inclusão por falta de composição válida, o sistema MUST NOT criar snapshot de dosagem.

#### Scenario: Salvar fertilizante sem composição
- **WHEN** o usuário cadastra fertilizante com nome válido e não adiciona declarações de composição
- **THEN** o sistema persiste o fertilizante

#### Scenario: Recusar nova dosagem sem composição válida
- **GIVEN** que o Fertilizante X não possui nenhuma declaração de composição cadastrada
- **WHEN** o usuário tenta incluir uma dosagem do Fertilizante X em uma receita
- **THEN** o sistema recusa a operação
- **AND** nenhum snapshot de dosagem é criado

#### Scenario: Dosagem permitida com composição válida
- **GIVEN** que o Fertilizante Y possui pelo menos uma declaração de composição válida
- **WHEN** o usuário inclui uma dosagem do Fertilizante Y em uma receita
- **THEN** o sistema permite a operação conforme as regras de snapshot

### Requirement: Identidade e datas do fertilizante
O identificador `id` MUST ser gerado pela aplicação e MUST NOT ser alterado após a criação. `createdAt` MUST ser definido na criação. `updatedAt` MUST refletir alterações efetivas no registro (por exemplo `name`, `description`, densidade ou `isArchived`).

#### Scenario: Identificador imutável do fertilizante
- **GIVEN** um fertilizante persistido com identificador UUID conhecido
- **WHEN** o usuário altera a descrição do fertilizante
- **THEN** o identificador permanece inalterado

### Requirement: Modelo de dados da declaração de composição
Cada declaração de composição persistida MUST possuir: `id` (UUID v4), `fertilizerId` e `nutrientId` (referências obrigatórias), `declaredValue` (número finito ≥ 0), `concentrationBase` (enum fechado), `chemicalForm` (forma química obrigatória), `normalizedValue` e `normalizedBase` (equivalente elementar).

#### Scenario: Persistir declaração com campos obrigatórios
- **WHEN** o sistema persiste uma declaração de composição válida
- **THEN** o registro contém `id`, `fertilizerId`, `nutrientId`, `declaredValue`, `concentrationBase`, `chemicalForm`, `normalizedValue` e `normalizedBase`

#### Scenario: Consultar valor declarado sem reconstruir do normalizado
- **WHEN** o usuário consulta a composição cadastrada de um fertilizante
- **THEN** o sistema apresenta `declaredValue`, `concentrationBase` e `chemicalForm` persistidos
- **AND** não depende apenas de `normalizedValue` para exibir o rótulo original

### Requirement: Validação de declaredValue na composição
`declaredValue` MUST ser finito e maior ou igual a zero. Zero MUST ser permitido. Valores negativos, NaN ou infinitos MUST ser recusados no cadastro e na importação.

#### Scenario: declaredValue zero permitido
- **WHEN** o usuário cadastra declaração com `declaredValue` 0 em base e forma válidas
- **THEN** o sistema persiste a declaração

#### Scenario: declaredValue negativo recusado
- **WHEN** o usuário tenta salvar declaração com `declaredValue` negativo
- **THEN** o sistema recusa a operação

#### Scenario: declaredValue não finito recusado na importação
- **WHEN** o arquivo contém declaração com `declaredValue` NaN ou infinito
- **THEN** o sistema recusa a importação antes de substituir o banco local

### Requirement: Bases de concentração da composição
`concentrationBase` MUST ser uma entre `PERCENT_MASS_MASS`, `PERCENT_MASS_VOLUME`, `G_PER_L` e `MG_PER_L`. Percentuais MUST usar escala 0–100 (10 representa 10 %).

#### Scenario: Percentual em escala 0 a 100
- **WHEN** o usuário cadastra declaração com `concentrationBase` `PERCENT_MASS_MASS` e `declaredValue` 10
- **THEN** o sistema interpreta como 10 % m/m
- **AND** persiste `declaredValue` 10

#### Scenario: concentrationBase inválida recusada
- **WHEN** o usuário tenta salvar declaração com `concentrationBase` fora do conjunto fechado
- **THEN** o sistema recusa a operação

### Requirement: Composição única por nutriente no fertilizante
Um fertilizante MUST NOT possuir mais de uma declaração para o mesmo nutriente. A duplicidade é identificada pelo par `fertilizerId` + `nutrientId`. O sistema MUST NOT somar automaticamente declarações duplicadas.

#### Scenario: Recusar segundo nutriente igual no mesmo fertilizante
- **GIVEN** que o Fertilizante A já possui declaração de fósforo
- **WHEN** o usuário tenta adicionar outra declaração de fósforo ao Fertilizante A
- **THEN** o sistema recusa a inclusão

#### Scenario: Mesmo nutriente em fertilizantes diferentes
- **GIVEN** que o Fertilizante A possui declaração de fósforo
- **WHEN** o usuário cadastra declaração de fósforo no Fertilizante B
- **THEN** o sistema permite o cadastro

### Requirement: Forma química da composição
Cada declaração MUST ter `chemicalForm` explícita e compatível com o nutriente: `N` (nitrogênio); `P` ou `P2O5` (fósforo); `K` ou `K2O` (potássio); `ELEMENTAL` (demais nutrientes). Forma ausente, desconhecida ou incompatível MUST ser recusada no cadastro e na importação, sem inferência silenciosa.

#### Scenario: Fósforo elementar com chemicalForm P
- **WHEN** o usuário cadastra declaração para nutriente P com `chemicalForm` `P`
- **THEN** `normalizedValue` igual a `declaredValue`
- **AND** `normalizedBase` igual a `concentrationBase`

#### Scenario: Fósforo como P2O5 com normalização estequiométrica
- **WHEN** o usuário cadastra declaração para nutriente P com `chemicalForm` `P2O5`, `declaredValue` 10 e `concentrationBase` `PERCENT_MASS_MASS`
- **THEN** o sistema persiste `declaredValue` 10 e `chemicalForm` `P2O5`
- **AND** `normalizedValue` é 10 × (2 × 30,974 / 141,945) com `normalizedBase` `PERCENT_MASS_MASS`

#### Scenario: Potássio como K2O preserva base na normalização
- **WHEN** o usuário cadastra declaração para nutriente K com `chemicalForm` `K2O` e `concentrationBase` `G_PER_L`
- **THEN** `normalizedBase` é `G_PER_L`
- **AND** `normalizedValue` reflete o equivalente elementar em K na mesma base dimensional

#### Scenario: Cálcio exige ELEMENTAL
- **WHEN** o usuário cadastra declaração para nutriente Ca com `chemicalForm` `ELEMENTAL`
- **THEN** o sistema persiste a declaração com forma elementar

#### Scenario: Forma química incompatível recusada
- **WHEN** o usuário tenta cadastrar declaração de potássio com `chemicalForm` `P2O5`
- **THEN** o sistema recusa o cadastro

#### Scenario: Forma CaO não suportada
- **WHEN** o usuário tenta cadastrar declaração de cálcio com forma de óxido não permitida
- **THEN** o sistema recusa o cadastro
- **AND** não infere `ELEMENTAL` silenciosamente

#### Scenario: Forma química ausente recusada
- **WHEN** o usuário tenta salvar declaração sem `chemicalForm` identificada
- **THEN** o sistema recusa o cadastro

#### Scenario: Forma química inválida na importação
- **WHEN** o arquivo contém declaração com `chemicalForm` ausente, desconhecida ou incompatível com `nutrientId`
- **THEN** o sistema recusa a importação antes de substituir o banco local

### Requirement: Declaração de composição válida
Uma declaração MUST ser considerada válida somente quando todos os campos obrigatórios estão presentes, referências existem, enums são aceitos, `declaredValue` é finito ≥ 0 e a normalização estequiométrica exigida é possível, com `normalizedValue` e `normalizedBase` gravados.

#### Scenario: Recusar declaração sem campos de normalização
- **WHEN** o usuário tenta persistir declaração sem `normalizedValue` ou sem `normalizedBase`
- **THEN** o sistema recusa a operação

#### Scenario: Declaração válida habilita dosagem
- **GIVEN** que o Fertilizante Z possui ao menos uma declaração válida completa
- **WHEN** o usuário inclui dosagem do Fertilizante Z em receita
- **THEN** o sistema permite a operação conforme regras de snapshot

### Requirement: Conversão entre bases de concentração
Conversão entre `G_PER_L` e `MG_PER_L` MUST ser obrigatória com fator 1.000 e MUST NOT depender de densidade. Conversões entre bases massa/massa e massa/volume MUST exigir densidade válida do fertilizante e MUST NOT presumir densidade.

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
- **WHEN** uma declaração em `PERCENT_MASS_MASS` precisa ser convertida para concentração por volume e o fertilizante possui densidade válida
- **THEN** o sistema pode calcular usando essa densidade

#### Scenario: Conversão PERCENT_MASS_MASS sem densidade
- **WHEN** uma declaração em `PERCENT_MASS_MASS` precisa ser convertida para concentração por volume e o fertilizante não possui densidade
- **THEN** o resultado da conversão é indisponível
- **AND** nenhuma concentração por volume substituta é inventada

#### Scenario: Bases diferentes sem conversão válida
- **WHEN** duas declarações usam `concentrationBase` distintas sem conversão dimensional possível
- **THEN** o sistema não as trata como equivalentes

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

### Requirement: Modelo de dados da semana
Cada semana persistida MUST possuir `id` (UUID v4), `programId` (referência obrigatória), `sortOrder` (inteiro único dentro do programa) e `label` (texto obrigatório não vazio). Lacunas em `sortOrder` MUST ser permitidas.

#### Scenario: sortOrder único por programa
- **GIVEN** que o Programa P já possui semana com `sortOrder` 10
- **WHEN** o usuário tenta adicionar outra semana ao Programa P com `sortOrder` 10
- **THEN** o sistema recusa a operação

#### Scenario: Lacunas em sortOrder permitidas
- **GIVEN** semanas do Programa P com `sortOrder` 1 e 10
- **WHEN** o usuário adiciona semana com `sortOrder` 5
- **THEN** o sistema persiste a nova semana

#### Scenario: Semana com receita única
- **WHEN** o usuário cria uma semana no programa
- **THEN** existe exatamente uma receita vinculada a essa semana

#### Scenario: Segunda receita na mesma semana recusada
- **WHEN** o usuário tenta criar uma segunda receita para a mesma semana
- **THEN** o sistema recusa a operação

#### Scenario: Recusar semana com label vazio
- **WHEN** o usuário tenta salvar semana com `label` ausente ou apenas espaços em branco
- **THEN** o sistema recusa a operação

### Requirement: Modelo de dados da receita
Cada receita persistida MUST possuir `id` (UUID v4) e `weekId` (referência obrigatória, no máximo uma receita por semana).

#### Scenario: Receita sem dosagens
- **WHEN** uma semana possui receita recém-criada sem dosagens
- **THEN** o sistema persiste a receita vazia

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

### Requirement: Ordenação de dosagens na receita
Dosagens de uma receita MUST ser ordenadas por `sortOrder` ascendente para exibição. Lacunas em `sortOrder` MUST ser permitidas.

#### Scenario: Listar dosagens por sortOrder
- **GIVEN** receita com dosagens de `sortOrder` 1 e 10
- **WHEN** o usuário consulta a receita
- **THEN** as dosagens aparecem na ordem 1, 10

### Requirement: Ordenação de semanas no programa
Semanas de um programa MUST ser ordenadas por `sortOrder` ascendente. Múltiplas semanas MUST ser recuperáveis na sequência definida por `sortOrder`.

#### Scenario: Programa com múltiplas semanas ordenadas
- **WHEN** o usuário cria programa com semanas de `sortOrder` 2, 10 e 20
- **THEN** a listagem do programa recupera as semanas na ordem 2, 10, 20

### Requirement: Modelo de preço de fertilizante
O preço de um fertilizante MUST ser modelado como registro independente associado ao fertilizante. Cada registro de preço MUST conter identificador único, `monetaryAmount`, `currencyCode`, `packageContent`, `packageContentUnit` e `effectiveDate`. O preço MUST representar o valor pago pela embalagem com o conteúdo informado.

#### Scenario: Cadastro de preço por embalagem
- **WHEN** o usuário cadastra um preço de R$ 50,00 em BRL para embalagem de 1 L com vigência em 07/12/2026
- **THEN** o sistema persiste um registro de preço com `monetaryAmount`, `currencyCode` `BRL`, `packageContent` 1, `packageContentUnit` `L` e `effectiveDate` `2026-12-07`
- **AND** interpreta o valor como o preço da embalagem completa, não por unidade de volume ou massa isolada

#### Scenario: Valor monetário de preço zero recusado
- **WHEN** o usuário tenta cadastrar um registro de preço com valor monetário zero
- **THEN** o sistema recusa o registro
- **AND** isso não é usado para representar ausência de preço do fertilizante

#### Scenario: Valor monetário de preço negativo recusado
- **WHEN** o usuário tenta cadastrar um registro de preço com valor monetário negativo
- **THEN** o sistema recusa o registro

#### Scenario: Conteúdo da embalagem inválido recusado
- **WHEN** o usuário tenta cadastrar um registro de preço com conteúdo da embalagem zero, negativo ou não finito
- **THEN** o sistema recusa o registro

### Requirement: currencyCode ISO 4217 em registro de preço
O campo `currencyCode` MUST ser obrigatório, MUST consistir em exatamente três letras maiúsculas (`A`–`Z`) e MUST corresponder a um código existente na lista ISO 4217. Códigos inexistentes, em minúsculas, com comprimento diferente de três ou fora do padrão MUST ser recusados no cadastro e na importação.

#### Scenario: Aceitar currencyCode ISO 4217 válido
- **WHEN** o usuário cadastra preço com `currencyCode` `EUR`
- **THEN** o sistema persiste o código

#### Scenario: Recusar currencyCode em minúsculas
- **WHEN** o usuário tenta cadastrar preço com `currencyCode` `brl`
- **THEN** o sistema recusa o registro

#### Scenario: Recusar currencyCode inexistente na ISO 4217
- **WHEN** o usuário tenta cadastrar preço com `currencyCode` `ZZZ`
- **THEN** o sistema recusa o registro

#### Scenario: Recusar currencyCode com comprimento inválido na importação
- **WHEN** o arquivo contém registro em `fertilizerPrices` com `currencyCode` `BR`
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

### Requirement: effectiveDate civil em registro de preço
O campo `effectiveDate` MUST representar uma **data civil** de vigência, sem componente de horário. O formato persistido MUST ser `YYYY-MM-DD`. O sistema MUST NOT aceitar timestamp ISO 8601 com hora nem string com separador de tempo (`T`) no cadastro e na importação. `effectiveDate` MUST NOT ser confundido com `createdAt` de dosagem ou snapshot (instantes com horário).

#### Scenario: Persistir effectiveDate como data civil
- **WHEN** o usuário cadastra preço com vigência em 7 de dezembro de 2026
- **THEN** o sistema persiste `effectiveDate` como `2026-12-07` sem horário

#### Scenario: Recusar effectiveDate com horário no cadastro
- **WHEN** o usuário tenta cadastrar preço com `effectiveDate` `2026-12-07T00:00:00Z`
- **THEN** o sistema recusa o registro

#### Scenario: Recusar effectiveDate com horário na importação
- **WHEN** o arquivo contém `fertilizerPrices` ou `priceCapture` com `status` `PRESENT` e `effectiveDate` contendo componente de hora
- **THEN** o sistema recusa o arquivo antes de substituir o banco local

#### Scenario: priceCapture PRESENT copia effectiveDate civil do preço vigente
- **GIVEN** preço vigente com `effectiveDate` `2026-12-07` no momento da inclusão da dosagem
- **WHEN** o sistema cria snapshot com `priceCapture.status` `PRESENT`
- **THEN** o snapshot grava `effectiveDate` `2026-12-07` em `priceCapture`
- **AND** `dosageSnapshots.createdAt` registra o instante da captura com horário

### Requirement: Histórico de preços
O sistema MUST preservar o histórico de preços de cada fertilizante. Ao alterar o preço, o sistema MUST criar um novo registro sem modificar ou excluir registros anteriores. Cada registro MUST possuir data de vigência, e o sistema MUST permitir identificar qual preço estava vigente em determinada data.

#### Scenario: Preservar preço histórico após atualização
- **GIVEN** que o Fertilizante A possui preço de R$ 50,00 por embalagem de 1 litro com vigência em 07/12/2026
- **AND** que o usuário criou um programa nutricional utilizando esse fertilizante
- **AND** que o snapshot da dosagem registra o preço de R$ 50,00
- **WHEN** o usuário atualiza o preço do Fertilizante A para R$ 60,00, criando um novo registro de preço
- **THEN** o registro anterior de R$ 50,00 permanece preservado
- **AND** o snapshot do programa existente continua registrando R$ 50,00
- **AND** um novo programa criado após a vigência do novo preço registra R$ 60,00
- **AND** alteração material de dosagem existente gera novo snapshot com preço vigente na data da revisão, sem reescrever snapshots anteriores

#### Scenario: Consultar preço vigente em data passada
- **WHEN** o usuário consulta qual preço do Fertilizante A estava vigente em uma data anterior a um novo registro de preço
- **THEN** o sistema retorna o registro de preço cuja data de vigência é a mais recente não posterior à data consultada

### Requirement: Ausência de preço
Se um fertilizante não possuir nenhum registro de preço cadastrado, seu preço MUST ser considerado ausente, nunca zero. A ausência de preço MUST NOT impedir o cadastro ou a utilização do fertilizante. Cálculos de custo que dependam desse preço MUST ser identificados como indisponíveis.

#### Scenario: Fertilizante sem preço cadastrado
- **GIVEN** que o Fertilizante A possui pelo menos uma declaração de composição válida
- **AND** que o Fertilizante A não possui nenhum registro de preço
- **WHEN** o usuário inclui uma dosagem desse fertilizante em uma receita
- **THEN** o snapshot registra que o preço está ausente
- **AND** o sistema não atribui valor zero ao preço
- **AND** os cálculos de custo que dependam desse preço são identificados como indisponíveis

### Requirement: Modelo de dados do snapshot de dosagem
Cada registro em `dosageSnapshots` MUST ser entidade independente com `id` (UUID v4), `fertilizerId`, `fertilizerName`, `compositionEntries` (lista das declarações válidas capturadas com campos declarados e normalizados), densidade quando informada no fertilizante na captura, `priceCapture` (preço vigente capturado ou ausência explícita), `snapshotOrigin`, `applicationCapture` (quantidade, unidades, volume de referência, preço unitário e moeda quando aplicável, e data civil de captura conforme `design.md` §2.1), e `createdAt`.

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

#### Scenario: Renomear fertilizante não altera fertilizerName no snapshot
- **GIVEN** dosagem com snapshot cuja `fertilizerName` capturada é "Solução A"
- **WHEN** o usuário renomeia o fertilizante no cadastro para "Solução A Plus"
- **THEN** o snapshot mantém `fertilizerName` "Solução A"

#### Scenario: Snapshot na criação usa origem USER_CREATION
- **WHEN** o usuário cria uma dosagem válida
- **THEN** o snapshot persistido possui `snapshotOrigin` `USER_CREATION`
- **AND** possui `applicationCapture` com os quatro campos de aplicação informados

### Requirement: Proveniência do snapshot de dosagem
Cada snapshot MUST persistir `snapshotOrigin` com exatamente um dos valores: `USER_CREATION`, `USER_REVISION`, `FERTILIZER_REPLACEMENT`, `PROGRAM_DUPLICATION`, `SCHEMA_MIGRATION`, `BACKUP_IMPORT`. Snapshots com `SCHEMA_MIGRATION` MUST NOT ser apresentados na interface como se representassem a inclusão original pelo usuário.

#### Scenario: Revisão material registra USER_REVISION
- **GIVEN** dosagem com `activeSnapshotId` S1 de origem `USER_CREATION`
- **WHEN** o usuário altera materialmente `quantity` da dosagem
- **THEN** existe novo snapshot S2 com `snapshotOrigin` `USER_REVISION`
- **AND** `activeSnapshotId` passa a ser S2
- **AND** S1 permanece em `dosageSnapshots`

#### Scenario: Substituição de fertilizante registra FERTILIZER_REPLACEMENT
- **WHEN** o usuário substitui o fertilizante de uma dosagem conforme as regras de substituição
- **THEN** o novo snapshot possui `snapshotOrigin` `FERTILIZER_REPLACEMENT`

#### Scenario: Duplicação de programa registra PROGRAM_DUPLICATION nos clones
- **WHEN** o usuário duplica um programa e o sistema clona snapshots ativos
- **THEN** cada snapshot clonado na cópia possui `snapshotOrigin` `PROGRAM_DUPLICATION`

### Requirement: applicationCapture para custo histórico
Cada snapshot MUST incluir `applicationCapture` com `quantity`, `quantityUnit`, `referenceVolume`, `referenceVolumeUnit`, `captureDate` civil (`YYYY-MM-DD`), e quando `priceCapture.status` é `PRESENT`, `unitPriceAmount` finito estritamente positivo e `unitPriceCurrencyCode` ISO 4217. Quando `priceCapture.status` é `ABSENT`, `unitPriceAmount` e `unitPriceCurrencyCode` MUST estar ausentes. O cálculo nutricional histórico MUST usar `compositionEntries` normalizados do snapshot; o custo histórico MUST ser reconstruível a partir de `applicationCapture` e MUST NOT ser alterado retroativamente por novos registros em `fertilizerPrices`.

#### Scenario: applicationCapture espelha aplicação na captura
- **WHEN** o sistema cria snapshot com `quantity` 10, `quantityUnit` `G`, `referenceVolume` 100 e `referenceVolumeUnit` `L`
- **THEN** `applicationCapture` registra esses quatro campos
- **AND** `compositionEntries` contém valores normalizados vigentes na captura

#### Scenario: Preço ausente não inventa unitPrice
- **GIVEN** fertilizante sem preço vigente na data da captura
- **WHEN** o sistema cria snapshot da dosagem
- **THEN** `priceCapture.status` é `ABSENT`
- **AND** `applicationCapture` não contém `unitPriceAmount` nem `unitPriceCurrencyCode`

### Requirement: Apresentação de custo e preço na dosagem
A camada de apresentação MUST, ao exibir custo derivado do snapshot ativo, mostrar a data civil do preço utilizada (`applicationCapture.captureDate` e, quando `priceCapture.status` é `PRESENT`, coerência com `priceCapture.effectiveDate`). Quando o custo for indisponível, MUST informar explicitamente. Quando `snapshotOrigin` é `SCHEMA_MIGRATION`, MUST indicar que os dados de custo/composição foram capturados na migração, não na inclusão original.

#### Scenario: Exibir data do preço quando presente
- **GIVEN** dosagem com snapshot ativo cujo `priceCapture.status` é `PRESENT` e `effectiveDate` `2026-12-07`
- **WHEN** o usuário consulta custo da dosagem na interface
- **THEN** a interface informa a data civil do preço utilizado
- **AND** não atribui custo zero quando o preço estava ausente no snapshot

### Requirement: Imutabilidade de snapshots gravados
Alterações posteriores no cadastro do fertilizante, na composição ou no preço MUST NOT modificar registros já persistidos em `dosageSnapshots`.

#### Scenario: Atualizar composição não altera snapshot existente
- **GIVEN** dosagem com `activeSnapshotId` apontando para snapshot S capturado antes da alteração de composição
- **WHEN** o usuário altera a composição do fertilizante no cadastro
- **THEN** o conteúdo do snapshot S permanece inalterado

### Requirement: Alteração material de dosagem gera novo snapshot
Qualquer alteração efetiva em `quantity`, `quantityUnit`, `referenceVolume` ou `referenceVolumeUnit` MUST atualizar a dosagem, MUST criar novo registro em `dosageSnapshots` com `snapshotOrigin` `USER_REVISION`, MUST capturar composição normalizada, `priceCapture` vigente na data civil da alteração (ou ausência) e `applicationCapture`, e MUST atualizar `activeSnapshotId` para o novo snapshot, preservando snapshots anteriores. Operações sem mudança efetiva MUST NOT criar snapshot.

#### Scenario: Alterar quantidade gera novo snapshot
- **GIVEN** dosagem com `activeSnapshotId` S1
- **WHEN** o usuário altera `quantity` para um valor diferente e válido
- **THEN** `activeSnapshotId` passa a ser S2 diferente de S1
- **AND** S2 possui `snapshotOrigin` `USER_REVISION`
- **AND** S1 permanece inalterado em `dosageSnapshots`

#### Scenario: Alterar volume de referência gera novo snapshot
- **GIVEN** dosagem com `activeSnapshotId` S1
- **WHEN** o usuário altera `referenceVolume` ou `referenceVolumeUnit` com efeito efetivo
- **THEN** existe novo snapshot com `snapshotOrigin` `USER_REVISION`
- **AND** `activeSnapshotId` aponta para o novo snapshot

#### Scenario: Alterar quantityUnit gera novo snapshot
- **GIVEN** dosagem com `activeSnapshotId` S1 e `quantityUnit` `G`
- **WHEN** o usuário altera `quantityUnit` para `ML` com demais campos válidos
- **THEN** existe novo snapshot com `snapshotOrigin` `USER_REVISION`

#### Scenario: Salvar dosagem sem mudança efetiva não cria snapshot
- **GIVEN** dosagem com `activeSnapshotId` S1
- **WHEN** o usuário salva a dosagem sem alterar os quatro campos de aplicação
- **THEN** `activeSnapshotId` permanece S1
- **AND** nenhum novo registro é criado em `dosageSnapshots`

### Requirement: Substituição de fertilizante na dosagem
Substituir `fertilizerId` de uma dosagem MUST criar novo snapshot com `snapshotOrigin` `FERTILIZER_REPLACEMENT`, MUST atualizar `activeSnapshotId` para o novo snapshot e MUST preservar o snapshot anterior em `dosageSnapshots`.

#### Scenario: Substituir fertilizante gera novo snapshot
- **GIVEN** dosagem com fertilizante A e `activeSnapshotId` S antigo
- **AND** fertilizante B não arquivado com composição válida
- **WHEN** o usuário substitui o fertilizante A pelo B na dosagem
- **THEN** existe novo snapshot S2 em `dosageSnapshots` com dados do B
- **AND** `activeSnapshotId` passa a ser S2
- **AND** o snapshot S antigo permanece armazenado

#### Scenario: Recusar substituição por fertilizante arquivado
- **GIVEN** dosagem com fertilizante A
- **AND** fertilizante B arquivado com composição válida
- **WHEN** o usuário tenta substituir A por B
- **THEN** o sistema recusa a operação
- **AND** `activeSnapshotId` permanece inalterado

### Requirement: Histórico de snapshots sem vínculo na dosagem
Snapshots substituídos ou órfãos MUST permanecer somente na coleção `dosageSnapshots`. O registro da dosagem MUST referenciar apenas `activeSnapshotId` e MUST NOT armazenar lista ou histórico de snapshots anteriores.

#### Scenario: Dosagem não lista snapshots substituídos
- **GIVEN** dosagem que passou por substituição de fertilizante com snapshot anterior S0 e ativo S1
- **WHEN** o sistema carrega o registro da dosagem
- **THEN** o registro expõe `activeSnapshotId` S1
- **AND** não contém referência embutida a S0

### Requirement: Exclusão de dosagem e snapshots históricos
Excluir uma dosagem MUST remover o registro da dosagem e MUST NOT excluir registros em `dosageSnapshots` (incluindo o snapshot ativo e snapshots substituídos anteriormente).

#### Scenario: Excluir dosagem preserva snapshots
- **GIVEN** dosagem D com `activeSnapshotId` S ativo e snapshot S0 substituído anteriormente
- **WHEN** o usuário exclui a dosagem D
- **THEN** S e S0 permanecem em `dosageSnapshots`

### Requirement: Legado nutritionTables fora do modelo persistido
O modelo normativo persistido e o contrato JSON de backup MUST NOT incluir `nutritionTables` nem `nutritionTableRows`. Implementações legadas no código existem somente para migração local e sunset (`design.md` §11). Novas funcionalidades MUST NOT depender do modelo flat após a migração P1.

#### Scenario: Backup não expõe nutritionTables
- **WHEN** o usuário exporta backup conforme J1
- **THEN** a raiz JSON contém apenas as nove coleções normativas
- **AND** não contém chaves `nutritionTables` ou `nutritionTableRows`

### Requirement: Migração local nutritionTables para P1
Na migração de schema IndexedDB de `nutritionTables` / `nutritionTableRows` para P1, o sistema MUST mapear cada tabela em um programa com uma semana (`label` `Week 1`) e uma receita, reutilizando `nutritionTable.id` como `nutritionProgram.id` quando for UUID v4 válido, preservando `nutritionTable.name` em `nutritionProgram.name`, convertendo cada linha em dosagem com snapshot `SCHEMA_MIGRATION`, e MUST NOT agrupar automaticamente várias tabelas em um único programa. O sistema MUST validar dados antes da migração, MUST produzir relatório de inconsistências em inglês na interface, MUST NOT descartar dosagens inválidas silenciosamente, MUST tratar fertilizante arquivado como migrável com aviso (não impeditivo), e MUST tratar fertilizante inexistente ou composição inválida como erro impeditivo que aborta a migração transacional preservando os stores legados intactos.

#### Scenario: Uma tabela vira um programa com Week 1
- **GIVEN** `nutritionTable` T com nome "Spring lettuce" e três linhas válidas
- **WHEN** a migração local conclui com sucesso
- **THEN** existe `nutritionProgram` com `id` de T, `name` "Spring lettuce", uma semana com `label` `Week 1`, uma receita e três dosagens
- **AND** cada dosagem referencia snapshot com `snapshotOrigin` `SCHEMA_MIGRATION`

#### Scenario: Fertilizante arquivado gera aviso e migra
- **GIVEN** linha legada referenciando fertilizante arquivado com composição válida
- **WHEN** a migração é executada
- **THEN** a dosagem é migrada com snapshot sintético
- **AND** o relatório inclui aviso de fertilizante arquivado
- **AND** a migração não é bloqueada apenas por arquivamento

#### Scenario: Referência quebrada impede migração
- **GIVEN** linha legada com `fertilizerId` inexistente
- **WHEN** a migração é validada
- **THEN** o relatório lista o erro impeditivo
- **AND** a transação de migração não substitui dados legados por dados P1 parciais

### Requirement: Duplicação de programa nutricional
Duplicar um programa MUST copiar programa, semanas, receitas e dosagens e MUST clonar cada snapshot referenciado por `activeSnapshotId` com **novos** UUIDs e `snapshotOrigin` `PROGRAM_DUPLICATION` no clone, atualizando `activeSnapshotId` nas dosagens da cópia.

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

### Requirement: Exclusão definitiva com integridade referencial
O sistema MUST impedir a exclusão definitiva de nutrientes referenciados por composições ou snapshots. O sistema MUST impedir a exclusão definitiva de fertilizantes referenciados por declarações de composição, registros de preço, dosagens ou snapshots. O sistema MUST permitir exclusão definitiva apenas quando não existirem referências ao registro no modelo persistido.

#### Scenario: Impedir exclusão definitiva de nutriente referenciado
- **WHEN** o usuário tenta excluir definitivamente um nutriente referenciado por composição ou snapshot
- **THEN** o sistema impede a exclusão e informa que o nutriente está em uso

#### Scenario: Impedir exclusão definitiva de fertilizante referenciado por dosagem ou snapshot
- **WHEN** o usuário tenta excluir definitivamente um fertilizante referenciado por dosagem ou snapshot
- **THEN** o sistema impede a exclusão e informa que o fertilizante está em uso

#### Scenario: Impedir exclusão por snapshot órfão em dosageSnapshots
- **GIVEN** registro em `dosageSnapshots` que referencia o Fertilizante F (inclusive snapshot órfão após exclusão de dosagem)
- **WHEN** o usuário tenta excluir definitivamente o Fertilizante F
- **THEN** o sistema impede a exclusão e informa que o fertilizante está em uso

#### Scenario: Impedir exclusão definitiva de fertilizante com composição cadastrada
- **GIVEN** que o Fertilizante D possui ao menos uma declaração de composição
- **WHEN** o usuário tenta excluir definitivamente o Fertilizante D
- **THEN** o sistema impede a exclusão e informa que o fertilizante está em uso

#### Scenario: Impedir exclusão definitiva de fertilizante com registro de preço
- **GIVEN** que o Fertilizante E possui ao menos um registro de preço associado
- **WHEN** o usuário tenta excluir definitivamente o Fertilizante E
- **THEN** o sistema impede a exclusão e informa que o fertilizante está em uso

#### Scenario: Permitir exclusão definitiva de fertilizante sem referências
- **GIVEN** que o Fertilizante C não é referenciado por declaração de composição, registro de preço, dosagem nem snapshot
- **WHEN** o usuário solicita exclusão definitiva do Fertilizante C
- **THEN** o sistema remove o registro

### Requirement: Arquivamento e desarquivamento
Nutrientes e fertilizantes MUST poder ser arquivados e desarquivados. Arquivar MUST NOT excluir o registro nem alterar histórico ou snapshots existentes. Registros arquivados MUST NOT ser usados em novas composições ou novas dosagens.

#### Scenario: Arquivar fertilizante já utilizado em programa
- **GIVEN** que um programa nutricional possui dosagem do Fertilizante A com snapshot preservado
- **WHEN** o usuário arquiva o Fertilizante A
- **THEN** o programa existente mantém a dosagem e o snapshot inalterados
- **AND** o fertilizante deixa de ser oferecido para novas dosagens

#### Scenario: Preservar histórico do programa após arquivar fertilizante
- **GIVEN** que um programa nutricional possui dosagens com snapshots do Fertilizante A
- **WHEN** o Fertilizante A é arquivado
- **THEN** o usuário ainda consegue consultar as dosagens e snapshots históricos do programa

#### Scenario: Recusar nova dosagem com fertilizante arquivado
- **GIVEN** que o Fertilizante A está arquivado
- **WHEN** o usuário tenta incluir uma dosagem do Fertilizante A em uma receita
- **THEN** o sistema recusa a operação

#### Scenario: Recusar nova composição com nutriente arquivado
- **GIVEN** que o nutriente fósforo está arquivado
- **WHEN** o usuário tenta cadastrar nova declaração de composição referenciando esse nutriente
- **THEN** o sistema recusa a operação

#### Scenario: Desarquivar fertilizante
- **GIVEN** que o Fertilizante A está arquivado
- **WHEN** o usuário desarquiva o Fertilizante A
- **THEN** o fertilizante volta a ficar disponível para novas dosagens

#### Scenario: Utilizar fertilizante após desarquivamento
- **GIVEN** que o Fertilizante A foi desarquivado
- **AND** que o Fertilizante A possui pelo menos uma declaração de composição válida
- **WHEN** o usuário inclui uma dosagem do Fertilizante A em uma receita
- **THEN** o sistema permite a operação e cria snapshot conforme as regras vigentes

#### Scenario: Desarquivar nutriente
- **GIVEN** que o nutriente zinco está arquivado
- **WHEN** o usuário desarquiva o nutriente zinco
- **THEN** o nutriente volta a ficar disponível para novas declarações de composição

#### Scenario: Consultar nutriente arquivado no histórico
- **GIVEN** que o nutriente boro está arquivado e referenciado em composição existente
- **WHEN** o usuário consulta a composição cadastrada
- **THEN** o sistema permite visualizar o nutriente e a declaração histórica

#### Scenario: Arquivar nutriente referenciado em composição existente
- **GIVEN** que o nutriente potássio está referenciado em composição cadastrada
- **WHEN** o usuário arquiva o nutriente potássio
- **THEN** a composição existente permanece consultável
- **AND** o nutriente deixa de ser oferecido para novas declarações de composição

### Requirement: Cálculo fundamental por litro
O domínio MUST definir unidades, fatores de conversão e contratos para normalizar dosagens e concentrações por litro quando os dados necessários estiverem disponíveis. A normalização de dosagens MUST produzir g/L quando a quantidade estiver em gramas e mL/L quando estiver em mililitros, usando o volume de referência em litros informado na dosagem.

#### Scenario: Dosagem em massa por volume de referência
- **WHEN** uma dosagem declara 10 g para 100 L de volume de referência
- **THEN** o domínio representa a quantidade normalizada como 0,1 g/L
- **AND** mantém precisão suficiente nos valores intermediários sem arredondamento prematuro

#### Scenario: Dosagem volumétrica sem densidade
- **WHEN** uma dosagem em mililitros precisa ser convertida em massa e a densidade do produto não está informada
- **THEN** o sistema não inventa uma massa equivalente
- **AND** sinaliza que a conversão depende da densidade

### Requirement: Escopo do motor de cálculo neste change
Este change MUST cobrir normalização em g/L e mL/L, conversão g/L ↔ mg/L, conversões químicas suportadas e conversão m/m para concentração por volume com densidade válida, preservando valores normalizados nos snapshots.

#### Scenario: Valores normalizados preservados no snapshot
- **WHEN** uma dosagem é criada com composição normalizada calculada no momento da inclusão
- **THEN** o snapshot persistido contém a composição normalizada gravada naquele instante

### Requirement: Limites do motor fora deste change
O sistema MUST NOT implementar neste change soma de nutrientes da receita, comparação com metas nutricionais, otimização de formulação, algoritmos de minimização de erro nem recomendações automáticas de formulação.

#### Scenario: Sem soma automática de nutrientes da receita
- **WHEN** o usuário consulta uma receita com várias dosagens na primeira versão coberta por este change
- **THEN** o sistema não apresenta total agregado de nutrientes da receita como funcionalidade deste change

### Requirement: Política de valores numéricos
Na persistência e no cadastro, o sistema MUST aplicar uma política única por tipo de campo. Valores de composição nutricional zero são permitidos; valores negativos MUST ser recusados. Ausência de preço de fertilizante MUST permanecer ausente e MUST NOT ser representada como zero. Durante cálculos, conversões impossíveis ou dados obrigatórios ausentes MUST produzir resultado indisponível explícito, sem substituto numérico.

#### Scenario: Composição nutricional com valor zero permitido
- **WHEN** o usuário cadastra uma declaração de composição com valor numérico zero
- **THEN** o sistema persiste o valor zero
- **AND** o valor permanece disponível para exibição e auditoria

#### Scenario: Composição nutricional negativa recusada
- **WHEN** o usuário tenta cadastrar uma declaração de composição com valor negativo
- **THEN** o sistema recusa o cadastro

#### Scenario: Densidade inválida recusada
- **WHEN** o usuário informa densidade zero, negativa ou não finita para um fertilizante
- **THEN** o sistema recusa o valor

#### Scenario: Conversão com dado obrigatório ausente no cálculo
- **WHEN** uma operação de conversão requer densidade e o fertilizante não possui densidade informada
- **THEN** o resultado da conversão é indisponível
- **AND** nenhum valor numérico substituto é produzido

### Requirement: Precisão numérica
O sistema MUST representar valores numéricos internamente com IEEE-754 de 64 bits (`Number` em JavaScript). O sistema MUST NOT arredondar valores intermediários de cálculo. Arredondamento MUST ocorrer somente na apresentação ao usuário. Testes automatizados MUST comparar resultados numéricos com tolerância definida, não por igualdade textual. O sistema MUST NOT introduzir biblioteca de precisão arbitrária nesta versão sem necessidade demonstrada.

#### Scenario: Preservar precisão em operação intermediária
- **GIVEN** uma dosagem de 10 g para volume de referência de 300 L
- **WHEN** o domínio calcula a normalização por litro como valor intermediário
- **THEN** o valor intermediário equivale a 10/300 g/L (aproximadamente 0,033333… g/L) sem arredondamento forçado antes de etapas subsequentes

#### Scenario: Arredondar somente na apresentação
- **GIVEN** um valor interno de 0,03333333333333333 g/L
- **WHEN** o sistema apresenta o valor ao usuário com duas casas decimais
- **THEN** a apresentação exibe 0,03 g/L (ou formato equivalente)
- **AND** o valor interno usado em cálculos subsequentes permanece com precisão IEEE-754 completa

#### Scenario: Comparar resultado com tolerância numérica
- **GIVEN** tolerância relativa de 1e-9 entre valor esperado e obtido
- **WHEN** um teste automatizado compara o equivalente elementar de 10 % m/m de P₂O₅ com o valor de referência 4,364… % m/m de P
- **THEN** o teste considera sucesso se a diferença estiver dentro da tolerância
- **AND** o teste não compara strings formatadas dos números
