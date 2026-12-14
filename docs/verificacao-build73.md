# Screwvivors · BUILD 73

**29 das 30 partidas automatizadas cumpriram os critérios de equilíbrio.** Nove projetos passaram nas três sementes. A Rede de Plasma passou em duas e perdeu aos 12min33s na semente 20261201, depois de vencer três chefes. A meta exige 27 partidas qualificadas e ao menos duas por projeto.

## Como jogar

Extraia o ZIP inteiro, abra `index.html`, entre na garagem e escolha **Jogar agora**. A vitória exige sobreviver por 20 minutos. A contagem de chefes e as quatro habilidades centrais são critérios do ensaio de balanceamento. O jogador pode vencer com qualquer composição.

## O que mudou

- A garagem mostra o equipamento e o saldo que falta para a escopeta. A configuração de áudio permanece acessível antes da partida.
- Inimigos verificam contato durante todo o deslocamento. A oficina de toque mantém o botão de instalação visível em 740 × 360.
- Após 15 segundos, os chefes podem encurtar a distância durante a aproximação. Não recebem aceleração durante avisos ou ataques.
- O painel de resultados mostra recursos ganhos e recordes. A garagem preserva o inventário nas novas tentativas.
- A Rede de Plasma recomenda Caça-Titãs, Overdrive, Recuperação de Carga e Bobina Concentrada para enfrentar alvos isolados.

## Evidências

| Versão | Qualificadas | Observação |
| --- | ---: | --- |
| 71 | 17/30 | Parte das lutas saiu do alcance das armas. |
| 72 | 27/30 | A Rede de Plasma perdeu as três tentativas. |
| 73 | 29/30 | Todos os projetos passaram em pelo menos duas sementes. |

Cada linha corresponde a uma série independente. O teste alternativo de percepção dos lasers e o ensaio preliminar da receita não entram na tabela. Na série final o piloto smart usou os equipamentos de cada projeto, ofertas normais, passos de 0,05 s e sementes 20261130, 20261201 e 20261202. Cada tentativa qualificada exigiu vitória aos 1.200 segundos, três chefes ou mais, núcleo completo e verificações numéricas finitas. O programa de conferência exige revisão comum e recusa entradas repetidas. Para verificar os relatórios extraídos, execute na pasta do projeto.

```sh
node tools/check-matrix.cjs /workspace/qa73/matrix0.json /workspace/qa73/matrix1.json
```

O arquivo `qa73/ci.log` registra as verificações da candidata. A conferência dos 482 casos documentados cobre a estrutura da especificação. O teste do pacote usou Chromium sem rede com recursos lidos da extração e finais de partida induzidos. A abertura direta por file:// foi bloqueada pelo ambiente. Não há validação de celular físico, medição final de desempenho em hardware real ou aprovação pública. O código de jogo no ZIP corresponde aos 159 arquivos selecionados para distribuição.
