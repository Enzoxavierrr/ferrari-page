# Ferrari 458 Spider

Uma landing page em 3D guiada pelo scroll. A capota abre, o motor sobe até 9.000 rpm, o vento aparece e a cor do carro muda a página inteira.

**[Ver no ar](https://enzoxavierrr.github.io/ferrari-page/)**

[![A capota da 458 Spider abrindo conforme a página rola](docs/capota.webp)](https://enzoxavierrr.github.io/ferrari-page/)

Projeto de portfólio, sem vínculo com a Ferrari.

## A ideia

Cada capítulo tira uma coisa do carro:

| Capítulo | O que acontece |
| --- | --- |
| **Sem capota** | O teto se recolhe em 14 segundos, no ritmo do scroll, e a câmera termina olhando de cima. |
| **Sem turbo** | Dentro da cabine, segure o botão de partida: o painel reage e o V8 sobe até 9.000 rpm. |
| **Sem resistência** | Um túnel de vento, com linhas de ar calculadas sobre a silhueta do carro. |
| **Sem discussão** | Sete cores. A escolhida pinta o carro e o cenário, e dá para girar o carro arrastando. |
| **Sem você** | O carro vai embora e sobra o convite para ir atrás de um. |

A régua no rodapé é um conta-giros: a página começa em 1.000 rpm e termina em 9.000.

<p align="center">
  <img src="docs/turbo.webp" width="49%" alt="Cabine da 458 com o painel aceso e a palavra turbo atrás do para-brisa">
  <img src="docs/resistencia.webp" width="49%" alt="Carro de frente no túnel de vento, a 231 km/h">
  <img src="docs/discussao.webp" width="49%" alt="Carro amarelo sobre fundo amarelo, com o seletor de cores">
  <img src="docs/voce.webp" width="49%" alt="Carro verde de perfil, sem capota, no último capítulo">
</p>

## Como rodar

Abra o `index.html` com dois cliques. Não precisa instalar nada.

Para mexer no código:

```bash
npm install
npm run watch
```

| Comando | Para que serve |
| --- | --- |
| `npm start` | Abre um servidor local. |
| `npm run watch` | Recompila a cada mudança em `src/`. |
| `npm run build` | Gera o `js/app.js` final. Rode antes de fazer commit. |
| `npm run embed` | Gera o `assets/model/embed.js`, usado quando a página abre sem servidor. Rode se trocar o modelo, a sombra, o vento ou a fonte. |

## Tecnologias

- **three.js** para o 3D, com luzes de estúdio, reflexos e pintura em shaders próprios.
- **GSAP** para as entradas de texto e as transições.
- **Lenis** para a rolagem suave.
- **Web Audio** para o motor: o som é sintetizado na hora, sem arquivo de áudio.
- **esbuild** para gerar o pacote.
- HTML e CSS puros, sem framework.

A página respeita a opção de reduzir movimento do sistema. Sem WebGL ou sem JavaScript, os textos continuam lá e uma imagem entra no lugar do 3D.

## Estrutura

```
index.html            a página
css/style.css         os estilos
src/
  main.js             junta tudo: scroll, interações e abertura
  script.js           roteiro: câmera, luz e cor em cada ponto da página
  director.js         lê o roteiro e calcula o quadro atual
  stage.js            renderizador, câmera, chão e reflexo
  studio.js           luzes e ambiente do estúdio
  looks.js            iluminação de cada cena
  car.js              modelo, materiais, cores e partes móveis
  cluster.js          painel do carro
  wind.js             túnel de vento
  words.js            palavras gigantes
  floor.js            textos pintados no chão
  tach.js             conta-giros do rodapé
  sound.js            som do V8
  loader.js           tela de carregamento
js/app.js             pacote gerado pelo build
assets/               modelo 3D, fonte e imagens
scripts/embed.mjs     gera a versão que abre sem servidor
```

## Créditos

- Modelo 3D: [vicent091036, via three.js](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf), adaptado para esta página.
- Fonte: [Anybody](https://github.com/Etcetera-Type-Co/Anybody), sob a [SIL Open Font License](assets/fonts/OFL.txt).
- Dados técnicos: [ferrari.com](https://www.ferrari.com/en-EN/auto/458-spider).

Ferrari, 458 Spider e o Cavallino Rampante são marcas da Ferrari S.p.A. O modelo 3D e as marcas pertencem aos seus donos e não estão liberados para reuso por este repositório.

Feito por [Enzo Xavier](https://github.com/Enzoxavierrr).
