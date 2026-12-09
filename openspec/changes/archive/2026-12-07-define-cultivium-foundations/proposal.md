# Change: Definir as fundações do Cultivium

## Por quê

O Cultivium precisa de uma base arquitetural e de domínio consistente antes da implementação das funcionalidades de cadastro, programas nutricionais e otimização de formulações. As decisões fundamentais precisam evitar dependência entre domínio e interface, perda de dados locais, inconsistências de unidades e alterações retroativas em programas já criados.

## O que muda

- Define a arquitetura de uma aplicação estática em React, TypeScript, Vite e Material UI (`@mui/material`), publicada no GitHub Pages, com roteamento client-side por hash (`#/…`) compatível com subcaminho e atualização de rota, sem rewrites no servidor.
- Define persistência local em IndexedDB e backup/restauração integral por um único arquivo JSON espelhando o modelo persistido (sem campo de versão de formato nem migração).
- Define identificadores UUID v4 gerados pela aplicação, únicos por tipo de entidade e estáveis na exportação/importação.
- Define o modelo da entidade **Nutriente** (elemento químico, campos, unicidade de símbolo e nome, massa atômica controlada pelo domínio, símbolo imutável, timestamps), biblioteca inicial mínima (N, P, K, Ca, Mg, S, Fe, Mn, Zn, Cu, B, Mo) com cadastro adicional pelo usuário, e distinção explícita entre nutriente e forma de declaração (P vs P₂O₅, K vs K₂O).
- Define o modelo da entidade **Fertilizante** (campos persistidos, unicidade de nome, densidade opcional com `KG_PER_L` ou `G_PER_ML`, cadastro sem composição permitido, bloqueio de nova dosagem sem composição válida, arquivamento, exclusão referencial, renomeação com preservação de nome em snapshots; sem marca, fornecedor nem SKU nesta versão).
- Define o modelo da **declaração de composição** persistida (`fertilizerId`, `nutrientId`, `declaredValue`, `concentrationBase`, `chemicalForm`, `normalizedValue`, `normalizedBase`; unicidade por par fertilizante + nutriente; normalização estequiométrica preservando a base).
- Define entidades e relações para programas (`programs`), semanas (`sortOrder` único por programa), receitas (uma por semana, podendo estar vazias), dosagens (`activeSnapshotId`, ordenação na receita) e snapshots independentes em `dosageSnapshots` (criação na dosagem, imutabilidade, substituição e duplicação com novos UUIDs).
- Define terminologia unificada: programa nutricional, semana, receita e dosagem.
- Define regras fundamentais para unidades, bases de concentração e conversão de formas químicas.
- Define modelo de preço com histórico append-only, `effectiveDate` civil (`YYYY-MM-DD`), `currencyCode` ISO 4217 validado e ausência explícita de preço (nunca zero).
- Define snapshots imutáveis na coleção `dosageSnapshots`, criados ao incluir dosagem e em alterações materiais de aplicação (`USER_REVISION`), com `snapshotOrigin`, `applicationCapture` para custo histórico, e `compositionEntries` normalizados; referenciados por `activeSnapshotId`; histórico substituído e órfãos persistidos no backup.
- Define migração local IndexedDB de `nutritionTables` / `nutritionTableRows` para P1 e sunset do modelo flat (`design.md` §11), sem versionar o JSON de backup.
- Define política explícita de valores numéricos (zero permitido em composição; ausência de preço distinta de zero; rejeição na entrada versus indisponibilidade no cálculo).
- Define modelo persistido espelhado pelo JSON de backup para validação estrutural e integridade referencial na importação.
- Define integridade referencial, arquivamento e desarquivamento, exclusão definitiva apenas sem referências e cenários comportamentais verificáveis.
- Define precisão numérica com `Number` (IEEE-754 64 bits), arredondamento somente na apresentação e validação por tolerância nos testes.
- Define limites do motor de cálculo: normalização e conversões expressamente suportadas neste change; soma de nutrientes, metas e otimização em changes posteriores.
- Define a stack de interface React + TypeScript + Material UI (tema centralizado, estilização padrão MUI, MUI Core para listas/tabelas, `@mui/icons-material` para ícones), com domínio e casos de uso independentes de React e MUI.
- Define diretrizes transversais de UX e usabilidade (`design.md` §8), aplicáveis a todas as funcionalidades, com checklist de aceite de qualidade de experiência.
- Define **inglês como idioma transversal e permanente** do produto para interface, rotas, identificadores de código novo, mensagens user-facing e documentação técnica criada ou alterada, sem tradução automática de valores persistidos nem seletor de idioma (`design.md` §9, `specs/application-architecture/spec.md`).

## Fora de escopo

- Implementação do motor completo de cálculo nutricional.
- Implementação do algoritmo de otimização de fertilizantes.
- Sincronização remota, contas, autenticação ou backend.
- Migração automática entre formatos de backup.
- Importação por mesclagem.
- Variações de receitas por dia dentro de uma mesma semana.

## Impacto esperado

Este change estabelece contratos e decisões que os próximos changes deverão respeitar. Não implementa, por si só, todas as telas nem o motor de formulação.

## Status da implementação (reconciliação documental)

A partir de 2026-12-07, o alinhamento entre este change, o código em `src/` e os testes Vitest está registrado em `implementation-reconciliation.md` e refletido em `tasks.md` (§ cabeçalho). As especificações normativas neste change **não foram alteradas** para descrever código provisório; ver `design.md` §10 para o modelo `nutritionTables` / `nutritionTableRows` existente no repositório mas fora do contrato P1/J1.
