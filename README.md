# Solar 360° — v3.7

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

## Guia da fatura e bandeiras
O guia visual de fatura é um modelo didático original e fictício, sem dados de clientes e sem reprodução de documento oficial. A bandeira do mês vigente é consultada pela API de acionamento ANEEL (R$/MWh convertido para R$/kWh), válida como referência do SIN; despesas e período real de leitura precisam ser conferidos na fatura. Se a consulta estiver indisponível ou for de outro mês, informar manualmente. O preço com tributos e a CIP não são automaticamente consultados; a tarifa base e a bandeira alimentam a estimativa mediante alíquotas fornecidas pelo usuário.

## Leitura privada de faturas
Três formas de entrada: manual (não requer conta), PDF com texto e fotografia JPG/PNG/WebP (OCR local em português; no celular, o botão de câmera depende do navegador). PDFs escaneados sem camada de texto devem ser convertidos em imagem ou preenchidos manualmente. Limites: 15 MB e 8 páginas por PDF; 40 MP por imagem. PDF.js e Tesseract são distribuídos na pasta assets/vendor, sem CDN e com licenças. O parser reconhece inicialmente padrões textuais semelhantes aos da Energisa; linhas ambíguas ficam vazias. O usuário precisa revisar os valores. A conta original e texto bruto nunca são persistidos pelo código; o arquivo original permanece no dispositivo. Não se lê nome, CPF, endereço, código de barras ou identificadores para os campos do formulário. Não há armazenamento de dados da fatura em cookies, LocalStorage, SessionStorage, IndexedDB, Cache Storage, backend ou IA externa. O OCR usa cacheMethod none. O leitor se prepara automaticamente ao escolher Foto da conta ou Importar PDF. Os botões abrem o seletor nativo imediatamente; se o arquivo for selecionado antes de terminar a preparação, aguarda-se apenas o carregamento das bibliotecas locais. É possível desconectar a rede após a mensagem Leitor pronto. O botão Limpar zera os campos e os workers são encerrados após a leitura. A CSP é aplicada por meta tag, compatível com hospedagem estática; limita scripts, conexões e workers ao próprio domínio (e blob para worker); proíbe envio HTML de formulário, objetos e frames. Não equivale a auditoria formal ou garantia legal absoluta; os logs normais de hospedagem e o comportamento do sistema operacional/navegador estão fora do controle da aplicação. Exportar/copiar resultados é uma ação independente do usuário.

Fontes de orientação: https://www.energisa.com.br/entenda-sua-conta ; https://www.gov.br/aneel/pt-br/centrais-de-conteudos/relatorios-e-indicadores/tarifas-e-informacoes-economico-financeiras ; https://github.com/mozilla/pdf.js ; https://github.com/naptha/tesseract.js .

## Melhorias v3.6
Fotos podem ser enquadradas e giradas em uma prévia local mantida somente em memória; o OCR processa a área selecionada, com resolução ampliada e passes alternativos de contraste e segmentação. A leitura verifica coerência aritmética entre quantidade, tarifa e valor da linha. Fotos de monitores, desfoque ou letras pequenas podem continuar ilegíveis; importe o PDF original ou fotografe de perto o detalhamento. Não confundir iluminação pública reconhecida com todas as demais cobranças.

## Melhorias v3.7
O botão Preparar leitor privado foi removido. Em Foto da conta, toque no ícone de câmera para solicitar a câmera traseira (capture=environment, sujeito ao navegador), ou escolha uma foto da galeria. A importação de PDF também não exige preparação manual. O navegador pode oferecer a galeria no lugar da câmera, especialmente em navegadores embutidos. Se necessário, abra o site no Safari ou Chrome.
