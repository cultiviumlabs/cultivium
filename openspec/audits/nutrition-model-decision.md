# Auditoria: decisão arquitetural do modelo nutricional

**Data:** 2026-12-07  
**Escopo:** análise arquitetural; decisões aprovadas registradas em specs/`design.md` (2026-12-07). Implementação de código pendente de nova aprovação.  
**Fontes:** `openspec/changes/define-cultivium-foundations` (proposal, design.md, specs, implementation-reconciliation), código em `src/domain/nutrition-tables`, `src/application/nutrition-tables`, `src/application/nutrition-table-rows`, `src/infrastructure/persistence/indexeddb/db-schema.ts`.

---

## Decisão aprovada (2026-12-07)

**Direção:** modelo **P1** definitivo; modelo flat **rejeitado**.

| Tópico | Decisão |
|--------|---------|
| Arquitetura | `nutritionPrograms` → `weeks` → `recipes` → `dosages` + `dosageSnapshots` + `fertilizerPrices` |
| `applicationCapture` | Quantidade, unidades, volume, `unitPriceAmount`, `unitPriceCurrencyCode`, `captureDate`; composição normalizada em `compositionEntries` |
| Revisão material | Novo snapshot (`USER_REVISION`); snapshots anteriores preservados |
| Proveniência | `snapshotOrigin`: criação, revisão, substituição, duplicação, `SCHEMA_MIGRATION`, `BACKUP_IMPORT` |
| Migração | 1 `nutritionTable` → 1 programa + `Week 1` + receita; reuso de `nutritionTable.id` se UUID v4 válido; nome da tabela em `nutritionProgram.name` |
| Arquivados | Migrar com aviso; não bloquear só por arquivamento |
| Impeditivos | Fertilizante ausente, composição inválida — relatório; sem descarte silencioso |
| IndexedDB | Migração transacional; stores legados temporários; remoção após estabilidade |
| Normativa | `design.md` §11; specs atualizadas neste change |

---

## 1. Contexto

### 1.1 Divergência identificada

A reconciliação entre OpenSpec e código (`implementation-reconciliation.md`, `design.md` §10) registra:

| Aspecto | Modelo normativo (P1 / J1) | Modelo no repositório (provisório) |
|--------|----------------------------|-------------------------------------|
| Agregado principal | `nutritionPrograms` | `nutritionTables` |
| Estrutura temporal | `weeks` (`sortOrder` único por programa) | Ausente |
| Receita por semana | `recipes` (1:1 com semana) | Ausente (linhas ligadas direto à “tabela”) |
| Aplicação de fertilizante | `dosages` + `activeSnapshotId` | `nutritionTableRows` |
| Histórico imutável | `dosageSnapshots` | Ausente |
| Preços | `fertilizerPrices` + captura no snapshot | Ausente |
| Contrato JSON de backup | Nove coleções na raiz (`design.md` §2.1, J1) | Cinco object stores IndexedDB; tabelas **fora** do contrato |
| Status de produto | Aprovado no change `define-cultivium-foundations` | **Não** formalmente aprovado como substituto de P1 (`design.md` §10.2) |

O modelo `nutritionTables` / `nutritionTableRows` cobre CRUD de domínio, casos de uso, repositórios em memória e IndexedDB, testes Vitest e composição em `app-services` — porém **não há UI** nem exportação/importação. Mensagens de erro dos casos de uso estão em inglês, alinhado à política de apresentação, mas a entidade em si não aparece nas specs.

### 1.2 Motivação de produto (fundações)

O `proposal.md` explicita que as fundações existem para suportar **programas nutricionais**, evitar **alterações retroativas** em programas já criados e preparar **otimização de formulações** posterior. Snapshots, preços com histórico e backup integral espelhando o modelo persistido são decisões centrais desse change, não detalhes opcionais.

### 1.3 Conceitos de domínio (requisitos existentes)

#### Tabela nutricional (código e linguagem informal)

