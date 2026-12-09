# application-architecture Specification

## Purpose

Define camadas, stack de interface React com Material UI, publicação estática no GitHub Pages, roteamento client-side, política transversal de idioma inglês e independência do domínio em relação à apresentação e à persistência.

## Requirements

### Requirement: Aplicação estática em camadas
O sistema MUST ser uma aplicação client-side construída com React, TypeScript e Vite, sem exigir backend, API remota, autenticação ou conta de usuário para as funcionalidades locais da primeira versão.

#### Scenario: Execução sem backend
- **WHEN** o usuário abre a aplicação publicada
- **THEN** as funcionalidades locais disponíveis devem operar sem chamadas a um backend próprio

### Requirement: Independência do domínio
O domínio e os casos de uso MUST permanecer independentes de React, MUI, IndexedDB e APIs do navegador. Regras de negócio, entidades, cálculos e validações de domínio MUST NOT depender de componentes ou APIs do MUI.

#### Scenario: Teste isolado do domínio
- **WHEN** regras de domínio são executadas em testes
- **THEN** elas podem ser executadas sem DOM, navegador, React, MUI ou banco IndexedDB

#### Scenario: Casos de uso sem Material UI
- **WHEN** um caso de uso é executado em teste automatizado
- **THEN** seu código não importa pacotes `@mui/material` nem `@mui/icons-material`

### Requirement: Persistência por adaptadores
A aplicação MUST acessar persistência e recursos do navegador por adaptadores que implementem contratos definidos pelas camadas internas.

#### Scenario: Substituição do mecanismo de persistência
- **WHEN** o adaptador de persistência é substituído por um adaptador em memória em testes
- **THEN** os casos de uso e regras de domínio continuam executáveis sem alterações

### Requirement: Publicação no GitHub Pages
O build MUST respeitar o caminho-base configurado no Vite para publicação no GitHub Pages (subcaminho do repositório).

#### Scenario: Aplicação publicada em subcaminho
- **WHEN** a aplicação é publicada em um caminho de projeto no GitHub Pages
- **THEN** os assets e links internos são resolvidos sob o caminho-base correto

### Requirement: English as the official application language (cross-cutting, permanent)
Cultivium MUST treat English as the permanent official language for the application UI, navigation, new source code, user-facing messaging, and technical documentation created or updated in the repository. This requirement is cross-cutting across all capabilities and future changes unless explicitly superseded. Normative detail and boundaries are also documented in `design.md` §9.

#### Scenario: Application UI in English
- **WHEN** the user views any supported screen or shell of the application
- **THEN** all user-visible text is in English

#### Scenario: Route paths in English
- **WHEN** the user navigates using supported application routes
- **THEN** path segments use English (for example `/nutrients`, `/nutrients/new`, `/nutrients/:id/edit`)
- **AND** path segments do not use Portuguese or mixed-language slugs

#### Scenario: New source code identifiers in English
- **WHEN** new presentation, application, or infrastructure code is introduced for product behavior
- **THEN** new component names, functions, variables, types, modules, and file names use English

#### Scenario: User-facing messages in English
- **WHEN** the application shows validation feedback, errors, confirmations, or notifications to the user
- **THEN** the message text is in English
- **AND** the message is understandable without requiring the user to interpret internal enum codes

#### Scenario: Technical documentation in English on change
- **WHEN** technical documentation for Cultivium is created or modified as part of a change (for example README, OpenSpec artifacts under update, architecture notes)
- **THEN** the added or revised content is written in English

#### Scenario: No language switching
- **WHEN** the user uses the published application
- **THEN** there is no in-app control to change the interface language
- **AND** the product does not require multilingual UI resources in this scope

#### Scenario: Persisted data and contracts unchanged for localization
- **WHEN** domain values, persisted records, backup JSON field names, enums, or user-stored text exist as defined by the domain and persistence model
- **THEN** they are not automatically translated or rewritten solely to match the UI language
- **AND** the presentation layer may display English labels or formatting without altering stored values or validation rules

#### Scenario: Domain business rules unaffected
- **WHEN** domain or use-case rules are evaluated
- **THEN** approved business logic and invariants in `specs/domain-foundations/spec.md` remain authoritative regardless of UI language

### Requirement: Roteamento por hash no GitHub Pages
A aplicação MUST usar roteamento client-side baseado em hash (`#/…`), por exemplo `HashRouter` do React Router ou equivalente, de forma que rotas internas suportadas funcionem com link direto e após atualização da página sem rewrites, `404.html` duplicado nem configuração adicional no servidor.

#### Scenario: Link direto para rota interna
- **WHEN** o usuário abre uma URL publicada que aponta para uma rota interna suportada via fragmento de hash
- **THEN** a aplicação carrega e exibe a rota correspondente

