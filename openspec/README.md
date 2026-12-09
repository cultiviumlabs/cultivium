# Cultivium · OpenSpec starter

Este pacote contém o primeiro change do Cultivium: registrar as decisões arquiteturais e as fundações do domínio já discutidas.

## Como usar

1. Copie a pasta `changes/define-cultivium-foundations` para o diretório `openspec/changes/` do seu projeto.
2. Revise `proposal.md`, `design.md` e as specs do change antes de aprovar a proposta.
3. Execute o fluxo normal do OpenSpec para validar e avançar os artefatos. A sintaxe exata dos comandos depende da versão instalada da CLI.

Este pacote **não** cria nem altera arquivos no seu repositório local. Ele prepara os arquivos para você incorporar ao projeto.

## Decisões já registradas

- Produto: Cultivium.
- Aplicação web estática, sem backend na primeira versão.
- React + TypeScript, Vite e Material UI (`@mui/material`, tema da aplicação, ícones em `@mui/icons-material`).
- Roteamento client-side por hash no GitHub Pages.
- Hospedagem pretendida: GitHub Pages.
- Persistência local no navegador com IndexedDB.
- Backup e restauração em um único arquivo JSON espelhando o modelo persistido, sem campo de versão nem migração automática.
- Identificadores UUID v4 gerados pela aplicação, únicos por tipo de entidade.
- Catálogo de nutrientes separado do catálogo de fertilizantes.
- Fertilizantes preservam os valores originais do rótulo e também possuem composição normalizada para cálculo.
- Programas nutricionais são organizados por semanas ordenadas; cada semana possui exatamente uma receita com dosagens.
- Unidades internas e conversões devem ser explícitas e testáveis (incluindo g/L ↔ mg/L sem densidade).

## Fora do escopo deste primeiro change

- Implementar telas CRUD completas.
- Implementar cálculo nutricional completo.
- Implementar o otimizador matemático.
- Definir todos os nutrientes, formas químicas e regras agronômicas.
- Sincronização entre navegadores ou dispositivos.