No código, **tabela de nutrição** (`NutritionTable`) é um contêiner com `name`, `description` opcional e metadados temporais (`createdAt`, `updatedAt`). **Linhas** (`NutritionTableRow`) referenciam `fertilizerId`, `quantity`, `quantityUnit` (`G` | `ML`), `referenceVolume`, `referenceVolumeUnit` (`L`) e `sortOrder`, sempre ligadas a uma `nutritionTableId`.

Nas specs normativas **não existe** entidade homônima “tabela nutricional”. O conceito de produto documentado é **programa nutricional** com hierarquia temporal. A tabela no código é interpretável como:

- um **atalho de implementação** para “lista de dosagens” (aproxima-se de uma **receita** sem semana/programa), ou
- um **programa achatado** (sem semanas), o que conflita com o planejamento por semanas do produto.

Essa ambiguidade não foi resolvida em OpenSpec; é risco de alinhamento com usuários e com o roadmap de otimização.

#### Programa nutricional (P1)

Agrupa semanas de planejamento (`name`, `description`, timestamps). Pode existir **sem semanas** (planejamento incremental). Terminologia unificada: programa → semana → receita → dosagem (`design.md` § Programas).

#### Relação programa ↔ semanas

Cada semana tem `programId`, `sortOrder` **único dentro do programa** (lacunas permitidas) e `label` obrigatório. Semanas ordenadas por `sortOrder` ascendente para navegação e listagem.

#### Relação semana ↔ receitas

**Exatamente uma** receita por semana (1:1). Criar semana implica receita vinculada (possivelmente vazia). Segunda receita na mesma semana é recusada.

#### Composição de uma receita

Conjunto de **dosagens** ordenadas por `sortOrder`. Receita pode estar **sem** dosagens. Não há variação por dia na mesma semana (fora de escopo explícito).

#### Dosagem, fertilizantes e nutrientes

Cada dosagem referencia fertilizante vivo (`fertilizerId`) e snapshot ativo (`activeSnapshotId`). Nutrientes entram via **composição do fertilizante** capturada no snapshot (`compositionEntries` com valores declarados e normalizados). Nova dosagem exige fertilizante **não arquivado** com ao menos uma declaração de composição **válida**. O mesmo fertilizante pode aparecer em **várias** dosagens na mesma receita; cada dosagem tem snapshot **próprio**.

#### Versões históricas

- **Snapshots de dosagem:** imutáveis após gravação; capturam nome, composição completa válida, densidade e preço vigente (ou ausência).
- **Substituição de fertilizante:** novo snapshot; anterior permanece em `dosageSnapshots` (órfão em relação ao `activeSnapshotId`).
- **Alteração de quantidade/unidade/volume:** atualiza só a dosagem; **não** altera snapshot (composição/preço congelados no instante da inclusão ou da última troca de fertilizante).
- **Preços:** histórico append-only em `fertilizerPrices`; snapshot guarda cópia civil (`effectiveDate`) do preço vigente na inclusão.
- **Programa inteiro:** não há versionamento de “programa como estava na data X”; o histórico é **por dosagem/snapshot**, não por snapshot de receita completa.

#### Dosagens, preços e custos

Custo depende de preço capturado (ou indisponível) e de quantidade/volume atuais da dosagem. Ausência de preço é explícita (`ABSENT`), nunca zero. Motor completo de custo/receita está fora do escopo de implementação neste change, mas o **modelo de dados** já fixa onde o custo histórico se ancora (`priceCapture` no snapshot + campos mutáveis da dosagem).

---

## 2. Comparação dos modelos

Legenda: **P1** = hierarquia + snapshots; **ATUAL** = `nutritionTables` / `nutritionTableRows`.

