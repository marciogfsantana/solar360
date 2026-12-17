# Validação técnica da leitura local — Solar 360 v3.7

## Reteste v3.7
Chromium em viewport móvel (390 × 844): botão de câmera visível, botão de preparação removido; evento de seletor nativo e atributo capture=environment confirmados. PDF e foto densa fictícia reconhecidos offline: 512 kWh, R$ 0,9275/kWh, R$ 31,85. Referência R$ 506,73. Zero requisições após seleção offline, zero armazenamento web observado e zero erros JavaScript. Limpeza reabilita câmera. Não testado em iPhone/Android físico.

## Reteste v3.6
Em Chromium, com PDF fictício denso e JPEG sintético comprimido, levemente inclinado, selecionando a área da tabela (35% a 57% da altura), ambos reconheceram 512 kWh, R$ 0,9275/kWh e R$ 31,85 (total R$ 506,73). Após selecionar cada arquivo offline: zero requisições, zero entradas em LocalStorage/SessionStorage, nenhum banco IndexedDB, cookie acessível ou Cache Storage. Limpeza da sessão verificada. Não é teste de iPhone físico. Foto de monitor com texto muito pequeno pode continuar ilegível. Nenhum documento real é distribuído no ZIP.

## Histórico v3.5 (teste anterior)
Data: 16/12/2026. Ambiente: Chromium headless, servidor HTTP local, contexto de navegador novo. Utilizamos apenas fatura sintética independente, sem dados pessoais.

## Resultados observados
| Teste | PDF | Imagem PNG |
|---|---|---|
| Preparação do leitor com rede habilitada | OK | OK |
| Desabilitar rede antes de selecionar o arquivo | OK | OK |
| Reconhecer consumo | 500 kWh | 500 kWh |
| Reconhecer preço unitário com tributos | R$ 0,92/kWh | R$ 0,92/kWh |
| Reconhecer iluminação pública | R$ 30,00 | R$ 30,00 |
| Aplicar e gerar conta antes da compensação | R$ 490,00 | R$ 490,00 |
| Requisições observadas após seleção do documento | 0 | 0 |
| LocalStorage e SessionStorage | 0 entradas | 0 entradas |
| IndexedDB | nenhum banco | nenhum banco |
| Cache Storage | nenhum cache | nenhum cache |
| Cookies acessíveis via JavaScript | nenhum | nenhum |
| Erros do navegador observados | 0 | 0 |
| Limpar dados da sessão | OK | OK |

Durante a preparação, foram carregados apenas arquivos do próprio site. Não houve requisições externas observadas. O leitor não salva arquivo ou conteúdo bruto; o documento original permanece no dispositivo.

## Reproduzir
Abra o site, clique Importar PDF ou Foto da conta, aguarde a preparação automática, desabilite a rede em DevTools > Network > Offline, selecione o arquivo fictício correspondente nesta pasta, confira e aplique. Inspecione Network e Application. Clique Limpar fatura e dados da sessão. Reative a rede antes de navegar para outra página.
O botão Fotografar a conta utiliza o seletor de arquivos com capture=environment; teste a câmera em cada telefone/tablet de destino. Não testamos aparelho físico, foto de baixa qualidade ou todos os modelos de distribuidoras.

## Limites
Teste funcional e de ausência de tráfego observado no cenário ensaiado, não é auditoria de segurança independente nem garantia jurídica de conformidade integral. Bibliotecas são vendorizadas: PDF.js 5.6.205 (Apache-2.0), Tesseract.js e core 7.0.0 (Apache-2.0), modelo de idioma português tessdata_fast (Apache-2.0). Para produção, revisar dependências e vulnerabilidades, atualizar conforme necessidade, testar hospedagem HTTPS definitiva, documentar dados de navegação registrados pelo provedor e revisar política de privacidade/legal. A CSP está em meta tag e não impede toda hipótese de ataque; não promete apagar memória física ou dados salvados pelo usuário/dispositivo. O código não executa OCR externo nem envia faturas.
