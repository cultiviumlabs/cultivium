# Spec Delta: local-data-and-backup

## ADDED Requirements

### Requirement: Ordem de linhas de fertilizante no backup de programas

Cada registro em `nutritionPrograms` MAY incluir `fertilizerDisplayOrderIds` (array de strings UUID v4). Na exportação, quando o programa possui ordem personalizada não vazia, o backup MUST incluir `fertilizerDisplayOrderIds`. Na importação, a ausência do campo MUST ser tratada como ordenação por nome. Quando presente, ids duplicados no mesmo programa MUST recusar o arquivo; ids que não existem na coleção `fertilizers` do arquivo MUST ser omitidos ao restaurar sem recusar o backup inteiro.

#### Scenario: Importar backup legado sem ordem de fertilizante

- **WHEN** o usuário importa backup em que `nutritionPrograms[]` não contém `fertilizerDisplayOrderIds`
- **THEN** a importação completa com sucesso

#### Scenario: Exportar inclui ordem personalizada de fertilizantes

- **GIVEN** programa com `fertilizerDisplayOrderIds` não vazio
- **WHEN** o usuário exporta backup
- **THEN** o registro do programa contém `fertilizerDisplayOrderIds` na sequência salva

#### Scenario: Importar omite ids de fertilizante desconhecidos na ordem

- **WHEN** o backup contém `fertilizerDisplayOrderIds` com id ausente em `fertilizers`
- **THEN** a importação completa
- **AND** o programa restaurado não inclui esse id na ordem persistida

#### Scenario: Importar recusa ids duplicados na ordem

- **WHEN** o backup contém `fertilizerDisplayOrderIds` com o mesmo fertilizer id duas vezes no mesmo programa
- **THEN** o sistema recusa a importação antes de substituir o banco local