| Critério | P1 (normativo) | ATUAL (provisório) |
|----------|----------------|-------------------|
| **Complexidade do domínio** | Maior: 6 coleções nutricionais + regras de ciclo de vida de snapshot | Menor: 2 entidades planas; sem preço/snapshot |
| **Facilidade de evolução** | Estrutura pronta para semanas, duplicação de programa, backup J1 e motor futuro | Evoluir para semanas/snapshots exige refactor estrutural ou segunda stack paralela |
| **Integridade referencial** | Referências em cadeia programa → semana → receita → dosagem → snapshot; fertilizante/preço/composição validados na inclusão | Tabela → linha → fertilizante; sem validação de composição válida ou arquivamento no `addNutritionTableRow` |
| **Facilidade de edição** | Edições tipadas (programa vs semana vs dosagem); regras claras do que congela histórico | Edição simples de linhas; qualquer mudança no cadastro do fertilizante afeta cálculo “ao vivo” |
| **Reutilização de receitas** | Receitas ligadas a semanas; duplicação de programa clona árvore + snapshots | Não há receita nomeada reutilizável entre programas; só duplicar tabela inteira (sem caso de uso) |
| **Histórico de alterações** | Snapshots + preços append-only; nomes/composição/preço na inclusão | Sem histórico por dosagem; renomear/alterar composição retroage |
| **Cálculo nutricional** | Normalização suportada no change; valores de composição no snapshot estáveis para programa existente | Depende sempre do estado atual de `fertilizerCompositions` |
| **Cálculo de custos** | `priceCapture` no snapshot + quantidade atual; preço histórico preservado no cadastro | Sem `fertilizerPrices` nem captura; custo não modelado |
| **Backup e restauração** | Contrato fechado de 9 coleções; snapshots órfãos incluídos | Tabelas **não** entram no JSON normativo; importação futura rejeitaria dados só no modelo ATUAL |
| **Complexidade IndexedDB** | Mais object stores / índices (`byProgramId`, `byWeekId`, `byRecipeId`, `byFertilizerId` em snapshots, etc.) | Já implementado: 2 stores com índices por tabela e fertilizante (~1,7k linhas de código ligadas a nutrition-table*) |
| **Alinhamento com proposal/README** | Total | Parcial no CRUD de “lista de fertilizantes por contêiner”; contrário em temporalidade e imutabilidade |

---

## 3. Análise dos cenários reais

| # | Cenário | P1 | ATUAL | Observação |
|---|---------|----|-------|------------|
| 1 | Criar programa com **8 semanas** | Criar programa; adicionar 8 semanas com `sortOrder` e `label`; 8 receitas (vazias ou não) | Criar **8 tabelas** ou **1 tabela** sem semântica de semana | ATUAL não modela “semana 4 de 8” nem ordenação temporal no mesmo agregado |
| 2 | Alterar dosagem na **4ª semana** | Localizar semana por `sortOrder`/rótulo → receita → dosagem; alterar `quantity`; snapshot inalterado | Se 8 tabelas: editar linha na tabela 4; se 1 tabela: **não há** 4ª semana | P1 preserva composição/preço da inclusão; ATUAL recalcula com cadastro atual |
| 3 | **Dois ou mais** fertilizantes na mesma receita | Múltiplas dosagens na mesma `recipeId` | Múltiplas linhas na mesma `nutritionTableId` | Equivalente estrutural **se** tabela = receita |
| 4 | **Mesmo fertilizante** em várias dosagens | Suportado; snapshots **distintos** por dosagem | Suportado; **um** registro vivo por linha, sem snapshot | P1 atende requisito explícito de snapshot por inclusão |
| 5 | Alterar **composição** declarada do fertilizante | Programas existentes: snapshots inalterados | Linhas passam a “ver” composição nova — **efeito retroativo** | Contradiz objetivo do proposal contra alterações retroativas |
| 6 | **Arquivar** fertilizante já usado | Dosagens/snapshots preservados; novas dosagens bloqueadas | `addNutritionTableRow` **não** verifica `isArchived` nem composição | Gap de conformidade já listado na reconciliação |
| 7 | **Duplicar** programa nutricional | Requisito formal: novos UUIDs em toda árvore + clone de snapshots | Sem caso de uso; duplicar tabela exigiria copiar linhas manualmente | P1 pronto para funcionalidade de produto |
| 8 | Consultar **receita antiga** e custos históricos | Composição/nome/preço na inclusão via snapshot; quantidade pode ter sido alterada depois (by design). Não há “time travel” da receita inteira | Só estado atual das linhas; sem custo histórico | P1 atende parcialmente **custo/preço/composição na inclusão**; nenhum modelo versiona receita completa automaticamente |