#### Scenario: Atualização de rota
- **WHEN** o usuário atualiza o navegador estando em uma rota interna suportada
- **THEN** a aplicação carrega sem erro de recurso ou página não encontrada causado pela estratégia de roteamento

### Requirement: Interface React com Material UI
A camada de apresentação MUST usar React com TypeScript e componentes oficiais de `@mui/material`. A estilização MUST usar o mecanismo padrão do MUI, sem outra biblioteca de componentes ou de estilização salvo necessidade justificada.

#### Scenario: Apresentação baseada em MUI Core
- **WHEN** a aplicação renderiza telas da primeira versão
- **THEN** os elementos interativos visíveis utilizam componentes de `@mui/material` ou composição direta deles

### Requirement: Tema centralizado MUI
A aplicação MUST definir um tema MUI centralizado para cores, tipografia, espaçamentos, formatos e demais tokens visuais reutilizáveis da interface.

#### Scenario: Tema aplicado na raiz da interface
- **WHEN** o usuário abre a aplicação
- **THEN** os componentes MUI recebem estilos a partir do tema configurado da aplicação

### Requirement: Formulários, listas e responsividade com MUI
Formulários MUST usar componentes MUI para campos, seletores, validação visual e mensagens de erro. Tabelas e listas MUST usar componentes do MUI Core. A interface MUST ser utilizável em desktop e em telas menores com recursos responsivos do MUI.

#### Scenario: Listagem com MUI Core
- **WHEN** a interface apresenta uma lista ou tabela de dados do produto
- **THEN** a implementação utiliza componentes do MUI Core
- **AND** não utiliza MUI X Data Grid nem componentes comerciais/pagos do ecossistema MUI

#### Scenario: Layout responsivo
- **WHEN** o usuário acessa a aplicação em viewport de largura reduzida
- **THEN** o layout da interface permanece utilizável sem depender de biblioteca de UI alternativa

### Requirement: Acessibilidade e ícones MUI
A apresentação MUST aproveitar os recursos de acessibilidade dos componentes MUI e complementar na camada de interface quando necessário. Ícones MUST usar `@mui/icons-material` quando forem necessários.

#### Scenario: Ícones da biblioteca oficial
- **WHEN** a interface exibe um ícone decorativo ou funcional
- **THEN** o ícone provém de `@mui/icons-material` ou de composição suportada pelo MUI sem biblioteca paralela de ícones

### Requirement: Fluxo de migração local de schema na apresentação
Quando o aplicativo detectar dados legados `nutritionTables` pendentes de migração para P1, a apresentação MUST exibir relatório de inconsistências em inglês antes de concluir a migração, MUST distinguir avisos (por exemplo fertilizante arquivado) de erros impeditivos, MUST recomendar exportação de backup quando disponível, e MUST informar falha de migração sem corromper dados locais.

#### Scenario: Relatório antes de concluir migração
- **WHEN** a migração local é iniciada no startup e encontra apenas avisos não impeditivos
- **THEN** a interface lista avisos em inglês
- **AND** permite prosseguir após confirmação explícita quando aplicável

#### Scenario: Erro impeditivo bloqueia migração na UI
- **WHEN** a validação pré-migração encontra fertilizante inexistente em linha legada
- **THEN** a interface apresenta erro impeditivo em inglês
- **AND** não indica sucesso de migração

### Requirement: Apresentação sem regras de negócio
Componentes React MUST limitar-se à camada de apresentação. Eles MUST NOT implementar regras de negócio nem validações de domínio; MUST invocar casos de uso ou serviços da camada de aplicação. Wrappers genéricos sobre MUI MUST NOT ser introduzidos sem necessidade real do produto.

#### Scenario: Validação de domínio fora do componente
- **WHEN** um formulário submete dados que violam regra de domínio
- **THEN** a validação decisiva é executada fora do componente React de apresentação
- **AND** o componente apenas exibe o resultado (por exemplo mensagem de erro MUI)

### Requirement: Diretrizes transversais de UX
A camada de apresentação MUST implementar funcionalidades em conformidade com as diretrizes transversais de UX e usabilidade documentadas em `design.md` (seção de diretrizes de UX). Critérios de aceite de funcionalidades MUST incluir o checklist de qualidade de UX definido nessa seção, além dos requisitos específicos de cada capability. A interface MUST comply with the English language requirement above and `design.md` §9.

#### Scenario: Funcionalidade concluída com critérios de UX
- **WHEN** uma funcionalidade de interface é considerada pronta para aceite
- **THEN** a verificação inclui feedback de operações, organização lógica de campos, consistência com MUI e tema, uso em viewport reduzida, critérios principais de acessibilidade descritos nas diretrizes transversais
- **AND** verificação de que textos e mensagens user-facing estão em inglês