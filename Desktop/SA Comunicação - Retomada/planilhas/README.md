# Planilhas de Acompanhamento - SA Comunicação

Este documento descreve a estrutura e uso das planilhas de acompanhamento comercial.

## Planilhas Disponíveis

### 1. Dashboard Executivo (`dashboard-vendas.xlsx`)

**Objetivo**: Visão consolidada dos principais indicadores comerciais.

**Aba 1: Resumo Executivo**
- Receita do mês (vs meta)
- Vendas do mês
- Novos clientes
- Pipeline total
- Taxa de conversão
- Taxa de renovação

**Aba 2: Funil de Vendas**
- Leads gerados
- Leads qualificados
- Propostas enviadas
- Em negociação
- Fechadas
- Taxa de conversão por etapa

**Aba 3: Performance por Vendedor**
- Vendas individual
- Propostas individual
- Taxa de conversão individual
- Atividade (contatos, reuniões)

**Aba 4: Análise de Produtos**
- Vendas por tipo de mídia (OOH/DOOH)
- Vendas por ponto de mídia
- Ticket médio por produto
- Produto mais vendido

**Aba 5: Análise de Clientes**
- Novos vs Renovados
- Taxa de renovação
- Clientes ativos
- Clientes em risco de churn

**Como Usar**:
1. Atualizar diariamente com dados do sistema/CRM
2. Revisar semanalmente em reunião de equipe
3. Analisar mensalmente para planejamento

---

### 2. Controle de Pipeline (`controle-pipeline.xlsx`)

**Objetivo**: Acompanhamento detalhado do pipeline de vendas.

**Aba 1: Pipeline Completo**
- Lista de todas as oportunidades
- Status atual
- Valor estimado
- Probabilidade de fechamento
- Data prevista de fechamento
- Responsável

**Aba 2: Pipeline por Estágio**
- Prospecção
- Qualificação
- Apresentação
- Negociação
- Fechamento

**Aba 3: Análise de Pipeline**
- Valor total por estágio
- Tempo médio em cada estágio
- Taxa de conversão entre estágios
- Oportunidades estagnadas

**Aba 4: Previsão de Fechamento**
- Previsão de receita (próximos 30/60/90 dias)
- Probabilidade de fechamento
- Análise de risco

**Colunas Sugeridas**:
- ID da Oportunidade
- Cliente/Empresa
- Contato
- Status
- Valor Estimado (R$)
- Probabilidade (%)
- Data Prevista de Fechamento
- Responsável
- Última Atualização
- Observações

**Como Usar**:
1. Atualizar diariamente
2. Revisar semanalmente oportunidades estagnadas
3. Ajustar probabilidades conforme evolução

---

### 3. Análise de Performance (`analise-performance.xlsx`)

**Objetivo**: Análise detalhada de performance comercial.

**Aba 1: Performance Individual**
- Vendas por vendedor
- Propostas por vendedor
- Taxa de conversão individual
- Atividade comercial
- Comparativo entre vendedores

**Aba 2: Performance por Período**
- Comparativo mensal
- Comparativo trimestral
- Tendências
- Sazonalidade

**Aba 3: Análise de Conversão**
- Taxa de conversão por etapa
- Taxa de conversão por origem
- Taxa de conversão por segmento
- Identificação de gargalos

**Aba 4: Análise de Produtos**
- Performance por tipo de mídia
- Performance por ponto
- Ticket médio
- Margem (se aplicável)

**Aba 5: Análise de Clientes**
- LTV (Lifetime Value)
- Taxa de churn
- Taxa de renovação
- Segmentação de clientes

**Como Usar**:
1. Atualizar mensalmente
2. Analisar tendências
3. Identificar oportunidades de melhoria
4. Usar para planejamento

---

## Estrutura Sugerida para Criação

### Como Criar as Planilhas

#### Dashboard Executivo

**Fórmulas Importantes**:
```
Receita do Mês: =SOMA(Contratos!ValorMensal)
% de Atingimento: =ReceitaMês/MetaMês
Taxa de Conversão: =Fechadas/Propostas
```

**Gráficos Sugeridos**:
- Gráfico de barras: Receita vs Meta
- Gráfico de funil: Funil de vendas
- Gráfico de pizza: Vendas por vendedor
- Gráfico de linha: Evolução mensal

#### Controle de Pipeline

**Fórmulas Importantes**:
```
Pipeline Total: =SOMA(Pipeline!ValorEstimado)
Pipeline por Estágio: =SOMASE(Status;"Estágio";ValorEstimado)
Previsão: =SOMA(ValorEstimado*Probabilidade)
```

**Filtros Sugeridos**:
- Por responsável
- Por status
- Por período
- Por valor

#### Análise de Performance

**Fórmulas Importantes**:
```
Ticket Médio: =MÉDIA(Valores)
Taxa de Conversão: =Fechadas/Propostas
Crescimento: =(MêsAtual-MêsAnterior)/MêsAnterior
```

**Gráficos Sugeridos**:
- Gráfico de barras comparativo
- Gráfico de linha de tendência
- Gráfico de dispersão
- Heatmap de performance

---

## Integração com Sistema

### Sincronização de Dados

Os dados podem ser:
1. **Exportados do Sistema**: Use a função de exportação no sistema web
2. **Importados nas Planilhas**: Cole os dados nas planilhas
3. **Atualizados Manualmente**: Para dados que não estão no sistema

### Frequência de Atualização

- **Dashboard**: Diariamente
- **Pipeline**: Diariamente
- **Performance**: Semanalmente (dados diários) / Mensalmente (análise completa)

---

## Dicas de Uso

1. **Mantenha os Dados Atualizados**: Dados desatualizados geram decisões erradas
2. **Use Gráficos**: Visualizações facilitam a análise
3. **Compare Períodos**: Sempre compare com períodos anteriores
4. **Identifique Tendências**: Use os dados para identificar padrões
5. **Aja com Base nos Dados**: Use as informações para tomar decisões

---

## Modelos de Planilhas

### Estrutura Básica de Dados

#### Tabela de Contratos
| Cliente | Ponto de Mídia | Valor Mensal | Data Início | Data Término | Status |
|---------|----------------|--------------|-------------|-------------|--------|
| ...     | ...            | ...          | ...         | ...          | ...    |

#### Tabela de Leads
| Empresa | Contato | Status | Score | Valor Estimado | Origem | Data |
|---------|---------|--------|-------|----------------|--------|------|
| ...     | ...     | ...    | ...   | ...            | ...    | ...  |

#### Tabela de Pipeline
| Oportunidade | Cliente | Status | Valor | Probabilidade | Data Prevista | Responsável |
|--------------|---------|--------|-------|----------------|---------------|-------------|
| ...          | ...     | ...    | ...   | ...            | ...           | ...         |

---

## Próximos Passos

1. Criar as planilhas no Excel/Google Sheets
2. Configurar fórmulas e gráficos
3. Integrar com sistema de gestão
4. Treinar equipe no uso
5. Estabelecer rotina de atualização

---

**Versão**: 1.0  
**Data de Criação**: 2024
