# Design: Fundações do Cultivium

## 1. Arquitetura da aplicação

- Aplicação client-side, estática, construída com React, TypeScript e Vite.
- Publicação inicial no GitHub Pages.
- O domínio não pode depender de React, MUI, IndexedDB, `window`, `document` ou outras APIs do navegador.
- A interface depende dos casos de uso; os casos de uso dependem do domínio.
- Persistência e APIs do navegador são acessadas por adaptadores implementando interfaces definidas pelas camadas internas.
- O caminho-base do GitHub Pages deve ser configurado no build do Vite (`base` apontando para o subcaminho do repositório, por exemplo `/cultivium/`).
- **Roteamento no GitHub Pages (decisão):** roteamento client-side com URLs baseadas em hash (`#/…`), por exemplo via `HashRouter` do React Router ou mecanismo equivalente. Essa é a estratégia mais simples e confiável para hospedagem estática no GitHub Pages: não exige `404.html` duplicado, rewrites nem configuração adicional no servidor; links diretos para rotas internas suportadas e atualização da página (F5) em qualquer rota suportada devem carregar a aplicação sem erro de recurso ou página não encontrada causado pela estratégia de roteamento.
- **Idioma da aplicação (decisão transversal e permanente):** inglês como idioma oficial do produto para interface, rotas, código novo e documentação técnica alterada. Detalhes e limites em **§9**.
### Interface: React e Material UI (decisão)

- **Framework:** React.
- **Linguagem:** TypeScript em toda a aplicação (incluindo a camada de apresentação).
- **Componentes:** Material UI (MUI), utilizando os componentes oficiais do pacote `@mui/material`.
- **Estilização:** mecanismo padrão do MUI (tema, `sx`, `styled` e equivalentes suportados pelo MUI). Não introduzir outra biblioteca de componentes ou de estilização sem necessidade justificada.
- **Tema:** sistema de theming do MUI, com um tema da aplicação centralizando cores, tipografia, espaçamentos, formatos e demais padrões visuais reutilizáveis.
- **Responsividade:** interfaces utilizáveis em desktop e em telas menores, com recursos responsivos do MUI (layout, breakpoints, `Grid`/`Stack` e padrões equivalentes).
- **Acessibilidade:** aproveitar os recursos dos componentes MUI e complementar na apresentação quando necessário.
- **Formulários:** campos, seletores, feedback de validação e mensagens de erro com componentes MUI; validações de domínio permanecem nos casos de uso, não nos componentes.
- **Tabelas e listas:** apresentação e manipulação de dados com componentes do MUI Core (por exemplo `Table`, `List`). **Não** utilizar MUI X Data Grid nem outros componentes comerciais/pagos do ecossistema MUI sem change específico.
- **Ícones:** `@mui/icons-material` quando ícones forem necessários.

**Consequências arquiteturais:** React e MUI restringem-se à camada de apresentação. Entidades, casos de uso, cálculos e validações de domínio não importam nem dependem de MUI. Não implementar regras de negócio dentro de componentes React. Evitar wrappers genéricos desnecessários sobre o MUI; componentes reutilizáveis próprios só quando houver necessidade real do produto.

## 2. Persistência local e backup

- IndexedDB é a persistência primária.
- Os dados pertencem ao navegador, perfil e origem em que foram criados. Não há sincronização remota.
- Backup e restauração usam um único arquivo JSON que espelha integralmente o conjunto de dados persistidos pela aplicação.

### Exportação

- O usuário exporta todo o banco local de uma vez. Não há seleção de categorias, coleções ou registros.
- A estrutura do JSON acompanha o modelo persistido (coleções e registros), não um segundo esquema paralelo nem uma lista manual de campos que possa ficar desatualizada.
- Cada registro sai com todos os campos, identificadores e referências exigidos pelo domínio.
- Snapshots de dosagens entram por completo: fertilizante e nome, composição declarada e normalizada, unidades e bases, densidade quando existir, preço vigente capturado ou ausência de preço.
- Snapshots são dados persistidos de histórico. Valores normalizados ou derivados gravados dentro de um snapshot existem para reproduzir cálculos e auditoria no momento da inclusão; eles entram no backup mesmo quando poderiam ser recalculados a partir de outras fontes. A regra de exclusão abaixo aplica-se apenas a caches temporários, índices derivados e resultados intermediários que não são persistidos como parte do modelo de dados.
- Não entram caches temporários, índices derivados nem resultados intermediários de cálculo que não sejam persistidos.
- Famílias de entidades cobertas pelo domínio deste change — nutrientes; fertilizantes; declarações de composição vinculadas a nutrientes; histórico de preços por fertilizante; programas nutricionais com semanas, receitas e dosagens; snapshots associados às dosagens; e demais atributos persistidos de cada entidade, inclusive arquivamento — fazem parte do backup. O detalhe de campos segue o modelo de persistência, não um inventário duplicado neste documento.
- Se novas entidades ou campos passarem a ser persistidos no futuro, exportação e importação os incluem automaticamente, desde que façam parte do mesmo modelo persistido.

### Importação

- Importação substitui integralmente o banco local. Não há mesclagem.
- O JSON não terá campo de versão de formato nem fluxo de migração automática.
- Antes de substituir, o sistema valida estrutura conforme o modelo persistido esperado pela versão atual, tipos dos campos, unicidade dos identificadores e integridade referencial.
- O arquivo de backup espelha o contrato JSON definido em **§2.1 Contrato JSON do backup** (nove coleções na raiz, sem campo de versão). Snapshots substituídos ou órfãos permanecem em `dosageSnapshots` e entram no backup. A validação de importação ocorre **integralmente antes** de qualquer substituição local e aplica estrutura, tipos, unicidade de `id` e integridade referencial descritas em §2.1 e em `specs/local-data-and-backup/spec.md`.
- Arquivo inválido ou incompatível é recusado com mensagem compreensível **em inglês** na interface (§9). O usuário não escolhe versão nem estratégia de migração.
- Após validação, o sistema apresenta um resumo com contagens de nutrientes, fertilizantes, programas nutricionais, semanas, receitas e dosagens, e informa claramente que os dados locais atuais serão substituídos integralmente. A substituição exige confirmação explícita.
- A restauração deve ser atômica: se qualquer etapa falhar, a base anterior permanece íntegra e utilizável.

### 2.1 Contrato JSON do backup

Decisões do envelope:

- Um único objeto JSON na raiz; **não** há campo `version`, `schemaVersion` nem metadados de migração.
- **Não** há outros campos na raiz além das nove coleções listadas abaixo (chaves estranhas na importação são recusadas).
- Nomes em **camelCase** (coleções e propriedades), alinhados ao modelo persistido do domínio.
- Cada coleção é um **array**; na **exportação**, as nove chaves MUST estar presentes (mesmo vazias).
- Coleção vazia = array `[]` (não `null` e não chave omitida na exportação).
- Na **importação**, as nove chaves MUST estar presentes; cada uma MUST ser array (vazio permitido).
- Identificadores: string UUID versão 4 (RFC 4122). Datas de auditoria (`createdAt`, `updatedAt`, `createdAt` de snapshot): string **ISO 8601** em UTC (formato completo com offset ou `Z`).
- Campos opcionais: podem estar **omitidos** ou ser `null` onde indicado; campos obrigatórios MUST NOT ser `null` nem omitidos.
- Valores numéricos: JSON number finito (IEEE-754); regras de sinal e zero seguem o domínio em `specs/domain-foundations/spec.md`.
- Enums: strings exatamente como listado (case-sensitive).