---

## 4. Vantagens e desvantagens

### 4.1 Modelo P1 (`nutritionPrograms` → … → `dosageSnapshots`)

**Vantagens**

- Alinhado a `proposal.md`, `openspec/README.md`, P1, J1 e critérios de aceite BDD em `domain-foundations/spec.md`.
- Suporta planejamento **multi-semana**, duplicação de programa e integridade com arquivamento, composição e preços.
- Backup/restauração e validação de importação já especificados; evita segundo contrato JSON.
- Prepara otimização futura (metas por semana/receita) sem remodelagem profunda.
- Separação clara entre dado **mutável** (quantidade na dosagem) e dado **congelado** (composição/preço no snapshot).

**Desvantagens**

- Maior custo de implementação e de testes (persistência, UI, export/import).
- Curva de aprendizado na UI (programa → semanas → receita).
- Custo “histórico” mistura snapshot (preço/composição) com quantidade editável — exige UX clara (não é bug, é decisão de spec).
- Snapshots órfãos crescem com substituições e exclusões de dosagem (trade-off por auditoria e backup integral).

### 4.2 Modelo ATUAL (`nutritionTables` / `nutritionTableRows`)

**Vantagens**

- Já implementado em domínio, aplicação e IndexedDB; API simples.
- Menos stores e menos joins para listar “fertilizantes e quantidades de um contêiner”.
- Prototipagem rápida de listas de dosagens se o produto fosse apenas “uma tabela por formulação”.

**Desvantagens**

- **Não** documentado em OpenSpec; risco de produto divergente.
- Sem semanas, sem duplicação normativa, sem snapshots, sem preços — gaps em relação ao “por quê” do change.
- Retroage alterações de cadastro; conflita com cenários de aceite de fertilizantes/preços/programas.
- Incompatível com contrato J1; trabalho de backup ficaria morto ou exigiria abandono do change de fundações.
- Validações de dosagem (composição, arquivado) ausentes nos casos de uso atuais.

---

## 5. Impactos técnicos

### 5.1 Se P1 for adotado (recomendação analítica abaixo)

| Área | Impacto |
|------|---------|
| **Domínio / aplicação** | Implementar entidades e casos de uso de programa, semana, receita, dosagem, snapshot, preço; integrar regras D1/J1 na criação/substituição de dosagem |
| **Código provisório** | ~27 arquivos `*nutrition-table*`; decisão sobre deprecar, migrar dados ou manter shim temporário |
| **IndexedDB** | Nova versão de schema (`db-schema.ts` hoje `CULTIVIUM_DB_VERSION = 2`); adicionar stores; política de upgrade sem “migração automática de backup” no escopo — upgrade local precisa de estratégia explícita (ver §6) |
| **Composição / testes** | Expandir `create-app-services`, testes de persistência e mocks de página que hoje expõem `nutritionTables` stubs |
| **Backup** | Implementar export/import conforme J1; modelo ATUAL não serializável no contrato atual |
| **Referências** | `nutritionTableRow` index `byFertilizerId` para exclusão de fertilizante; P1 exigirá checagem em dosagens **e** snapshots |

### 5.2 Se ATUAL for adotado

| Área | Impacto |
|------|---------|
| **OpenSpec** | Revisão major de `design.md` §2.1, §4, § Programas; `domain-foundations/spec.md` (dezenas de requisitos); `local-data-and-backup/spec.md`; `tasks.md` P1/J1; `proposal.md` (objetivos de não-retroatividade) |
| **Backup** | Reduzir ou redefinir coleções; remover `dosageSnapshots` e hierarquia; reescrever cenários de importação |
| **Snapshots / preços** | Remover ou redesenhar radicalmente (perda de requisitos já aprovados no change) |
| **Roadmap** | Otimização por semana e histórico de formulação precisariam de novo change ou de campos ad hoc depois |

