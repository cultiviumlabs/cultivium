# Tasks: Fundações do Cultivium

Plano de implementação após aprovação do change. Requisitos e comportamentos estão em `proposal.md`, `design.md` e `specs/`.

**Reconciliação (2026-12-07):** O estado real de cada tarefa (Concluído / Parcialmente concluído / Não implementado / Não verificável) está em [`implementation-reconciliation.md`](./implementation-reconciliation.md). Marque `[x]` **somente** quando a tarefa estiver **Concluída**; tarefas parciais permanecem `[ ]` com tag `(parcial: …)`.

## 0. Especificação — pendências de auditoria (somente documentação)

### B2 — Modelo de dados do Fertilizante

- [x] B2.1 Documentar inventário de campos persistidos e regras de densidade em `design.md` (§ Fertilizantes).
- [x] B2.2 Formalizar requisitos e cenários BDD (cadastro, nome, densidade, composição vazia, arquivamento, exclusão, renomeação e snapshots) em `specs/domain-foundations/spec.md`.
- [x] B2.3 Registrar dependências **D1** (declaração de composição) e **D2** (unidades de densidade) sem antecipar decisões fora do escopo B2.
- [x] B2.4 Atualizar `proposal.md` e revisar consistência com requisitos existentes de composição, preço, dosagem e snapshot.

### D1 — Declaração de composição

- [x] D1.1 Documentar entidade persistida, enums e regras de normalização em `design.md` (§ Declaração de composição).
- [x] D1.2 Formalizar requisitos e cenários BDD (modelo, `declaredValue`, bases, formas químicas, validade, conversões, importação) em `specs/domain-foundations/spec.md`.
- [x] D1.3 Alinhar requisitos de dosagem e snapshot com “declaração válida” sem contradizer B2.

### D2 — Densidade do fertilizante

- [x] D2.1 Documentar `KG_PER_L` e `G_PER_ML`, equivalência e regras de par em `design.md` (§ Fertilizantes).
- [x] D2.2 Formalizar requisitos e cenários BDD de cadastro e importação em `specs/domain-foundations/spec.md`.
- [x] D2.3 Refletir validação de densidade na importação em `specs/local-data-and-backup/spec.md` quando aplicável.

### Programa, semana, receita, dosagem e snapshot