Estrutura raiz (ordem das chaves irrelevante):

```json
{
  "nutrients": [],
  "fertilizers": [],
  "fertilizerCompositions": [],
  "fertilizerPrices": [],
  "nutritionPrograms": [],
  "weeks": [],
  "recipes": [],
  "dosages": [],
  "dosageSnapshots": []
}
```

#### `nutrients`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `name` | string | sim | não | não vazio | — |
| `symbol` | string | sim | não | não vazio | — |
| `category` | string | sim | não | `macronutriente` \| `micronutriente` \| `benéfico` | — |
| `atomicMass` | number | sim | não | finito, > 0 (g/mol) | — |
| `description` | string | não | sim | — | — |
| `isArchived` | boolean | sim | não | default exportado: `false` em novos registros | — |
| `createdAt` | string | sim | não | ISO 8601 | — |
| `updatedAt` | string | sim | não | ISO 8601 | — |

#### `fertilizers`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `name` | string | sim | não | não vazio; unicidade conforme domínio | — |
| `description` | string | não | sim | — | — |
| `waterSolubilityGramsPerLiterAt20C` | integer | não | sim | ≥ 0; somente `physicalState` `SOLID` | — |
| `aqueousSolutionPhOnePercent` | number | não | sim | finito; 0–14 | — |
| `aqueousSolutionConductivityMicrosiemensPerCm` | integer | não | sim | ≥ 0 (μS/cm, solução 1 g/L ou 1 mL/L) | — |
| `densityValue` | number | condicional | sim | presente iff `densityUnit` presente; finito, > 0 | — |
| `densityUnit` | string | condicional | sim | presente iff `densityValue` presente; `KG_PER_L` \| `G_PER_ML` | — |
| `isArchived` | boolean | sim | não | — | — |
| `createdAt` | string | sim | não | ISO 8601 | — |
| `updatedAt` | string | sim | não | ISO 8601 | — |

#### `fertilizerCompositions`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `fertilizerId` | string (UUID v4) | sim | não | par único com `nutrientId` | `fertilizers.id` |
| `nutrientId` | string (UUID v4) | sim | não | par único com `fertilizerId` | `nutrients.id` |
| `declaredValue` | number | sim | não | finito, ≥ 0 | — |
| `concentrationBase` | string | sim | não | `PERCENT_MASS_MASS` \| `PERCENT_MASS_VOLUME` \| `G_PER_L` \| `MG_PER_L` | — |
| `chemicalForm` | string | sim | não | `N` \| `P` \| `P2O5` \| `K` \| `K2O` \| `ELEMENTAL`; compatível com nutriente | — |
| `normalizedValue` | number | sim | não | finito, ≥ 0 | — |
| `normalizedBase` | string | sim | não | mesmo enum de `concentrationBase` | — |

Regras de validação na importação alinhadas a D1 (normalização coerente, forma química, duplicidade do par fertilizante+nutriente).

#### `fertilizerPrices`

Modelo de preço já aprovado; nomes persistidos abaixo espelham valor monetário, moeda, conteúdo da embalagem e vigência.

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `fertilizerId` | string (UUID v4) | sim | não | — | `fertilizers.id` |
| `monetaryAmount` | number | sim | não | finito, > 0 | — |
| `currencyCode` | string | sim | não | código **ISO 4217** válido: exatamente três letras **maiúsculas** (`A`–`Z`); MUST existir na lista ISO 4217 (ex.: `BRL`, `USD`, `EUR`) | — |
| `packageContent` | number | sim | não | finito, > 0 | — |
| `packageContentUnit` | string | sim | não | `G` \| `KG` \| `ML` \| `L` | — |
| `effectiveDate` | string | sim | não | **data civil** de vigência, **sem horário**; formato obrigatório `YYYY-MM-DD`; MUST NOT aceitar timestamp nem data com componente de hora | — |

`effectiveDate` é a data a partir da qual o preço vale; é distinta de `createdAt`/`updatedAt` (instantes ISO 8601 com horário) e de `dosageSnapshots.createdAt` (instante da captura do snapshot).

#### `nutritionPrograms`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `name` | string | sim | não | não vazio; **sem** regra de unicidade | — |
| `description` | string | não | sim | — | — |
| `createdAt` | string | sim | não | ISO 8601 | — |
| `updatedAt` | string | sim | não | ISO 8601 | — |

#### `weeks`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `nutritionProgramId` | string (UUID v4) | sim | não | `sortOrder` único por programa | `nutritionPrograms.id` |
| `sortOrder` | integer | sim | não | número inteiro; lacunas permitidas | — |
| `label` | string | sim | não | não vazio | — |

Nota: no domínio interno o campo pode ser documentado como `programId`; no **JSON de backup** o nome persistido é `nutritionProgramId`, coerente com a coleção `nutritionPrograms`.

#### `recipes`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção; no máximo um por `weekId` | — |
| `weekId` | string (UUID v4) | sim | não | único na coleção `recipes` | `weeks.id` |

#### `dosages`

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `recipeId` | string (UUID v4) | sim | não | — | `recipes.id` |
| `fertilizerId` | string (UUID v4) | sim | não | — | `fertilizers.id` |
| `activeSnapshotId` | string (UUID v4) | sim | não | — | `dosageSnapshots.id` |
| `quantity` | number | sim | não | finito, > 0 | — |
| `quantityUnit` | string | sim | não | `G` \| `ML` | — |
| `referenceVolume` | number | sim | não | finito, > 0 | — |
| `referenceVolumeUnit` | string | sim | não | `L` | — |
| `sortOrder` | integer | sim | não | inteiro; lacunas permitidas | — |

A dosagem MUST NOT incluir lista de snapshots históricos; somente `activeSnapshotId`.

#### `dosageSnapshots`

Snapshots são histórico persistido (não cache). Devem ser exportados integralmente, inclusive substituídos ou órfãos.

| Campo | Tipo | Obrigatório | Null | Restrições | Referência |
|---|---|---:|---|---|---|
| `id` | string (UUID v4) | sim | não | único na coleção | — |
| `fertilizerId` | string (UUID v4) | sim | não | identidade capturada | `fertilizers.id` (validação de existência opcional para órfãos históricos — ver pendência) |
| `fertilizerName` | string | sim | não | nome no instante da captura | — |
| `compositionEntries` | array | sim | não | pode ser `[]` se fertilizante sem composição no instante (caso limite); em uso normal contém itens abaixo | — |
| `densityValue` | number | condicional | sim | par com `densityUnit`; finito, > 0 | — |
| `densityUnit` | string | condicional | sim | `KG_PER_L` \| `G_PER_ML` | — |
| `priceCapture` | object | sim | não | discriminação ausência vs cópia (abaixo) | — |
| `snapshotOrigin` | string | sim | não | enum §2.1.1 | — |
| `applicationCapture` | object | sim | não | captura de aplicação e base de custo (abaixo) | — |
| `createdAt` | string | sim | não | ISO 8601 | — |

#### §2.1.1 `snapshotOrigin`

