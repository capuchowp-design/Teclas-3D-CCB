# Teclas 3D CCB

Aplicativo dos hinos da CCB para instrumentos de tecla, a partir do
esboço 3D de W: **piano/teclado** com arranjo (mão esquerda em acordes
ou arpejos, adornos na melodia e tom fácil automático) e **órgão em
quatro vozes em dois teclados** — o de cima toca soprano + contralto e
o de baixo toca tenor + baixo, com ajuste de oitava nos dois teclados
para cada mão alcançar as notas: soprano e contralto a no máximo uma
oitava um do outro (preferindo mover o contralto) e tenor e baixo
próximos na mão esquerda. No piano, as notas simultâneas da mão
direita também ficam dentro de uma oitava. Sem número de dedo: só as teclas
brilhando onde têm que ser apertadas.

- 480 hinos com busca por número, título e autor (título sempre do catálogo)
- Um verso só com coro (padrão) ou hino inteiro, letra completa
- Partitura com nome das notas, cifra do acorde e letra
- Teclas apertando e brilhando por voz/mão, enquadramento perto ou inteiro
- Som real de piano e de órgão, com download para funcionar offline
- Gravação de vídeo vertical automática, com duração corrigida
- PDF da partitura com desenho do teclado sob cada nota (teclas
  apertadas em preto; no órgão, manual de cima e de baixo)
- PWA/offline e modo leve para celular fraco

Auditoria musical: `node tools/auditoria.mjs`
(480 hinos × piano e órgão; distância soprano–contralto e tenor–baixo
antes/depois do ajuste e mão direita do piano em todas as opções).
