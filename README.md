# Simulador de Máquinas de Turing (4 Variantes)

Simulador web didáctico sin dependencias (`HTML + CSS + JS` puro) que ilustra los cuatro modelos clásicos de Máquinas de Turing con visualización de cintas, **grafo interactivo de estados y transiciones (SVG)**, explorador de ramas **BFS** para máquinas no deterministas y tabla de transición `δ` resaltada en vivo.

## Variantes incluidas

1. **Monocinta Determinista (`mtd-1`)** — $L = \{a^n b^n c^n \mid n \ge 1\}$
2. **Multicinta Determinista · 2 cintas (`mtd-2`)** — Palíndromos sobre $\{a, b\}^*$
3. **Monocinta No Determinista (`mtnd-1`)** — Palíndromos pares $L = \{w w^R \mid w \in \{a, b\}^+\}$
4. **Multicinta No Determinista · 2 cintas (`mtnd-2`)** — Cadenas duplicadas $L = \{w w \mid w \in \{a, b\}^+\}$

## Uso

Abre `index.html` directamente en cualquier navegador moderno (no requiere instalación ni servidor).