Valores permitidos:

| Valor | Significado |
|---|---|
| `USER_CREATION` | Snapshot criado na primeira inclusão da dosagem pelo usuário |
| `USER_REVISION` | Snapshot criado por alteração material dos campos de aplicação da dosagem |
| `FERTILIZER_REPLACEMENT` | Snapshot criado ao substituir o fertilizante da dosagem |
| `PROGRAM_DUPLICATION` | Snapshot clonado ao duplicar um programa nutricional |
| `SCHEMA_MIGRATION` | Snapshot sintético gerado na migração local `nutritionTables` → P1 |
| `BACKUP_IMPORT` | Snapshot restaurado de arquivo JSON de backup |

Objeto **`compositionEntries[]`** (campos por item):

| Campo | Tipo | Obrigatório | Null | Restrições |
|---|---|---:|---|---|
| `nutrientId` | string (UUID v4) | sim | não | referência `nutrients.id` |
| `declaredValue` | number | sim | não | finito, ≥ 0 |
| `concentrationBase` | string | sim | não | enum D1 |
| `chemicalForm` | string | sim | não | enum D1 |
| `normalizedValue` | number | sim | não | finito, ≥ 0 |
| `normalizedBase` | string | sim | não | enum D1 |

Objeto **`priceCapture`** (exatamente uma forma):

- Ausência explícita: `{ "status": "ABSENT" }`
- Preço copiado: `{ "status": "PRESENT", "monetaryAmount": number, "currencyCode": string, "packageContent": number, "packageContentUnit": "G"|"KG"|"ML"|"L", "effectiveDate": string }` — `currencyCode` e `effectiveDate` seguem as mesmas regras de `fertilizerPrices`; `effectiveDate` no snapshot é a data de vigência **copiada** do preço vigente na captura, não o instante `createdAt` da dosagem.

Objeto **`applicationCapture`** (campos obrigatórios no snapshot):

| Campo | Tipo | Obrigatório | Null | Restrições |
|---|---|---:|---|---|
| `quantity` | number | sim | não | finito, > 0 |
| `quantityUnit` | string | sim | não | `G` \| `ML` |
| `referenceVolume` | number | sim | não | finito, > 0 |
| `referenceVolumeUnit` | string | sim | não | `L` |
| `unitPriceAmount` | number | condicional | sim | finito, > 0; obrigatório quando `priceCapture.status` é `PRESENT` |
| `unitPriceCurrencyCode` | string | condicional | sim | ISO 4217; obrigatório quando `unitPriceAmount` presente |
| `captureDate` | string | sim | não | data civil `YYYY-MM-DD` da captura de custo; quando `priceCapture` é `PRESENT`, MUST coincidir com `priceCapture.effectiveDate` |

O domínio MUST derivar `unitPriceAmount` a partir do preço da embalagem capturado em `priceCapture` e do conteúdo da embalagem, expressando o custo unitário aplicável à quantidade informada (`quantity` + `quantityUnit`) no contexto do fertilizante capturado. Quando `priceCapture.status` é `ABSENT`, `unitPriceAmount` e `unitPriceCurrencyCode` MUST estar ausentes (null). A reconstrução de custo histórico MUST usar `applicationCapture` do snapshot referenciado e `compositionEntries` (valores normalizados) para cálculo nutricional naquele instante.

Na importação, `dosageSnapshots.fertilizerId` MUST existir em `fertilizers` (mesmo para snapshots órfãos ou substituídos).

#### Propriedades desconhecidas

Na importação, registro com propriedade além do inventário da sua coleção MUST ser recusado (contrato fechado para esta versão).

Os cenários verificáveis de exportação, resumo, substituição e validação estão em `specs/local-data-and-backup/spec.md`.

## 3. Modelo de domínio

### Nutrientes

#### Conceito

- Nutriente representa um **elemento químico** utilizado na nutrição vegetal, identificado pelo símbolo químico do elemento (por exemplo P, K, Fe).
- Nutriente **não** representa um composto químico nem uma forma de declaração de fertilizante. Exemplos: fósforo (P) é nutriente; P₂O₅ é forma de declaração na composição de um fertilizante, não outro nutriente. Potássio (K) é nutriente; K₂O é forma de declaração, não nutriente.
- Essa distinção é obrigatória para conversões estequiométricas e cálculos nutricionais consistentes em changes futuros.
- A biblioteca de nutrientes é independente da biblioteca de fertilizantes.
- Um nutriente pode estar associado à composição de vários fertilizantes; um fertilizante pode declarar vários nutrientes (cada um com no máximo uma declaração por nutriente).

#### Campos da entidade

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação, imutável |
| `name` | Texto | Obrigatório, não vazio (nome do elemento, por exemplo “Fósforo”) |
| `symbol` | Texto | Obrigatório, não vazio; símbolo químico do elemento (por exemplo `P`, `K`, `Fe`) |
| `category` | Classificação | Exatamente uma entre: macronutriente, micronutriente ou benéfico |
| `atomicMass` | Decimal | Massa atômica em g/mol; finita e estritamente positiva; ver § Massa atômica |
| `description` | Texto | Opcional |
| `isArchived` | Boolean | Indica arquivamento; padrão falso para novos registros |
| `createdAt` | Data/hora | Gerada pela aplicação na criação |
| `updatedAt` | Data/hora | Atualizada pela aplicação quando houver alteração efetiva no registro |

Não há campos adicionais neste change. Identificadores de auditoria e referências entre entidades continuam usando `id`.

#### Catálogo inicial e cadastro pelo usuário

- O sistema mantém uma **biblioteca inicial** de nutrientes fornecida pelo domínio (seed na primeira execução ou equivalente na persistência), com as mesmas regras de integridade dos nutrientes criados pelo usuário.
- O usuário **pode cadastrar novos nutrientes** quando necessário; o sistema **não** se limita à lista inicial.
- O seed MUST provisionar **exatamente quinze** nutrientes, com símbolo químico e `category` conforme a classificação normativa abaixo. Não é recomendação: é requisito do domínio para o catálogo inicial.

| Categoria | Símbolo | Nome (referência) |
|---|---|---|
| macronutriente | N | Nitrogênio |
| macronutriente | P | Fósforo |
| macronutriente | K | Potássio |
| macronutriente | Ca | Cálcio |
| macronutriente | Mg | Magnésio |
| macronutriente | S | Enxofre |
| micronutriente | Fe | Ferro |
| micronutriente | Mn | Manganês |
| micronutriente | Zn | Zinco |
| micronutriente | B | Boro |
| micronutriente | Cu | Cobre |
| micronutriente | Mo | Molibdênio |
| micronutriente | Cl | Cloro |
| benéfico | Si | Silício |
| benéfico | Na | Sódio |

- **Nitrogênio:** um único nutriente com símbolo **N**. Não cadastrar nitrogênio nítrico e amoniacal como nutrientes distintos; frações de declaração em fertilizantes (quando existirem em changes futuros) permanecem na composição, não na biblioteca de nutrientes.
- **Formas de declaração:** não criar nutrientes para P₂O₅, K₂O nem outras formas químicas de rótulo de fertilizante; preservar a distinção entre elemento químico (nutriente) e forma de declaração (composição do fertilizante).
- Nutrientes do seed e nutrientes criados pelo usuário compartilham o mesmo modelo, validações e ciclo de vida.