---

## 6. Migração e compatibilidade

### 6.1 Caminho se P1 for escolhido

**Mapeamento conceitual (heurística — depende de decisão humana sobre semântica da tabela):**

| Origem | Destino provável | Risco |
|--------|------------------|-------|
| `NutritionTable` | `nutritionProgram` (mesmos metadados de nome/descrição) | Se a tabela representava **uma semana**, o programa migrado fica com **uma** semana artificial — perda da agregação “8 semanas em um programa” |
| `NutritionTableRow` | `dosage` em receita da semana migrada | `sortOrder` preservável |
| Snapshot | **Não existe na origem** | Na migração só é possível **gerar** snapshot na data da migração a partir do cadastro atual — **perde** preço/composição/nome “do dia em que o usuário criou a linha” |
| Preço | Ausente na origem | `priceCapture` = `ABSENT` ou preço vigente **hoje** — ambos distorcem histórico real |

**Perdas de informação prováveis**

- Estrutura temporal real (múltiplas semanas por programa) se não estava modelada.
- Qualquer histórico pontual (snapshots, preços na inclusão, nome na inclusão).
- Timestamp por linha (linhas não têm `createdAt`).

**IndexedDB**

- Bump de versão com `onupgradeneeded`: criar stores P1, migrar registros existentes, **opcionalmente** manter stores antigas somente leitura por uma release para rollback manual.
- Dados em produção: hoje sem UI de tabelas — volume esperado **baixo ou zero** em usuários reais; ainda assim a migração deve ser especificada antes de release.

**Estratégia de compatibilidade e rollback (proposta técnica para aprovação)**

1. **Pré-migração:** export bruto opcional (ferramenta dev) dos stores v2.
2. **Migração one-shot v2 → v3:** tabela → programa + 1 semana padrão (`label` configurável, ex. “Week 1”) + receita + dosagens + snapshots sintéticos.
3. **Rollback:** restaurar backup JSON **após** J1 implementado, ou reinstalar build anterior **se** stores antigos não forem dropados na mesma versão.
4. **Não** fazer dual-write prolongado salvo necessidade de campo — custo alto para código provisório sem usuários.

### 6.2 Caminho se ATUAL for escolhido

Alterações necessárias em P1/J1 (inventário não exaustivo):

- Remover/substituir requisitos: programa, semana, receita, dosagem com `activeSnapshotId`, snapshots, duplicação de programa, cenários de preço ligados a snapshot, exclusão referencial via snapshot.
- Adicionar requisitos: `nutritionTables`, `nutritionTableRows`, regras de exclusão de tabela com linhas, validações equivalentes **se** desejadas (composição, arquivado).
- `design.md` §2.1: trocar quatro coleções hierárquicas + `dosageSnapshots` por duas coleções planas; reavaliar se `fertilizerPrices` permanece sem snapshot.
- Impacto em backup: resumo de importação perde contagem de semanas/receitas/dosagens/snapshots; validação referencial simplificada.
- **Snapshots/preços:** ou eliminados do escopo de fundações, ou reintroduzidos ad hoc nas linhas (duplicaria P1 de forma inferior).

---

## 7. Impactos funcionais

| Capacidade de produto | P1 | ATUAL |
|----------------------|----|-------|
| Planejar cultivo por semanas | Sim | Não (sem modelagem) |
| Garantir que programa antigo não muda quando o rótulo do fertilizante muda | Sim (snapshot) | Não |
| Saber quanto custava uma inclusão no passado | Sim (preço capturado; quantidade editável) | Não |
| Arquivar insumo e impedir uso novo | Sim | Parcial / não implementado |
| Duplicar temporadas ou tratamentos | Sim (spec) | Não |
| Backup confiável entre dispositivos | Sim (quando J1 implementado) | Incompatível hoje |
| Lista simples de fertilizantes em um plano | Sim (receita) | Sim (tabela) |
| Otimização futura por semana | Alinhado | Exigiria remodelagem |

