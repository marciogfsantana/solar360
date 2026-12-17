# Solar 360° — Homologação v3.1

Consultoria comercial independente em soluções energéticas. Protótipo estático, responsivo e demonstrativo.

## Como testar
Abra index.html em um navegador moderno, ou suba os arquivos na raiz de um repositório GitHub de teste. Preservar os diretórios assets e data.

## GitHub Pages
1. Crie um repositório chamado solar360 (se o nome estiver disponível).
2. Extraia o ZIP e envie **o conteúdo**, não o ZIP nem uma pasta intermediária. O index.html deve estar na raiz do repositório.
3. No repositório: Settings > Pages > Build and deployment > Source: Deploy from a branch.
4. Escolha main e /(root), clique Save. Aguarde a URL informada pelo GitHub.
5. Consulte a documentação oficial: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

O GitHub Pages pode publicar o conteúdo publicamente. Não publique dados pessoais ou condições comerciais sem autorização. A hospedagem comercial definitiva deverá ser avaliada separadamente.

## Arquivos
- index.html: estrutura e conteúdo.
- assets/css/style.css: identidade visual responsiva.
- assets/js/app.js: simulador, gráfico de payback, seleção sincronizada de parceira e resumo local.
- assets/images/hero.jpg: ilustração de instalação solar.
- data/parceiros.js: cadastro de parceiros, editável (Rama Energia Solar e Instagram informado pelo usuário).
- .nojekyll: evita processamento Jekyll.

## Limitações
- Não há backend ou envio de orçamento. O resumo pode ser copiado localmente.
- Tarifas e parâmetros são inseridos manualmente; a API ANEEL não está integrada.
- A seleção de uma empresa não altera os preços genéricos da simulação. Serviços, equipamentos, preços e prazos devem ser confirmados diretamente com a parceira.
- O payback é simples, com manutenção anual constante; sem financiamento, degradação, inflação, reajustes ou substituição de equipamentos.
- Antes da produção: validação técnica/financeira, autorização de uso das marcas, contratos, segurança e LGPD.
- Não aumente escopo para dados reais em repositório público.