#### Massa atômica

- A massa atômica é propriedade científica do elemento; no Cultivium é **dado controlado pelo domínio**, não campo de edição livre na interface.
- **Nutrientes da biblioteca inicial:** `atomicMass` é definida pelo domínio a partir de uma tabela de referência interna (constante de domínio), alinhada a valores padrão aceitos para os símbolos do seed. O usuário não altera esse valor no cadastro ou na edição do nutriente.
- **Nutrientes cadastrados pelo usuário:** ao informar `name`, `symbol` e `category`, o sistema **resolve** `atomicMass` consultando a mesma tabela de referência pelo símbolo (comparação case-insensitive, após normalização de espaços). Se o símbolo existir na referência, a massa atômica é atribuída automaticamente e persiste com o registro. Se o símbolo **não** existir na referência, o cadastro é **recusado** com mensagem que orienta usar um símbolo químico válido de elemento — não é permitido informar massa atômica arbitrária.
- Valores na persistência e no backup incluem `atomicMass` como qualquer outro campo obrigatório do nutriente.
- Alterações posteriores de `name`, `category` ou `description` não recalculam `atomicMass` a partir do símbolo; o símbolo, uma vez persistido, é tratado como imutável (ver integridade). Assim, snapshots e cálculos que dependem da massa gravada permanecem estáveis.

**Política de imutabilidade da massa atômica (decisão aprovada):** quando a tabela de referência interna do domínio for atualizada com novos valores científicos, registros de nutriente **já persistidos** MUST NOT ter `atomicMass` alterada automaticamente. O valor gravado na criação do registro permanece até uma alteração explícita suportada pelo produto (fora do escopo deste change). Novos cadastros pelo usuário (símbolo ainda não presente na biblioteca) continuam resolvendo `atomicMass` pela referência **vigente no momento da criação**. Revisão em massa de nutrientes existentes, se necessária, exige change futuro com fluxo explícito de migração ou edição controlada.

#### Classificação (`category`)

- Decisão aprovada: cada nutriente possui **exatamente uma** categoria entre macronutriente, micronutriente e benéfico.
- O campo `category` é enum mutuamente exclusivo: sem múltiplas categorias, sem tags secundárias e sem classificação “primária/secundária” neste change.
- A biblioteca inicial classifica os quinze nutrientes normativos conforme a tabela em § Catálogo inicial (macronutrientes N, P, K, Ca, Mg, S; micronutrientes Fe, Mn, Zn, B, Cu, Mo, Cl; benéficos Si, Na). Etiquetas múltiplas na literatura agronômica não alteram esse modelo — o produto registra uma única categoria por elemento; mudança para tags ou classificação secundária demanda change futuro.

#### Integridade e validação (nutriente)

- `symbol` único na biblioteca (comparação case-insensitive).
- `name` único após normalização de espaços consecutivos e comparação case-insensitive.
- `name` e `symbol` obrigatórios e não vazios.
- `atomicMass` numérica, finita e maior que zero.
- `id` gerado pela aplicação e imutável; `symbol` imutável após criação (editar símbolo equivale a outro elemento — não suportado; usar novo cadastro).
- `createdAt` na criação; `updatedAt` reflete alterações efetivas (por exemplo nome, categoria, descrição, arquivamento).
- Nutriente arquivado permanece consultável no histórico; não disponível para **novas** declarações de composição; desarquivamento restaura disponibilidade.
- Alterações no cadastro de nutriente **não** modificam snapshots de fertilizantes já gravados (composição e normalização no snapshot são do momento da dosagem).
- Exclusão definitiva somente sem referências (composições, snapshots ou outras referências do modelo persistido).

Os cenários verificáveis correspondentes estão em `specs/domain-foundations/spec.md`.

### Fertilizantes

#### Conceito

- Fertilizante representa um produto comercial cadastrado pelo usuário.
- Composição nutricional é modelada separadamente do cadastro geral do fertilizante, como declarações persistidas vinculadas a nutrientes (ver § Declaração de composição).
- Nesta versão **não** há campos de marca, fornecedor nem SKU no cadastro do fertilizante.

#### Campos da entidade

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação, imutável |
| `name` | Texto | Obrigatório, não vazio; único no banco local após `trim` e comparação case-insensitive |
| `description` | Texto | Opcional |
| `densityValue` | Decimal | Opcional; quando informado, finito e estritamente positivo; MUST ser persistido junto com `densityUnit` |
| `densityUnit` | Enum | Opcional; MUST ser informada junto com `densityValue`; valores aceitos: `KG_PER_L` ou `G_PER_ML` (numericamente equivalentes: 1 kg/L = 1 g/mL) |
| `isArchived` | Boolean | Indica arquivamento; padrão falso para novos registros |
| `createdAt` | Data/hora | Gerada pela aplicação na criação |
| `updatedAt` | Data/hora | Atualizada pela aplicação quando houver alteração efetiva no registro |

Ausência de densidade MUST ser representada explicitamente (`densityValue` e `densityUnit` ambos ausentes), nunca por valor zero, unidade vazia ou densidade presumida.

#### Integridade e validação (fertilizante)

- `name` obrigatório: recusar nome ausente ou composto apenas por espaços em branco.
- Unicidade de `name` após remover espaços no início e no fim e comparar sem distinção entre maiúsculas e minúsculas.
- O sistema MUST permitir **renomear** fertilizantes existentes respeitando unicidade. Snapshots de dosagens já gravados MUST preservar o **nome capturado no momento da inclusão**, independentemente de renomeações posteriores no cadastro.
- Densidade informada: `densityValue` finito e estritamente maior que zero; `densityUnit` obrigatória (`KG_PER_L` ou `G_PER_ML`). Recusar valor sem unidade, unidade sem valor, unidade desconhecida, zero, negativo ou não finito no cadastro e na importação.
- A implementação MAY converter internamente para representação canônica sem alterar `densityValue` e `densityUnit` persistidos no fertilizante.
- Densidade ausente: não utilizar valor padrão em conversões ou cálculos que dependam de densidade (alinhado a §5 e requisitos de composição).
- `id` gerado pela aplicação e imutável; `createdAt` na criação; `updatedAt` reflete alterações efetivas (por exemplo `name`, `description`, densidade, `isArchived`).
- Alterações no cadastro do fertilizante (nome, descrição, densidade) **não** modificam snapshots de dosagens já gravados, exceto quando a operação de domínio substituir o fertilizante da dosagem (novo snapshot).

#### Composição vazia e uso em dosagens

- O usuário MUST poder **salvar** um fertilizante **sem** nenhuma declaração de composição nutricional.
- Fertilizante sem pelo menos uma declaração de composição **válida** (regras em § Declaração de composição) MUST NOT ser incluído em uma **nova** dosagem; a operação é recusada e **nenhum** snapshot de dosagem é criado para inclusão recusada.
- Ausência de preço não impede cadastro do fertilizante nem, quando houver composição válida, inclusão em receita (preço capturado ou ausente no snapshot conforme regras de preço).

#### Arquivamento e exclusão (fertilizante)