**UX:** P1 implica navegação hierárquica e feedback ao editar dosagem vs cadastro de fertilizante (o que muda histórico vs o que não muda). ATUAL permite UI mais plana, mas mensagens de “dados desatualizados” não teriam fundamento normativo sem snapshots.

---

## 8. Recomendação fundamentada

**Recomendação:** orientar as próximas implementações pelo **modelo P1** (`nutritionPrograms`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`, `fertilizerPrices`), conforme `define-cultivium-foundations`, tratando `nutritionTables` / `nutritionTableRows` como **spike de persistência não aprovado**.

**Fundamentação (evidência, não decisão de produto final):**

1. O change de fundações foi aprovado conceitualmente com programas por semana, snapshots e backup de nove coleções; o README OpenSpec repete essa visão.
2. O problema declarado no proposal inclui **evitar alterações retroativas** — só P1 endereça isso de forma normativa.
3. O modelo ATUAL não cobre preços, custos históricos, duplicação nem arquivamento na inclusão de linha; gaps já documentados na reconciliação.
4. O código provisório não está exposto na UI; o custo de substituir/estender é menor que reescrever P1/J1 e o contrato de backup.
5. Cenários 1, 5, 6, 7 e 8 favorecem P1; cenários 3 e 4 empatam estruturalmente apenas se ATUAL for restrito a “tabela = receita de uma semana”.

**Sobre manter ATUAL:** só se houver decisão explícita de **reduzir escopo de produto** (sem planejamento multi-semana, sem garantias de histórico na dosagem, sem contrato J1 como especificado). Isso equivaleria a reabrir o change de fundações — fora do escopo desta auditoria executar tal mudança.

---

## 9. Decisões que dependem de aprovação humana

As itens abaixo **não** foram decididos neste documento; bloqueiam planejamento de migração e UX.

1. **Semântica de `NutritionTable` na migração:** cada tabela equivale a (a) um **programa inteiro** com uma semana sintética, (b) uma **semana** dentro de um programa ainda não modelado, ou (c) descartar dados provisórios por não haver uso em produção?
2. **Snapshots sintéticos na migração:** aceitar `priceCapture`/`compositionEntries` gerados na data da migração (com aviso ao usuário) ou exigir reconfirmação manual dosagem a dosagem?
3. **Rótulo da semana criada na migração** (`Week 1`, nome da tabela, etc.) e política para usuários que já criaram **múltiplas** tabelas que deveriam ser **um** programa com N semanas.
4. **Exibição de custo** quando `quantity` foi alterada após a inclusão: custo “na inclusão” vs custo “atual” — a spec congela preço/composição, não quantidade; definir o que o usuário deve ver.
5. **Destino do código `nutrition-tables`:** remoção imediata após P1 mínimo, deprecação com adapter tabela→receita, ou manutenção paralela temporária.
6. **Versão IndexedDB e política de upgrade:** bump único com migração automática local vs exigir backup/export antes de atualizar app (alinhado a “sem migração de formato de backup” no proposal).
7. **Se** a equipe considerar seriamente o modelo ATUAL: aprovar **explicitamente** o downscope (sem snapshots, possivelmente sem multi-semana) e autorizar change OpenSpec para revisar P1/J1 — esta auditoria **não** substitui essa aprovação.

---

## Referências rápidas

- Hierarquia e snapshots: `openspec/changes/define-cultivium-foundations/design.md` (§ Programas, §4).
- Requisitos BDD: `openspec/changes/define-cultivium-foundations/specs/domain-foundations/spec.md` (programa → snapshot).
- Backup: `openspec/changes/define-cultivium-foundations/specs/local-data-and-backup/spec.md`.
- Reconciliação: `openspec/changes/define-cultivium-foundations/implementation-reconciliation.md`, `design.md` §10.
- Código provisório: `src/domain/nutrition-tables/`, `src/application/nutrition-tables/`, `src/application/nutrition-table-rows/`, `db-schema.ts`.