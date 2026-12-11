# <img src="public/cubora.svg" width="36" alt=""> Cubora

**Um mundo de blocos para construir em primeira pessoa, direto no navegador.** Você começa num mirante sobre o rio, com 30 materiais ilimitados e a liberdade de voar até onde quiser.

![Vista inicial do Cubora com o rio, as árvores e a barra de blocos](docs/cubora.png)

## Comece a jogar

Use Node.js 22 ou 24, npm e um navegador com WebGL 2. Na pasta do projeto, rode

```sh
npm ci
npm run dev
```

Abra o endereço que o Vite imprimir no terminal, normalmente [localhost:5173](http://localhost:5173). Clique no cenário para capturar o mouse. O cursor desaparece e a câmera acompanha seus movimentos sem precisar segurar nenhum botão. Pressione `Esc` para pausar e liberar o cursor. Clique de novo para voltar ao jogo.

**Olhe para o chão perto dos seus pés** até aparecer um contorno no bloco. O botão direito coloca o material selecionado e o esquerdo quebra o bloco na mira.

Se a prévia incorporada bloquear a captura do mouse, abra o jogo em uma aba própria e clique no cenário.

> **Primeira construção** · Selecione tábuas com `5`, ative o voo com `F` e comece uma ponte na margem do rio. Mire na face lateral da última tábua para prolongar a ponte. Use `9` para fazer uma proteção de vidro.

## Controles

| Ação | Teclado e mouse |
| --- | --- |
| Mover e olhar | `W A S D` e mouse |
| Pular, nadar para cima ou subir voando | `Espaço` |
| Ativar ou desativar voo | `F` ou dois toques em `Espaço` |
| Descer voando | `Shift esquerdo` |
| Acelerar | Segure `Ctrl esquerdo` |
| Quebrar e colocar | Clique esquerdo e direito, respectivamente. Segure para repetir |
| Trocar de bloco | Roda do mouse ou teclas `1` a `0` na página atual |
| Página anterior ou seguinte | `Q` ou `E` |
| Liberar o mouse | `Esc` |
| Abrir ajuda ou configurações | `H` ou `P` |
| Ligar ou desligar o som | `M` |

**No celular**, mova o direcional com o polegar esquerdo e arraste pelo cenário para olhar. Use as setas ao lado do nome do bloco para trocar de página e toque no material na barra inferior. Os botões à direita controlam a construção, o salto e o voo.

Se perder o caminho, abra a engrenagem e escolha **Voltar ao início do mundo**. Suas construções continuam onde estavam. Se o jogo ficar lento, reduza o **Alcance visual** no mesmo menu.

## 30 blocos em três páginas

Use `Q` e `E` para mudar de página mantendo a posição selecionada. A roda do mouse percorre os 30 blocos em sequência.

| Tecla | 1 · Básicos | 2 · Construção | 3 · Natureza e cores |
| --- | --- | --- | --- |
| `1` | Grama | Pedra talhada | Neve |
| `2` | Terra | Granito | Cerejeira |
| `3` | Pedra | Mármore | Pinheiro |
| `4` | Tronco | Basalto | Musgo |
| `5` | Tábuas | Nogueira | Gelo |
| `6` | Folhas | Bétula | Obsidiana |
| `7` | Areia | Cobre | Lã vermelha |
| `8` | Tijolos | Telhas | Lã amarela |
| `9` | Vidro | Ouro | Lã turquesa |
| `0` | Ametista | Lanterna | Lã azul |

A lanterna mantém o próprio brilho na sombra. Ela não ilumina os blocos vizinhos.

## Como funciona o mundo

- **Exploração contínua.** O terreno nasce em regiões de 16 × 16 blocos, chamadas *chunks*. O jogo carrega as regiões próximas e descarta as distantes. As mesmas coordenadas sempre geram a mesma paisagem de rios, praias, bosques e montanhas.
- **Alcance visual.** Em `P`, escolha entre 4, 8, 12 ou 16 regiões de raio. A opção Longo, com 12 regiões, é o padrão. Muito longo carrega até 16 regiões de raio e exige mais memória. A neblina suaviza a borda do terreno.
- **Sombra do jogador.** Fique de costas para o sol e olhe para baixo. A sombra acompanha os passos, a direção do corpo e o voo sobre o terreno.
- **Construção no criativo.** Todos os blocos da barra são ilimitados. A mira alcança oito blocos. O mundo tem 96 camadas de altura, de 0 a 95, com uma base indestrutível. A água é estática.
- **Salvamento local.** O jogo grava as alterações por região no `localStorage`. Ao reabrir a página, você volta ao mirante e as construções permanecem. Use o mesmo navegador, perfil, endereço e porta. Limpar os dados do site apaga o mundo salvo. Se o armazenamento estiver bloqueado ou cheio, novas alterações podem durar apenas até fechar a página.

## Desenvolvimento

O jogo usa JavaScript, Three.js e Vite. As texturas são desenhadas em Canvas, o áudio é sintetizado com Web Audio e a fonte Jersey 10 é empacotada pelo Fontsource. A partida é individual e dispensa servidor de jogo.

| Arquivo | Responsabilidade |
| --- | --- |
| [world.js](src/world.js) | Terreno, vegetação, materiais e alterações salvas |
| [mesh.js](src/mesh.js) | Faces visíveis dos blocos, sombras e carregamento das regiões |
| [render.js](src/render.js) | Câmera, céu, água e bloco na mão |
| [shadow.js](src/shadow.js) | Projeção da sombra animada do jogador |
| [textures.js](src/textures.js) | Texturas e ícones da barra |
| [player.js](src/player.js) | Movimento, colisões, mira e construção |
| [main.js](src/main.js) | Entrada por teclado, mouse e toque, menus e som |

```sh
npm test         # Testes de geração, colisão, construção e persistência
npm run build    # Gera a versão estática em dist/
npm run preview  # Abre a versão compilada em um servidor local
```