- Fertilizante arquivado permanece consultável no histórico e em snapshots; não é oferecido para **novas** dosagens; desarquivamento restaura disponibilidade. Cenários gerais em §6.
- Exclusão definitiva somente sem referências: declarações de composição, registros de preço, dosagens ou snapshots que referenciem o fertilizante. Com referências, recusar exclusão.

Os cenários verificáveis correspondentes estão em `specs/domain-foundations/spec.md`.

### Declaração de composição

#### Conceito

- Cada declaração de composição é uma entidade persistida, separada do cadastro geral do fertilizante, referenciando fertilizante e nutriente.
- Um fertilizante não pode possuir mais de uma declaração para o mesmo nutriente (unicidade pelo par `fertilizanteId` + `nutrientId`). Dois fertilizantes distintos podem declarar o mesmo nutriente. Duplicidade é recusada; não há soma automática de declarações.
- O fertilizante pode existir sem declarações; para **nova** dosagem é exigida ao menos uma declaração **válida** (campos obrigatórios presentes e normalização estequiométrica exigida possível).

#### Campos da entidade

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação |
| `fertilizerId` | UUID v4 | Referência obrigatória ao fertilizante |
| `nutrientId` | UUID v4 | Referência obrigatória ao nutriente |
| `declaredValue` | Decimal | Finito, maior ou igual a zero; zero permitido; negativo, NaN ou infinito recusado |
| `concentrationBase` | Enum | Uma entre: `PERCENT_MASS_MASS`, `PERCENT_MASS_VOLUME`, `G_PER_L`, `MG_PER_L` |
| `chemicalForm` | Enum | Forma química obrigatória; compatível com o nutriente (ver abaixo) |
| `normalizedValue` | Decimal | Valor normalizado para a forma elementar do nutriente |
| `normalizedBase` | Enum | Mesma dimensão que `concentrationBase`; coincide com `concentrationBase` após normalização estequiométrica |

#### Bases de concentração (`concentrationBase`)

| Valor persistido | Significado |
|---|---|
| `PERCENT_MASS_MASS` | Porcentagem massa/massa; escala 0–100 (10 = 10 %) |
| `PERCENT_MASS_VOLUME` | Porcentagem massa/volume; escala 0–100 |
| `G_PER_L` | Gramas do constituinte declarado por litro |
| `MG_PER_L` | Miligramas do constituinte declarado por litro |

#### Formas químicas (`chemicalForm`)

| Nutriente (símbolo) | Valores permitidos de `chemicalForm` |
|---|---|
| N | `N` |
| P | `P` ou `P2O5` |
| K | `K` ou `K2O` |
| Demais | `ELEMENTAL` (forma elementar do nutriente referenciado) |

Forma ausente, desconhecida ou incompatível com o nutriente MUST ser recusada no cadastro e na importação, sem inferência silenciosa.

#### Normalização e validação

- `declaredValue`, `concentrationBase` e `chemicalForm` preservam o rótulo declarado pelo usuário ou fabricante.
- `normalizedValue` e `normalizedBase` gravam o equivalente na forma elementar do nutriente para cálculos; a **normalização estequiométrica MUST preservar** `concentrationBase` em `normalizedBase` (apenas o conteúdo químico é convertido quando `chemicalForm` é `P2O5` ou `K2O`).
- Para `P2O5` e `K2O`, usar massas molares canônicas P = 30,974 u, P2O5 = 141,945 u, K = 39,098 u, K2O = 94,196 u, com fatores 2P/P2O5 e 2K/K2O sobre `declaredValue`, mantendo a base.
- Para `N`, `P`, `K` elementares e `ELEMENTAL`, `normalizedValue` MUST igualar `declaredValue` e `normalizedBase` MUST igualar `concentrationBase` quando a forma já é elementar.
- Uma declaração só é **válida** quando todos os campos obrigatórios estão presentes, referências existem, enums são aceitos, `declaredValue` é finito ≥ 0 e a normalização estequiométrica exigida é calculável.

#### Conversões entre bases

- `G_PER_L` ↔ `MG_PER_L`: obrigatória, fator 1.000, **não** depende de densidade.
- Conversões entre bases massa/massa e massa/volume (incluindo percentuais e g/L ou mg/L): dependem de densidade válida do fertilizante (`KG_PER_L` ou `G_PER_ML`); sem densidade, conversão indisponível — não presumir densidade.
- Bases distintas não são equivalentes sem conversão dimensional válida.

Os cenários verificáveis correspondentes estão em `specs/domain-foundations/spec.md`.

### Preços de fertilizantes

- O preço é um registro independente associado ao fertilizante, não um campo único no cadastro do produto.
- Cada registro contém identificador único, valor monetário, moeda (código ISO 4217, por exemplo BRL), quantidade de conteúdo da embalagem, unidade do conteúdo (g, kg, mL, L) e data de vigência.
- O valor representa o preço pago pela embalagem com o conteúdo informado (por exemplo, R$ 50,00 por embalagem de 1 L).
- Alterar o preço cria um novo registro; registros anteriores permanecem preservados e imutáveis.
- Cada registro de preço exige valor monetário finito e estritamente positivo, `currencyCode` ISO 4217 válido (três letras maiúsculas existentes na lista), conteúdo da embalagem finito e estritamente positivo e `effectiveDate` em `YYYY-MM-DD` (data civil, sem horário). Valores monetários zero, negativos ou não finitos, moeda inválida e data com horário são recusados no cadastro e na importação.
- O preço vigente em uma **data civil** consultada é o registro cuja `effectiveDate` é a mais recente não posterior à data consultada (comparação por data civil, não por instante).
- Fertilizante sem nenhum registro de preço tem preço ausente, nunca zero. Ausência de preço não impede cadastro nem uso, mas cálculos de custo dependentes devem ser marcados como indisponíveis.

### Programas nutricionais, semanas, receitas e dosagens

Terminologia: **programa nutricional** agrupa semanas de planejamento; **semana** é unidade temporal dentro do programa; **receita** é o conjunto de dosagens de uma semana; **dosagem** é uma aplicação de fertilizante à receita com quantidade e volume de referência.

#### Programa (`programs`)

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação, imutável |
| `name` | Texto | Obrigatório, não vazio |
| `description` | Texto | Opcional |
| `createdAt` | Data/hora | Gerada na criação |
| `updatedAt` | Data/hora | Atualizada em alterações efetivas |

- O programa **pode** ser criado e persistido **sem** semanas (planejamento incremental).

#### Semana (`weeks`)

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação |
| `programId` | UUID v4 | Referência obrigatória ao programa |
| `sortOrder` | Inteiro | Obrigatório; **único** dentro do mesmo `programId`; lacunas permitidas |
| `label` | Texto | Rótulo da semana (obrigatório, não vazio) |

- Cada semana possui **exatamente uma** receita (relação 1:1). Não há duas receitas na mesma semana nem variação de receita por dia nesta versão.

#### Receita (`recipes`)

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação |
| `weekId` | UUID v4 | Referência obrigatória à semana; no máximo uma receita por `weekId` |

- A receita **pode** existir **sem** dosagens (receita vazia).

