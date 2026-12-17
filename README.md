# Solar 360° — v3.3

Consultoria comercial independente, simulador solar, seleção de parceira e consulta oficial de tarifa base ANEEL.

## Atualizar o GitHub existente
1. Extraia o ZIP em uma pasta normal. Envie o conteúdo na raiz do repositório (preserve assets, data, scripts e .github).
2. Aguarde a implantação. O site já inclui uma base inicial de tarifas consultada em 16/12/2026. Não depende de chamada direta da API pelo navegador.
3. Para atualização diária, abra Settings > Pages > Build and deployment > Source > **GitHub Actions**.
4. Confira se .github/workflows/atualizar-tarifas.yml existe no repositório. Se a pasta oculta não subir, use Add file > Create new file, informe esse caminho completo e copie o conteúdo do arquivo ATIVAR-GITHUB-ACTIONS.txt. Commit changes.
5. Abra Actions > Solar 360 - Atualizar tarifas e publicar > Run workflow > main > Run workflow.
6. Aguarde as etapas build e deploy ficarem verdes. O workflow tenta buscar tarifas diariamente às 08:23 (horário de Brasília), quando houver push em main ou ao executar manualmente. Em caso de erro da ANEEL, nenhuma implantação nova é feita; a anterior permanece.
Documentação: https://docs.github.com/pt/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

## Cadastro e preços das empresas
Edite data/parceiros.js. Para preços ainda não autorizados, mantenha null. Preencha custoInstaladoPorKwp (R$/kWp instalado), valorMinimo (R$), atualizadoEm (AAAA-MM-DD), valores e unidades dos serviços. Não inserir valores fictícios no registro real.
Selecionar uma parceira altera as referências de investimento e payback quando há preço cadastrado. O valor de orçamento informado manualmente nas premissas prevalece. Trocar a empresa limpa esse orçamento anterior, evitando atribuição incorreta.
Preços inseridos nesta configuração são **públicos**, nunca guardar margem, comissão ou tabela confidencial. Adicione novos objetos com IDs únicos ao array para adicionar empresas ao menu.

## Dados tarifários
Fonte: https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica (ODbL).
scripts/atualizar_tarifas.py consulta a API CKAN datastore_search, filtra tarifa de aplicação B1 convencional residencial comum em MWh, exclui SCEE, baixa renda e tarifas vencidas, soma TE e TUSD e converte R$/MWh para R$/kWh. data/tarifas-aneel.js contém a base gerada. data/distribuidoras.json contém mapeamento inicial das principais distribuidoras por UF (não exaustivo). A opção Todas as distribuidoras permite buscar as demais siglas da base. Não substitui tarifa sem vigência.
A tarifa oficial NÃO inclui todos os tributos, bandeiras, iluminação pública ou demais cobranças da fatura. A tarifa efetiva pode ser editada manualmente; a conta real permite calcular a tarifa variável com maior precisão. Comercial, rural, horários diferenciados, tarifa social e Grupo A exigem tratamento próprio: use tarifa manual. O modelo de compensação permanece simplificado.

## Limitações
- Sem backend, não transmite solicitações. O resumo pode ser copiado localmente.
- Projeção simples sem financiamento, inflação, reajustes, degradação ou substituição de equipamentos; requer validação técnica.
- Preços e contratos de parceiros precisam de autorização. Não armazenar informações de clientes no repositório público.

## Consumo real e tarifa efetiva
Use Valor da conta somente quando o valor for anterior à compensação solar. Para uma unidade que já recebe créditos, selecione Consumo real da fatura, informe consumo total, preço unitário com tributos e CIP/demais cobranças. A tarifa base da API é carregada no cálculo opcional de tributos, sem sobrescrever a tarifa efetiva. A fórmula por dentro é aproximada e depende das bases e alíquotas reais; o preço unitário da fatura é preferível. Nas premissas, informe crédito líquido por kWh quando conhecido e autoconsumo de 0% quando toda compensação vier de outro imóvel. O piso de energia é uma aproximação opcional, não uma reprodução de todas as regras SCEE. Não há dados pessoais de faturas neste projeto.
