# Spec Delta: local-data-and-backup

## ADDED Requirements

### Requirement: Catálogo de templates de dados para importação

O sistema MUST manter um catálogo extensível de templates de backup curados, cada um com identificador estável, rótulo em inglês para a interface e arquivo JSON correspondente sob `data/` no repositório canônico. Inicialmente o catálogo MUST incluir o template **General Hydroponics Feed Chart** apontando para `data/general-hydroponics-feed-chart.json`.

#### Scenario: Registro único do template General Hydroponics

- **WHEN** o usuário abre a seção de importação de backup
- **THEN** o combobox de templates lista **General Hydroponics Feed Chart** entre as opções curadas disponíveis

#### Scenario: Preparado para novos templates

- **WHEN** um novo arquivo JSON é adicionado sob `data/` e registrado no catálogo
- **THEN** o template aparece no combobox sem alterar o contrato de validação ou modos de importação

### Requirement: Importação de template remoto com os mesmos modos que arquivo local

Ao escolher um template e solicitar importação, o sistema MUST obter o JSON via HTTPS a partir da URL `raw.githubusercontent.com` do repositório canônico, caminho `data/<arquivo>`, MUST validar o envelope pelo contrato vigente e MUST apresentar a mesma confirmação com **Replace local data** e **Import new records only** usada para arquivo local, incluindo resumos em inglês.

#### Scenario: Carregar template do GitHub

- **WHEN** o usuário seleciona **General Hydroponics Feed Chart** e confirma importação do template
- **THEN** o sistema faz download do arquivo em `data/general-hydroponics-feed-chart.json` no branch `main` do repositório canônico
- **AND** valida o conteúdo antes de qualquer escrita local

#### Scenario: Mesmo diálogo de modos após template válido

- **WHEN** o JSON do template é válido
- **THEN** o sistema apresenta contagens das nove coleções e resumo de merge como na importação por arquivo
- **AND** oferece substituição integral e importação incremental por `id`
- **AND** cancelar deixa o banco local inalterado

#### Scenario: Falha de download ou rede

- **WHEN** o download do template falha ou retorna resposta não bem-sucedida
- **THEN** o sistema não altera o banco local
- **AND** informa o erro em inglês na interface

#### Scenario: Arquivo local permanece disponível

- **WHEN** o usuário prefere um backup próprio
- **THEN** a interface continua oferecendo seleção de arquivo JSON local independentemente do combobox de templates