#### Dosagem (`dosages`)

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado pela aplicação |
| `recipeId` | UUID v4 | Referência obrigatória à receita |
| `fertilizerId` | UUID v4 | Referência obrigatória ao fertilizante |
| `activeSnapshotId` | UUID v4 | Referência obrigatória ao snapshot ativo em `dosageSnapshots` |
| `quantity` | Decimal | Finito e estritamente positivo |
| `quantityUnit` | Enum | `G` ou `ML` na primeira versão |
| `referenceVolume` | Decimal | Finito e estritamente positivo |
| `referenceVolumeUnit` | Enum | `L` na primeira versão |
| `sortOrder` | Inteiro | Ordem de exibição dentro da receita; lacunas permitidas |

- A mesma receita **pode** conter **mais de uma** dosagem do **mesmo** fertilizante; cada dosagem é independente (identificador, `sortOrder` e **snapshot próprio** criado na inclusão).
- `sortOrder` na receita ordena dosagens para exibição; lacunas permitidas; não exige unicidade entre dosagens da mesma receita.
- Nova dosagem exige fertilizante **não arquivado** com ao menos uma declaração de composição **válida** (D1). Fertilizante arquivado MUST NOT ser usado em novas dosagens.
- `quantity`, `quantityUnit`, `referenceVolume` e `referenceVolumeUnit` informados pelo usuário são preservados; normalização por litro não apaga esses valores.
- Não há conversão de galões nesta versão.

Os cenários verificáveis correspondentes estão em `specs/domain-foundations/spec.md`.

## 4. Snapshots de dosagem (`dosageSnapshots`) e histórico

- Snapshot é entidade **independente** na coleção `dosageSnapshots`, não embutida na dosagem.
- A dosagem referencia **somente** o snapshot ativo via `activeSnapshotId`. **Não** há lista de snapshots anteriores no registro da dosagem.
- Snapshots substituídos ou deixados órfãos (por exemplo após exclusão da dosagem) **permanecem** persistidos e entram no backup integral.

#### Campos do snapshot

| Campo | Tipo | Regra |
|---|---|---|
| `id` | UUID v4 | Gerado na criação do snapshot |
| `fertilizerId` | UUID v4 | Identidade do fertilizante capturada |
| `fertilizerName` | Texto | Nome do fertilizante no momento da captura |
| `compositionEntries` | Lista | Cópia capturada de **todas** as declarações de composição **válidas** do fertilizante no instante, cada item com campos declarados e normalizados (como D1) |
| Densidade | Opcional | `densityValue` e `densityUnit` quando informadas no fertilizante na captura |
| Preço | Estrutura ou ausência | Registro de preço vigente capturado ou indicação explícita de preço ausente |
| `snapshotOrigin` | Enum | Proveniência da captura (§2.1.1) |
| `applicationCapture` | Objeto | Quantidade, volume de referência, preço unitário, moeda e data civil de captura para custo histórico |
| `createdAt` | Data/hora | Momento da criação do snapshot |

#### Ciclo de vida

- **Criar dosagem:** cria snapshot imutável com `snapshotOrigin` `USER_CREATION`, persiste `applicationCapture`, composição normalizada em `compositionEntries`, `priceCapture` vigente ou ausência, persiste em `dosageSnapshots` e define `activeSnapshotId` na dosagem. Não gera snapshot ao criar programa, semana ou receita vazia.
- **Alteração material** de `quantity`, `quantityUnit`, `referenceVolume` ou `referenceVolumeUnit`: atualiza a dosagem e cria **novo** snapshot com `snapshotOrigin` `USER_REVISION`, capturando composição, preço e `applicationCapture` na data da alteração; atualiza `activeSnapshotId`; o snapshot anterior permanece em `dosageSnapshots`.
- **Substituir fertilizante** da dosagem: exige fertilizante substituto não arquivado com composição válida; cria **novo** snapshot com `snapshotOrigin` `FERTILIZER_REPLACEMENT`, atualiza `fertilizerId` e `activeSnapshotId`; o snapshot anterior permanece em `dosageSnapshots` sem ser referenciado como ativo nem listado na dosagem.
- **Alterações posteriores** no cadastro do fertilizante, composição ou preço **não** modificam snapshots já gravados.
- **Excluir dosagem:** remove o registro da dosagem; **não** exclui snapshots históricos (ativos ou substituídos) de `dosageSnapshots`.
- **Duplicar programa:** cria novo programa com **novos** UUIDs em programa, semanas, receitas e dosagens; **clona** cada snapshot referenciado por `activeSnapshotId` com **novos** UUIDs, `snapshotOrigin` `PROGRAM_DUPLICATION`, e ajusta `activeSnapshotId` nas dosagens da cópia; não reutiliza identificadores do programa origem.
- **Importação de backup:** snapshots restaurados preservam `snapshotOrigin` do arquivo quando presente; importação atribui `BACKUP_IMPORT` apenas se o contrato exigir normalização na restauração.

Novas dosagens em outras receitas ou programas utilizam o cadastro e preço vigentes no momento da inclusão.

## 5. Regras fundamentais de cálculo

Este change define contratos, unidades e conversões necessárias, mas **não** implementa o motor completo de cálculo nutricional.

**Dentro do escopo deste change (fundações):**

- Normalização de dosagens em g/L e mL/L.
- Conversão entre g/L e mg/L (sem densidade).
- Conversões químicas expressamente suportadas (N; P/P₂O₅; K/K₂O; forma elementar nos demais).
- Conversão de concentração m/m para concentração por volume quando houver densidade válida.
- Preservação dos valores normalizados nos snapshots históricos.

**Fora do escopo (changes futuros):**

- Motor completo de cálculo de soluções nutricionais.
- Soma de todos os nutrientes de uma receita.
- Comparação com metas nutricionais.
- Otimização da distribuição de fertilizantes.
- Algoritmos de minimização de erro.
- Recomendações automáticas de formulação.

- Unidades internas devem ser explícitas e consistentes, com concentração normalizada em massa do elemento por litro (mg/L) quando os dados de origem permitirem conversão segura.
- A normalização de dosagens calcula a quantidade de fertilizante por litro de volume de referência, preservando a unidade da quantidade: gramas por litro (g/L) quando a quantidade estiver em gramas; mililitros por litro (mL/L) quando estiver em mililitros. O cálculo usa a quantidade informada dividida pelo volume de referência em litros.
- A densidade, quando informada no fertilizante, é `densityValue` finito e estritamente positivo com `densityUnit` `KG_PER_L` ou `G_PER_ML` (1 kg/L = 1 g/mL).
- Conversões de dosagem em mililitros para massa dependem de densidade válida; quando a densidade não estiver informada, a massa equivalente não deve ser inventada.
- Quando a conversão depender de dado ausente, o resultado deve ser identificado como indisponível, nunca estimado silenciosamente.
- Política de valores numéricos na entrada e no cálculo:
  - Volume de referência da dosagem: obrigatório; deve ser finito e estritamente positivo; zero, negativo, ausente ou não finito é recusado na persistência e na importação.
  - Quantidade da dosagem: obrigatória; deve ser finita e estritamente positiva; zero, negativo, ausente ou não finito é recusado.
  - Valor declarado de composição nutricional: zero é permitido; negativo, ausente ou não finito é recusado.
  - Valor monetário de um registro de preço: obrigatório; finito e estritamente positivo; zero, negativo, ausente ou não finito é recusado. Ausência de preço do fertilizante ocorre apenas quando não há nenhum registro de preço, nunca como zero.
  - Conteúdo da embalagem de um registro de preço: obrigatório; finito e estritamente positivo; zero, negativo, ausente ou não finito é recusado.
  - Densidade do fertilizante, quando informada: finita e estritamente positiva; zero, negativo ou não finito é recusado.
  - Durante cálculos, dado obrigatório ausente ou conversão impossível produz resultado indisponível explícito, sem valor numérico substituto.