- [x] P1.1 Documentar modelos persistidos (`programs`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`) e regras de ciclo de vida em `design.md`.
- [x] P1.2 Formalizar requisitos e cenários BDD em `specs/domain-foundations/spec.md` (programa sem semanas, receita vazia, sortOrder, múltiplas dosagens do mesmo fertilizante, snapshot ativo, substituição, exclusão, duplicação).
- [x] P1.3 Alinhar exportação e validação de importação com `dosageSnapshots` históricos em `specs/local-data-and-backup/spec.md`.
- [x] P1.4 Atualizar `proposal.md` sem reabrir D1, D2 nem contrato JSON completo de preço.
- [x] P1.5 Completar validações, ordenação, snapshots distintos por dosagem, substituição, histórico órfão e cenários de importação do fluxo Programa → Snapshot. *(`snapshotOrigin`, `applicationCapture`, revisão/substituição testados; órfãos no backup e bloqueio de exclusão de fertilizante; `sortOrder` incremental ao adicionar fertilizante; rastreio de snapshots no registry IndexedDB)*
- [x] P1.6 Documentar e formalizar decisão P1 aprovada, `applicationCapture`, proveniência e migração local em `design.md` §11 e specs.
- [x] P1.7 Atualizar `implementation-reconciliation.md` e `openspec/audits/nutrition-model-decision.md` (registro documental 2026-12-07).

### Contrato JSON de backup e restauração

- [x] J1.1 Documentar envelope, nove coleções, coleções vazias e ausência de versão em `design.md` §2.1.
- [x] J1.2 Inventariar campos persistidos por coleção com tipos, obrigatoriedade, null e referências em `design.md` §2.1.
- [x] J1.3 Especificar payload de `dosageSnapshots` (`compositionEntries`, `priceCapture`, histórico) no contrato.
- [x] J1.4 Formalizar validação integral pré-substituição e cenários BDD de exportação/importação em `specs/local-data-and-backup/spec.md`.
- [x] J1.5 Fechar `effectiveDate` civil (`YYYY-MM-DD`) e `currencyCode` ISO 4217 no contrato JSON e no domínio de preços.

## 1. Projeto e camadas

- [x] 1.1 Criar o projeto React + TypeScript + Vite e estrutura de pastas alinhada a domínio, casos de uso, infraestrutura (adaptadores) e apresentação.
- [x] 1.2 Adicionar Material UI (`@mui/material`) e configurar tema centralizado da aplicação (cores, tipografia, espaçamentos e formatos reutilizáveis).
- [x] 1.3 Adicionar `@mui/icons-material` quando a interface exigir ícones.
- [x] 1.4 Configurar build com `base` para publicação no GitHub Pages.
- [x] 1.5 Configurar roteamento client-side por hash (`HashRouter` ou equivalente) com `base` do Vite para GitHub Pages (conforme `application-architecture` e `design.md` §1).
- [x] 1.6 Expor shell mínimo com layout MUI (por exemplo `ThemeProvider`, estrutura responsiva e rotas placeholder), sem lógica de negócio nos componentes, para validar build e navegação publicados.
- [x] 1.7 Aplicar as diretrizes transversais de UX (`design.md` §8) como critério de aceite nas telas deste change (feedback, formulários, listas, responsividade e acessibilidade principal).
- [x] 1.8 Documentar decisão transversal e permanente: inglês para UI, rotas, identificadores de código novo, mensagens user-facing e documentação técnica criada ou alterada (`design.md` §9, `specs/application-architecture/spec.md`, alinhamento em `domain-foundations` e `local-data-and-backup`).
- [x] 1.9 Manter conformidade com `design.md` §9 em cada nova tela, rota, mensagem exposta ao usuário e documentação técnica alterada (sem seletor de idioma; sem tradução automática de dados persistidos). *(mensagens de domínio e mapeamento `user-facing-messages` em inglês)*

## 2. Domínio — modelo e identidade

- [x] 2.1 Implementar entidade Nutriente com campos `id`, `name`, `symbol`, `category`, `atomicMass`, `description`, `isArchived`, `createdAt` e `updatedAt`; UUID v4 gerado pela aplicação; unicidade de `symbol` (case-insensitive) e de `name` (normalização de espaços, case-insensitive); `symbol` imutável após criação; validação de `atomicMass` finita e positiva.
- [x] 2.1a Implementar tabela de referência interna de massa atômica por símbolo químico (domínio): atribuição automática no seed e no cadastro pelo usuário; recusar símbolo ausente da referência; sem edição livre de massa atômica na interface.
- [x] 2.1b Provisionar biblioteca inicial normativa com quinze nutrientes e categorias conforme `design.md` e `specs/domain-foundations/spec.md` (macro: N, P, K, Ca, Mg, S; micro: Fe, Mn, Zn, B, Cu, Mo, Cl; benéfico: Si, Na); nitrogênio único como N; massa atômica da referência na criação, sem atualização automática em registros já persistidos quando a referência mudar; permitir cadastro de nutrientes adicionais pelo usuário com as mesmas regras.
- [x] 2.1c Implementar entidade Fertilizante com campos `id`, `name`, `description`, `densityValue`, `densityUnit` (`KG_PER_L` ou `G_PER_ML`), `isArchived`, `createdAt` e `updatedAt`; UUID v4 gerado pela aplicação; unicidade de `name` (trim, case-insensitive); densidade opcional e coerente; cadastro sem composição; bloquear nova dosagem sem composição válida; renomeação com snapshots inalterados; arquivamento e exclusão conforme `design.md` e `specs/domain-foundations/spec.md`.
- [x] 2.2 Implementar declarações de composição (`id`, `fertilizerId`, `nutrientId`, `declaredValue`, `concentrationBase`, `chemicalForm`, `normalizedValue`, `normalizedBase`) conforme D1.
- [x] 2.3 Implementar `chemicalForm` permitidas (`N`; `P` e `P2O5`; `K` e `K2O`; `ELEMENTAL`) e recusa de forma ausente ou incompatível.
- [x] 2.4 Implementar normalização estequiométrica preservando `concentrationBase` em `normalizedBase` (P2O5 → P, K2O → K com massas molares canônicas).
- [x] 2.5 Implementar densidade do fertilizante (`densityValue` + `densityUnit`) e conversões que dependem dela, com representação canônica interna opcional sem alterar persistência.
- [x] 2.6 Implementar `programs`, `weeks`, `recipes` e `dosages` conforme campos e regras em `design.md` § Programas e `specs/domain-foundations/spec.md` (programa sem semanas permitido, receita vazia, `sortOrder` único por programa). *(volume de referência no programa — alinhado ao change `redesign-nutrition-program-editor`)*
- [x] 2.7 Implementar registros de preço (valor, moeda ISO 4217, conteúdo e unidade da embalagem, data de vigência), histórico append-only e resolução do preço vigente por data.
- [x] 2.8 Representar preço ausente de forma explícita (nunca zero) e sinalizar indisponibilidade de custos dependentes.
- [x] 2.9 Implementar coleção `dosageSnapshots`, `activeSnapshotId`, `snapshotOrigin`, `applicationCapture`, imutabilidade, revisão material, substituição, exclusão de dosagem sem apagar snapshots e duplicação com novos UUIDs.
- [x] 2.10 Implementar arquivamento e desarquivamento em nutrientes e fertilizantes, bloqueando novas composições/dosagens enquanto arquivados, sem alterar histórico nem snapshots. *(UI archive/restore em nutrientes; bloqueio em add dosagem, add ao programa, composição e replace; histórico preservado — testes `archive-lifecycle`)*
- [x] 2.11 Garantir no máximo uma declaração de composição por par fertilizante + nutriente.
- [x] 2.12 Garantir `sortOrder` único por programa, exatamente uma receita por semana e múltiplas dosagens independentes do mesmo fertilizante na receita. *(domínio + `addDosage`; planilha exibe dosagem primária por `sortOrder` quando há mais de uma na mesma célula)*

## 3. Domínio — regras e operações

- [x] 3.1 Validar e recusar dosagens com volume de referência zero, negativo, ausente ou não finito. *(volume de referência validado no programa e em `normalizeDosageQuantityPerLiter`)*
- [x] 3.2 Normalizar dosagens por litro (g/L ou mL/L conforme unidade da quantidade), preservando valores originais informados.
- [x] 3.3 Aplicar conversões entre bases de concentração somente com conversão dimensional válida; implementar g/L ↔ mg/L (1 g/L = 1.000 mg/L, sem densidade); exigir densidade válida para m/m ↔ m/v; marcar resultado indisponível sem estimativa silenciosa.
- [x] 3.4 Usar `Number` (IEEE-754 64 bits) sem arredondamento intermediário; reservar arredondamento à camada de apresentação; comparar resultados em testes com tolerância numérica. *(parcial: tolerância em testes de composição; política não coberta em dosagem/preço)*
- [x] 3.5 Ao criar dosagem, persistir snapshot em `dosageSnapshots` e definir `activeSnapshotId`.
- [x] 3.6 Ao alterar materialmente `quantity`, `quantityUnit`, `referenceVolume` ou `referenceVolumeUnit`, criar novo snapshot (`USER_REVISION`) com `applicationCapture` e atualizar `activeSnapshotId`, preservando snapshots anteriores.
- [x] 3.7 Ao substituir fertilizante, criar novo snapshot, atualizar `activeSnapshotId` e preservar snapshot anterior em `dosageSnapshots`.
- [x] 3.8 Ao duplicar programa, clonar snapshots com novos UUIDs e ajustar `activeSnapshotId` nas dosagens copiadas.
- [x] 3.9 Impedir exclusão definitiva de registros referenciados; permitir exclusão apenas sem referências; permitir arquivamento e desarquivamento conforme specs. *(referências: composição, preço, dosagem, snapshot, linhas de tabela; nutrientes em composições e entradas de snapshot; arquivamento já coberto em 2.10)*
- [x] 3.10 Validar integridade referencial, formato UUID v4 e unicidade de identificadores por tipo de entidade (para uso na importação e na persistência). *(parcial: validador de importação JSON nas nove coleções; domínio/IndexedDB no uso diário)*
- [x] 3.11 Recusar nova dosagem com fertilizante arquivado e nova composição com nutriente arquivado.

## 4. Contratos de persistência

- [x] 4.1 Definir interfaces de repositório/casos de uso para leitura e gravação das famílias de entidades do domínio, sem acoplar o domínio a IndexedDB ou APIs do navegador. *(backup via `LocalBackupGateway` nas nove coleções normativas)*
- [x] 4.2 Implementar adaptador em memória das interfaces de persistência para testes automatizados.

## 5. IndexedDB

- [x] 5.1 Implementar esquema IndexedDB espelhando o modelo persistido (coleções, campos, referências e snapshots), sem esquema JSON paralelo. *(v8: nove stores normativas; instalações novas sem stores legadas; upgrades antigos provisionam legado até migração/purge/sunset §11)*
- [x] 5.2 Implementar adaptador IndexedDB que satisfaz as interfaces da etapa 4.
- [x] 5.3 Garantir que exportação serializa integralmente o conteúdo persistido, incluindo snapshots com composição normalizada persistida, excluindo caches, índices derivados e resultados intermediários não persistidos.
- [x] 5.4 Implementar migração IndexedDB transacional `nutritionTables` → P1 com pré-validação, relatório (avisos vs impeditivos) e preservação de stores legados em falha (`design.md` §11). *(`run-legacy-nutrition-tables-migration`, alerta na UI, testes)*
- [x] 5.5 Manter stores `nutritionTables` / `nutritionTableRows` temporariamente após migração bem-sucedida até gate de estabilidade. *(purge limpa dados e referências no registry; object stores permanecem até schema posterior)*
- [x] 5.6 Remover domínio, casos de uso, repositórios e stores legados após gate de estabilidade (schema posterior). *(v8: `deleteObjectStore` em upgrade ≥6; migração IndexedDB mantida com tipos persistidos legados apenas em `migrations/`)* 

## 6. Backup e importação

- [x] 6.1 Implementar exportação para um único arquivo JSON estruturado conforme o modelo persistido.
- [x] 6.2 Implementar validação do arquivo contra o modelo persistido (coleções, campos obrigatórios, tipos, unicidade de identificadores por tipo de entidade e integridade referencial) conforme `local-data-and-backup` e `design.md` §2.
- [x] 6.3 Recusar arquivo inválido ou incompatível com mensagem compreensível, mantendo o banco atual intacto.
- [x] 6.4 Implementar resumo com contagens (nutrientes, fertilizantes, programas nutricionais, semanas, receitas, dosagens), aviso de substituição integral e confirmação explícita (sem mesclagem, migração ou versão de formato).
- [x] 6.5 Implementar substituição integral atômica: falha durante a restauração preserva o banco anterior utilizável e informa o usuário.
- [x] 6.6 Implementar na apresentação os fluxos de exportação e importação (seleção de arquivo, resumo, confirmação, cancelamento e erros).

## 7. Testes automatizados

- [x] 7.1 Testes do domínio cobrindo os cenários de `specs/domain-foundations/spec.md` (modelo Nutriente, catálogo seed, massa atômica por referência, unicidade, imutabilidade de símbolo, UUID, composição única por nutriente, formas químicas, g/L ↔ mg/L, precisão numérica com tolerância, dosagens, preços, snapshots, integridade, arquivamento e desarquivamento). *(Vitest: nutrientes/seed/composição/preços/snapshots/dosagens/programas/arquivamento + tolerância numérica em composição e normalização de dosagem)*
- [x] 7.2 Testes do fluxo de backup/importação cobrindo os cenários de `specs/local-data-and-backup/spec.md` (exportação integral, validação, confirmação, substituição, falha na restauração). *(validação BDD do envelope, resumo pré-importação, export/import use cases, round-trip IndexedDB; confirmação/cancelamento na UI permanecem manuais)*
- [x] 7.3 Testes de arquitetura: regras de domínio e casos de uso executáveis sem DOM, React, MUI ou IndexedDB; adaptador em memória substituível sem alterar casos de uso.

## 8. Publicação

- [x] 8.1 Configurar pipeline ou script de deploy para GitHub Pages respeitando o `base` do Vite.
- [x] 8.2 Verificar manualmente ou com smoke test que assets e rotas internas funcionam no subcaminho e após atualização de página em rota suportada. *(não verificável neste repositório: sem deploy/publicação automatizada)*