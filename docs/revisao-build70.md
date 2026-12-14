# Parecer do Juiz sobre a BUILD70

**Preservar a variedade e medir o ritmo dos desbloqueios antes de aprovar o balanceamento.** Os 18 comandos registrados em [build70-progression-summary.json](build70-progression-summary.json) passaram em cenários curtos de progressão e migração. Eles não medem quantas partidas um jogador leva para chegar ao nível 20.

Em [game.js](../game.js), a garagem oferece cinco robôs e onze armas para compra. O NANO cura ao recarregar e leva uma arma. O ENXA começa com um drone e aceita três armas. Essas diferenças dão motivos para experimentar outra estratégia na próxima partida.

O jogo salva os parafusos na coleta e as peças ao derrotar chefes. Mesmo uma derrota pode financiar a escopeta de oito parafusos. Já dez compras exigem peças específicas. Se os parafusos se acumularem antes das primeiras vitórias contra chefes, o jogador pode passar várias partidas sem ter o que comprar.

**Próxima verificação.** Acompanhar perfis novos em partidas consecutivas sem proteção. Registrar o tempo até a primeira compra, o nível alcançado, o saldo sem opções de compra e a frequência de troca de equipamento. Usar esses dados para decidir se os preços precisam mudar.

## Simulações de 20 minutos

O piloto smart jogou uma vez por projeto com a semente 20261106, equipamento inicial desbloqueado e progressão pelas ofertas da partida. O limite de inimigos comuns sobe de 60 para 180 nos primeiros dez minutos. A velocidade de evolução muda quanto tempo resta para aproveitar a gambiarra do nível 20.

| Projeto | Nível 20 | Nível final | Abates comuns | Chefes derrotados | Dano recebido |
|---|---:|---:|---:|---:|---:|
| Tempestade Balística | 04:22 | 30 | 4335 | 6 | 52 |
| Oficina Viva | 08:46 | 24 | 1515 | 5 | 214 |
| Lança de Fuga | 11:57 | 22 | 1115 | 1 | 0 |

Todas venceram por sobrevivência. O protocolo de avaliação também exige três chefes, núcleo da receita e valores numéricos finitos. Apenas as duas primeiras passaram. Investigar se o jogador consegue evitar confrontos sem perder recompensas relevantes. Repetir com outras sementes e jogadores humanos antes de alterar dificuldade ou preços.

Para reproduzir a comparação, use um arquivo novo para o relatório.

```sh
BUILD_REPORT=estudo70.json BUILD_PILOT=smart BUILD_SEEDS=20261106 BUILD_DURATION=1200 BUILD_REFITS=1 BUILD_CHEST_POLICY=safe BUILD_SELECT=tempestade-balistica,lanca-de-fuga,oficina-viva node tests/builds-balance.cjs --real-only
```