- Representação numérica interna na primeira versão: IEEE-754 de 64 bits (`Number` em JavaScript). Não arredondar valores intermediários; manter a precisão disponível em toda a cadeia de cálculos; arredondar somente na apresentação. Testes automatizados devem comparar resultados com tolerância numérica, nunca por igualdade textual de strings. Não introduzir bibliotecas de precisão arbitrária nesta versão sem necessidade demonstrada.
- O motor completo, incluindo cálculo de todas as concentrações e otimização, será especificado em changes próprios.

## 6. Integridade e ciclo de vida

### Identificadores

- Todas as entidades persistidas possuem identificadores gerados pela aplicação no formato **UUID versão 4**.
- Unicidade é exigida **dentro do mesmo tipo de entidade** (coleção); o mesmo valor UUID não pode repetir-se entre registros do mesmo tipo.
- Identificadores permanecem inalterados na exportação e na importação; referências entre entidades usam sempre esses identificadores.
- A validação de importação rejeita identificadores duplicados no mesmo tipo e referências a identificadores inexistentes.

### Exclusão, arquivamento e desarquivamento

- Exclusão definitiva só é permitida quando não existirem referências ao registro.
- Um nutriente referenciado por composições ou snapshots não pode ser excluído definitivamente.
- Um fertilizante referenciado por declarações de composição, registros de preço, dosagens ou snapshots não pode ser excluído definitivamente.
- Nutrientes e fertilizantes podem ser **arquivados**; arquivar não é excluir. Registros arquivados permanecem no histórico e em snapshots; programas existentes mantêm referências e snapshots anteriores inalterados.
- Itens arquivados não podem ser utilizados em **novas** composições (nutrientes) nem em **novas** dosagens (fertilizantes).
- O sistema deve permitir **desarquivar**; após desarquivar, o registro volta a ficar disponível para novas utilizações.
- Arquivar e desarquivar não alteram snapshots nem dados históricos já gravados.

## 7. Cenários e qualidade das especificações

- Cenários devem descrever entradas, ações e resultados observáveis.
- Cenários devem cobrir casos válidos, inválidos e limites relevantes, não apenas repetir o texto do requisito.
- Requisitos devem ser independentes de detalhes de UI, salvo quando a interação for parte essencial da regra, como a confirmação explícita da substituição do banco.

## 8. Diretrizes transversais de UX e usabilidade

Estas diretrizes aplicam-se a **todas** as funcionalidades do Cultivium, incluindo módulos ainda não especificados ou implementados. A qualidade da experiência do usuário faz parte dos critérios de aceite do produto. Elas não prescrevem layout fixo de cada tela; soluções concretas são definidas na especificação de cada funcionalidade. Todo texto visível ao usuário (rótulos, navegação, mensagens, confirmações e estados vazios) MUST estar em **inglês**, conforme **§9**; terminologia de domínio na interface usa inglês mesmo quando valores persistidos ou enums internos usem outra forma canônica documentada no modelo.

### 8.0 Idioma da interface (referência)

Os requisitos normativos de idioma estão consolidados em **§9** e em `specs/application-architecture/spec.md`. Esta seção de UX assume interface em inglês; não há seletor de idioma.

### 8.1 Facilidade de uso

- Interfaces intuitivas e fáceis de compreender.
- Reduzir passos desnecessários para concluir tarefas.
- Priorizar reconhecimento em vez de memorização.
- Terminologia clara e consistente com a nutrição vegetal.
- Organizar informações por importância e contexto.
- Evitar sobrecarga visual e informação irrelevante.

### 8.2 Formulários

- Agrupar campos relacionados logicamente.
- Rótulos claros e persistentes (não apenas placeholder).
- Unidades de medida junto aos campos correspondentes (por exemplo g/mol na exibição da massa atômica quando mostrada ao usuário).
- Valores padrão somente quando seguros e apropriados.
- Validações e mensagens de erro próximas aos campos.
- Preservar dados preenchidos após erro.
- Evitar formulários longos; usar seções e divulgação progressiva quando apropriado.

### 8.3 Feedback e comunicação

- Toda operação deve fornecer feedback adequado (sucesso, falha, andamento).
- Prever estados de carregamento, vazio, erro e sucesso quando aplicável.
- Mensagens claras, orientando como resolver problemas, sem jargão técnico desnecessário para o usuário final.

### 8.4 Prevenção e recuperação de erros

- Priorizar prevenção de erros (restrição de entradas incompatíveis).
- Confirmar ações destrutivas ou de alto impacto.
- Permitir correção sem reiniciar o fluxo.
- Nunca descartar silenciosamente dados preenchidos.

### 8.5 Listas e gerenciamento de dados

- Informação organizada e fácil de consultar.
- Pesquisa, filtros e ordenação quando o volume justificar.
- Diferenciar visualmente ativo e arquivado.
- Ações consistentes: visualizar, criar, editar, arquivar (e desarquivar).
- Evitar sobrecarregar tabelas com colunas secundárias.

### 8.6 Consistência visual

- Material UI (`@mui/material`) como biblioteca de componentes.
- Padrões centralizados no tema (cores, tipografia, espaçamento, ícones, botões, mensagens).
- Reutilizar componentes quando isso traz consistência real; evitar abstrações desnecessárias.

### 8.7 Responsividade

- Uso adequado em vários tamanhos de tela.
- Adaptar formulários, tabelas e navegação ao espaço disponível, não apenas encolher o layout desktop.

### 8.8 Acessibilidade

- Referência: WCAG 2.2 nível AA.
- Navegação por teclado; rótulos acessíveis; contraste adequado.
- Não usar somente cor para estados ou erros; foco visível; ordem lógica de tabulação.

### 8.9 Critérios de qualidade de UX (checklist de aceite)

Antes de considerar uma funcionalidade concluída:

- A tarefa principal é intuitiva?
- Campos e informações estão organizados logicamente?
- O usuário entende o que fazer?
- Erros são prevenidos ou explicados?
- Há feedback nas operações?
- A interface é consistente com o restante do app?
- A experiência funciona em telas menores?
- Os principais critérios de acessibilidade são atendidos?

Quando houver alternativas relevantes de UX, a especificação ou o design da funcionalidade deve analisar o contexto, **recomendar** uma opção fundamentada e registrar decisões — não decidir silenciosamente em implementação.

## 9. English language and product writing (decisão transversal e permanente)

Decisão de produto aplicável a **todos** os changes presentes e futuros do Cultivium, salvo change explícito que revise esta política.

### 9.1 Interface do usuário

- **English is the official language of the application UI.** All user-visible text MUST be in English, including labels, headings, navigation, empty states, tooltips, placeholders (when shown to users) and accessibility names exposed in the presentation layer.
- **User-facing validation messages, errors, confirmations and notifications MUST be in English**, including messages shown after invoking application use cases or infrastructure adapters (for example local storage failures at bootstrap, import refusal, destructive-action confirmations).
- Messages MUST remain understandable without requiring the user to read internal enum codes or stack traces.

