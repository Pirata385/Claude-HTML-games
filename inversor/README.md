# Inversor — Cor e Luz

App (em português) para inverter **a luz** e **a cor** de uma imagem separadamente. Abra `index.html`; tudo é processado no próprio aparelho.

| Botão | O que faz | Exemplo |
| --- | --- | --- |
| ☀ Inverter luz (`L`) | Claro vira escuro, o matiz se mantém | vermelho escuro → vermelho claro |
| 🎨 Inverter cor (`C`) | Matiz vira o oposto, a claridade se mantém | vermelho → ciano |
| Os dois | Negativo comum (`255 − valor`) | vermelho escuro → ciano claro |

Também: segurar para ver o original, abrir por arquivo, arraste ou Ctrl+V, baixar em PNG (transparência preservada) e tela cheia. Imagens acima de 16,7 megapixels são reduzidas.

## Como funciona

Para cada pixel, `k = max(r,g,b) + min(r,g,b)`; a luz invertida é `c + 255 − k` e a cor invertida é `k − c`. Não há corte de valores, e aplicar a mesma inversão duas vezes devolve o original exato.

A "luz" aqui é a claridade do modelo HSL, não o brilho percebido: amarelo puro e azul puro contam como igualmente claros e não mudam ao inverter só a luz.

## Testes

```sh
node --test test/*.test.js
```