### 9.2 Rotas e navegação

- **All application route path segments MUST use English** (for example `/nutrients`, `/nutrients/new`, `/nutrients/:id/edit`). With hash routing on GitHub Pages, paths appear after the hash fragment (for example `#/nutrients`).
- Route segments MUST NOT use Portuguese or mixed-language slugs.

### 9.3 Código-fonte novo

- **New source code identifiers MUST use English:** component names, functions, variables, types, modules and file names introduced or renamed as part of product work.
- Existing Portuguese identifiers in legacy code MAY remain until refactored; refactors solely for translation are not required unless they touch the area being changed.

### 9.4 Documentação técnica

- **Technical documentation MUST be in English when created or modified** as part of Cultivium work (for example README, architecture notes, OpenSpec change artifacts when updated, ADRs, and developer-facing comments that document product behavior).
- Historical OpenSpec prose in Portuguese in approved sections MAY stay until those sections are next edited; new normative requirements that define product behavior SHOULD be written in English when added alongside `application-architecture` language rules.

### 9.5 O que não muda com localização

- **Domain values, persisted data and existing contracts MUST NOT be translated automatically** to satisfy the UI language policy. Examples that remain as defined by the domain and persistence model: enum values such as `macronutriente` / `micronutriente` / `benéfico`; chemical and concentration enums; JSON backup collection names and field names; seed or user-entered `name` strings stored in IndexedDB; snapshot-captured names at point in time.
- The presentation layer MAY map stored values to English **labels** for display without rewriting persistence or altering validation rules.

### 9.6 Multilíngue

- **No multilingual support or language selector is required in this scope.** The product MUST NOT ship an in-app locale switcher or parallel localized resource bundles unless a future change explicitly introduces them.

### 9.7 Relação com o domínio

- Domain rules, entity invariants and approved business logic are unchanged by this decision. Language policy affects presentation, routing, naming conventions for new code, user-visible messaging and technical docs — not the normative meaning of domain requirements in `specs/domain-foundations/spec.md`.

## 10. Implementation reconciliation (planning vs codebase)

**Last reconciled:** 2026-12-07. Authoritative task and requirement status: `implementation-reconciliation.md` in this change folder; checkboxes in `tasks.md` follow the rule that `[x]` means fully **Concluído** only.

This section records **observed code** that is not yet reflected as a formal spec change. Normative requirements in `design.md` §2–4 and in `specs/` remain as written until a dedicated change revises them.

### 10.1 IndexedDB and backup alignment

The **target** persistence and backup model is §2.1 (nine root collections). The **current** application IndexedDB schema (see `src/infrastructure/persistence/indexeddb/db-schema.ts`) uses five object stores: `nutrients`, `fertilizers`, `fertilizerCompositions`, `nutritionTables`, `nutritionTableRows`. There is no export/import implementation yet; the JSON contract in §2.1 is **not** satisfied by the live schema.

### 10.2 Provisional `nutritionTables` / `nutritionTableRows`

The codebase implements a flat “nutrition table + row” model (domain and use cases under `nutrition-tables` / `nutrition-table-rows`). Rows hold fertilizer reference, quantity, volume, and `sortOrder` per table. This is **not** equivalent to `nutritionPrograms` → `weeks` → `recipes` → `dosages` with `activeSnapshotId` and `dosageSnapshots` (§ Programas, P1). Rows do not enforce spec dosagem rules (valid composition, archived fertilizer, snapshot capture).

**Decision status (2026-12-07):** **P1 is the approved definitive model.** The flat model is **legacy only** until IndexedDB migration and sunset (§11). Do not extend `nutritionTables` for new features.

### 10.3 Presentation scope delivered so far

Nutrients: list screen only; create/edit routes are placeholders. Fertilizers: list, create, edit with composition sync, archive/unarchive, delete. No UI for nutrition tables, prices, programs, or backup/export.

## 11. Decisão arquitetural: modelo P1 aprovado (2026-12-07)

**Direção:** o Cultivium MUST implementar o modelo P1 (`nutritionPrograms`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`, `fertilizerPrices`) como arquitetura definitiva. O downscope para `nutritionTables` / `nutritionTableRows` foi **rejeitado**.

**Auditoria:** `openspec/audits/nutrition-model-decision.md` registra a análise; esta seção registra decisões aprovadas de produto/arquitetura.

### 11.1 Snapshots, custo histórico e revisão material

- Todo snapshot MUST incluir `compositionEntries` (normalizados), `priceCapture`, `snapshotOrigin` e `applicationCapture` (§2.1).
- **Alteração material** dos campos de aplicação da dosagem (`quantity`, `quantityUnit`, `referenceVolume`, `referenceVolumeUnit`) MUST gerar novo snapshot (`USER_REVISION`), preservando anteriores.
- A interface MUST exibir a data civil do preço usado (`captureDate` / `priceCapture.effectiveDate` quando `PRESENT`) e indicar quando o custo estiver indisponível (`priceCapture` `ABSENT`).
- Snapshots com `snapshotOrigin` `SCHEMA_MIGRATION` MUST ser identificados na interface como originados de migração e MUST NOT ser apresentados como histórico original de inclusão pelo usuário.

### 11.2 Migração local IndexedDB (`nutritionTables` → P1)

Migração de **schema no navegador** (upgrade de versão IndexedDB) é distinta da **importação JSON** (sem `schemaVersion` no arquivo). Regras:

| Origem | Destino |
|---|---|
| Cada `nutritionTable` | Um `nutritionProgram` com **uma** `week` (`label` fixo `Week 1`) e **uma** `recipe` |
| `nutritionTable.name` | `nutritionProgram.name` |
| `nutritionTable.id` | `nutritionProgram.id` **reutilizado** quando for UUID v4 válido; caso contrário, novo UUID |
| Cada `nutritionTableRow` | Uma `dosage` + snapshot `SCHEMA_MIGRATION` |
| `sortOrder` da linha | `sortOrder` da dosagem (preservado) |
| Quantidade e volume | Campos da dosagem **e** `applicationCapture` do snapshot |

- **Não** agrupar tabelas diferentes em um único programa.
- **Fertilizante arquivado:** migrar dosagem existente; registrar aviso no relatório; não bloquear migração só por arquivamento; novas dosagens com arquivados permanecem bloqueadas após migração.
- **Erros impeditivos:** fertilizante inexistente, composição inválida para dosagem — identificar no relatório; **não** descartar silenciosamente; abortar migração transacional até resolução ou exclusão explícita pelo usuário.
- Snapshot sintético: composição **atual** válida; preço vigente na **data civil da migração** ou `ABSENT`.

### 11.3 Upgrade IndexedDB e sunset

1. **Pré-validação** dos dados legados e **recomendação** de exportação de backup (quando export P1 estiver disponível; até lá, mensagem orientando backup assim que possível).
2. **Migração automática transacional:** em falha, abortar e preservar dados legados intactos.
3. **Manter** object stores `nutritionTables` e `nutritionTableRows` temporariamente após migração bem-sucedida.
4. **Remover** domínio, casos de uso, repositórios e stores legados somente após migração comprovadamente estável e sem dependências no código (versão de schema posterior).
