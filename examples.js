(function (root) {
  'use strict';

  const EXAMPLES = [
    {
      id: 'mtd-1',
      name: 'Monocinta Determinista',
      shortTag: 'MTD · 1 cinta',
      tapeCount: 1,
      nondeterministic: false,
      languageNotation: 'L = { aⁿ bⁿ cⁿ | n ≥ 1 }',
      summary: 'Reconoce cadenas con la misma cantidad de a, b y c en orden estricto (lenguaje sensible al contexto, imposible para autómatas finitos o de pila).',
      strategy: 'En cada ciclo marca una "a" como X, avanza a marcar su "b" como Y, sigue a marcar su "c" como Z y rebobina hasta la última X. Al terminar las "a", verifica que solo queden Y seguidas de Z.',
      states: ['q0', 'q1', 'q2', 'q3', 'q4', 'q5', 'q_acc'],
      inputAlphabet: ['a', 'b', 'c'],
      tapeAlphabet: ['a', 'b', 'c', 'X', 'Y', 'Z', 'B'],
      startState: 'q0',
      blank: 'B',
      acceptStates: ['q_acc'],
      presets: [
        { label: 'aabbcc (Acepta)', value: 'aabbcc', expected: 'accepted' },
        { label: 'abc (Acepta)', value: 'abc', expected: 'accepted' },
        { label: 'aabbc (Rechaza)', value: 'aabbc', expected: 'rejected' },
        { label: 'ababcc (Rechaza)', value: 'ababcc', expected: 'rejected' }
      ],
      transitions: [
        { from: 'q0', read: ['a'], to: 'q1', write: ['X'], move: ['R'], note: 'Marca una "a" con X y busca su "b".' },
        { from: 'q0', read: ['Y'], to: 'q4', write: ['Y'], move: ['R'], note: 'No quedan "a"; pasa a verificar Y y Z.' },

        { from: 'q1', read: ['a'], to: 'q1', write: ['a'], move: ['R'], note: 'Salta "a" restantes.' },
        { from: 'q1', read: ['Y'], to: 'q1', write: ['Y'], move: ['R'], note: 'Salta "b" ya marcadas (Y).' },
        { from: 'q1', read: ['b'], to: 'q2', write: ['Y'], move: ['R'], note: 'Marca una "b" con Y y busca su "c".' },

        { from: 'q2', read: ['b'], to: 'q2', write: ['b'], move: ['R'], note: 'Salta "b" restantes.' },
        { from: 'q2', read: ['Z'], to: 'q2', write: ['Z'], move: ['R'], note: 'Salta "c" ya marcadas (Z).' },
        { from: 'q2', read: ['c'], to: 'q3', write: ['Z'], move: ['L'], note: 'Marca una "c" con Z y rebobina.' },

        { from: 'q3', read: ['Z'], to: 'q3', write: ['Z'], move: ['L'], note: 'Rebobina sobre Z.' },
        { from: 'q3', read: ['b'], to: 'q3', write: ['b'], move: ['L'], note: 'Rebobina sobre b.' },
        { from: 'q3', read: ['Y'], to: 'q3', write: ['Y'], move: ['L'], note: 'Rebobina sobre Y.' },
        { from: 'q3', read: ['a'], to: 'q3', write: ['a'], move: ['L'], note: 'Rebobina sobre a.' },
        { from: 'q3', read: ['X'], to: 'q0', write: ['X'], move: ['R'], note: 'Llegó a X; inicia el siguiente ciclo.' },

        { from: 'q4', read: ['Y'], to: 'q4', write: ['Y'], move: ['R'], note: 'Verifica bloque de Y.' },
        { from: 'q4', read: ['Z'], to: 'q5', write: ['Z'], move: ['R'], note: 'Inicia verificación del bloque de Z.' },

        { from: 'q5', read: ['Z'], to: 'q5', write: ['Z'], move: ['R'], note: 'Verifica bloque de Z.' },
        { from: 'q5', read: ['B'], to: 'q_acc', write: ['B'], move: ['S'], note: 'Fin limpio de la cadena: acepta.' }
      ]
    },

    {
      id: 'mtd-2',
      name: 'Multicinta Determinista',
      shortTag: 'MTD · 2 cintas',
      tapeCount: 2,
      nondeterministic: false,
      languageNotation: 'L = { w ∈ {a, b}* | w = wᴿ } (Palíndromos)',
      summary: 'Decide si una cadena sobre {a, b} se lee igual de izquierda a derecha que al revés en tiempo lineal O(n) gracias a la segunda cinta.',
      strategy: 'Fase 1 (q_copy): copia la cinta 1 a la cinta 2. Fase 2 (q_rewind): regresa el cabezal 1 al inicio mientras el cabezal 2 espera al final (movimiento S). Fase 3 (q_cmp): avanza cinta 1 hacia la derecha y cinta 2 hacia la izquierda comparando símbolo a símbolo.',
      states: ['q_copy', 'q_rewind', 'q_cmp', 'q_acc'],
      inputAlphabet: ['a', 'b'],
      tapeAlphabet: ['a', 'b', 'B'],
      startState: 'q_copy',
      blank: 'B',
      acceptStates: ['q_acc'],
      presets: [
        { label: 'abba (Acepta)', value: 'abba', expected: 'accepted' },
        { label: 'aba (Acepta)', value: 'aba', expected: 'accepted' },
        { label: 'abab (Rechaza)', value: 'abab', expected: 'rejected' },
        { label: 'aab (Rechaza)', value: 'aab', expected: 'rejected' }
      ],
      transitions: [
        { from: 'q_copy', read: ['a', 'B'], to: 'q_copy', write: ['a', 'a'], move: ['R', 'R'], note: 'Copia "a" de cinta 1 a cinta 2.' },
        { from: 'q_copy', read: ['b', 'B'], to: 'q_copy', write: ['b', 'b'], move: ['R', 'R'], note: 'Copia "b" de cinta 1 a cinta 2.' },
        { from: 'q_copy', read: ['B', 'B'], to: 'q_rewind', write: ['B', 'B'], move: ['L', 'L'], note: 'Fin de copia; retrocede ambos cabezales al último símbolo.' },

        { from: 'q_rewind', read: ['a', 'a'], to: 'q_rewind', write: ['a', 'a'], move: ['L', 'S'], note: 'Rebobina cinta 1; cinta 2 espera (S) al final.' },
        { from: 'q_rewind', read: ['a', 'b'], to: 'q_rewind', write: ['a', 'b'], move: ['L', 'S'], note: 'Rebobina cinta 1; cinta 2 espera (S) al final.' },
        { from: 'q_rewind', read: ['b', 'a'], to: 'q_rewind', write: ['b', 'a'], move: ['L', 'S'], note: 'Rebobina cinta 1; cinta 2 espera (S) al final.' },
        { from: 'q_rewind', read: ['b', 'b'], to: 'q_rewind', write: ['b', 'b'], move: ['L', 'S'], note: 'Rebobina cinta 1; cinta 2 espera (S) al final.' },
        { from: 'q_rewind', read: ['B', 'a'], to: 'q_cmp', write: ['B', 'a'], move: ['R', 'S'], note: 'Cinta 1 lista al inicio; comienza comparación inversa.' },
        { from: 'q_rewind', read: ['B', 'b'], to: 'q_cmp', write: ['B', 'b'], move: ['R', 'S'], note: 'Cinta 1 lista al inicio; comienza comparación inversa.' },
        { from: 'q_rewind', read: ['B', 'B'], to: 'q_acc', write: ['B', 'B'], move: ['S', 'S'], note: 'Cadena vacía es palíndromo: acepta.' },

        { from: 'q_cmp', read: ['a', 'a'], to: 'q_cmp', write: ['a', 'a'], move: ['R', 'L'], note: 'Coincide "a": cinta 1 avanza (R), cinta 2 retrocede (L).' },
        { from: 'q_cmp', read: ['b', 'b'], to: 'q_cmp', write: ['b', 'b'], move: ['R', 'L'], note: 'Coincide "b": cinta 1 avanza (R), cinta 2 retrocede (L).' },
        { from: 'q_cmp', read: ['B', 'B'], to: 'q_acc', write: ['B', 'B'], move: ['S', 'S'], note: 'Todos los símbolos coincidieron: acepta.' }
      ]
    },

    {
      id: 'mtnd-1',
      name: 'Monocinta No Determinista',
      shortTag: 'MTND · 1 cinta',
      tapeCount: 1,
      nondeterministic: true,
      languageNotation: 'L = { w wᴿ | w ∈ {a, b}⁺ } (Palíndromos pares)',
      summary: 'Adivina de forma no determinista dónde está el centro de la cadena y, desde ahí, expande marcas X hacia afuera comprobando simetría.',
      strategy: 'En q_guess, por cada símbolo la máquina se BIFURCA en dos ramas: una sigue avanzando a la derecha y otra apuesta a que el centro está justo a la izquierda, entrando a q_left para emparejar símbolos simétricos con X. Si al menos una rama convierte toda la cadena en X, acepta.',
      states: ['q_guess', 'q_left', 'q_match_a', 'q_match_b', 'q_verify', 'q_acc'],
      inputAlphabet: ['a', 'b'],
      tapeAlphabet: ['a', 'b', 'X', 'B'],
      startState: 'q_guess',
      blank: 'B',
      acceptStates: ['q_acc'],
      presets: [
        { label: 'abba (Acepta)', value: 'abba', expected: 'accepted' },
        { label: 'baab (Acepta)', value: 'baab', expected: 'accepted' },
        { label: 'aba (Rechaza - impar)', value: 'aba', expected: 'rejected' },
        { label: 'abab (Rechaza)', value: 'abab', expected: 'rejected' }
      ],
      transitions: [
        // Bifurcación no determinista sobre 'a'
        { from: 'q_guess', read: ['a'], to: 'q_guess', write: ['a'], move: ['R'], note: '[Rama A] Sigue buscando el centro hacia la derecha.' },
        { from: 'q_guess', read: ['a'], to: 'q_left', write: ['a'], move: ['L'], note: '[Rama B] Adivina que el centro está aquí; valida hacia afuera.' },

        // Bifurcación no determinista sobre 'b'
        { from: 'q_guess', read: ['b'], to: 'q_guess', write: ['b'], move: ['R'], note: '[Rama A] Sigue buscando el centro hacia la derecha.' },
        { from: 'q_guess', read: ['b'], to: 'q_left', write: ['b'], move: ['L'], note: '[Rama B] Adivina que el centro está aquí; valida hacia afuera.' },

        // Búsqueda del siguiente símbolo sin marcar a la izquierda del centro
        { from: 'q_left', read: ['X'], to: 'q_left', write: ['X'], move: ['L'], note: 'Salta X marcadas hacia la izquierda.' },
        { from: 'q_left', read: ['a'], to: 'q_match_a', write: ['X'], move: ['R'], note: 'Marca "a" izquierda como X; busca su espejo "a" a la derecha.' },
        { from: 'q_left', read: ['b'], to: 'q_match_b', write: ['X'], move: ['R'], note: 'Marca "b" izquierda como X; busca su espejo "b" a la derecha.' },
        { from: 'q_left', read: ['B'], to: 'q_verify', write: ['B'], move: ['R'], note: 'Lado izquierdo terminado; verifica que el lado derecho solo tenga X.' },

        // Emparejar espejo a la derecha
        { from: 'q_match_a', read: ['X'], to: 'q_match_a', write: ['X'], move: ['R'], note: 'Cruza X hacia la derecha buscando "a".' },
        { from: 'q_match_a', read: ['a'], to: 'q_left', write: ['X'], move: ['L'], note: 'Emparejó "a" espejo; regresa a la izquierda.' },

        { from: 'q_match_b', read: ['X'], to: 'q_match_b', write: ['X'], move: ['R'], note: 'Cruza X hacia la derecha buscando "b".' },
        { from: 'q_match_b', read: ['b'], to: 'q_left', write: ['X'], move: ['L'], note: 'Emparejó "b" espejo; regresa a la izquierda.' },

        // Barrido de verificación final
        { from: 'q_verify', read: ['X'], to: 'q_verify', write: ['X'], move: ['R'], note: 'Confirma que solo quedan marcas X.' },
        { from: 'q_verify', read: ['B'], to: 'q_acc', write: ['B'], move: ['S'], note: 'Toda la cadena fue emparejada simétricamente: acepta.' }
      ]
    },

    {
      id: 'mtnd-2',
      name: 'Multicinta No Determinista',
      shortTag: 'MTND · 2 cintas',
      tapeCount: 2,
      nondeterministic: true,
      languageNotation: 'L = { w w | w ∈ {a, b}⁺ } (Cadenas duplicadas)',
      summary: 'Combina 2 cintas y no determinismo para reconocer copias exactas (lenguaje sensible al contexto, no libre de contexto).',
      strategy: 'Mientras copia la primera mitad w a la cinta 2, en cada símbolo se BIFURCA: una rama sigue copiando y la otra adivina que acaba de terminar la primera mitad, rebobina la cinta 2 al inicio y compara ambas cintas en paralelo hacia la derecha.',
      states: ['q_copy', 'q_rewind', 'q_cmp', 'q_acc'],
      inputAlphabet: ['a', 'b'],
      tapeAlphabet: ['a', 'b', 'B'],
      startState: 'q_copy',
      blank: 'B',
      acceptStates: ['q_acc'],
      presets: [
        { label: 'abab (Acepta)', value: 'abab', expected: 'accepted' },
        { label: 'aabaab (Acepta)', value: 'aabaab', expected: 'accepted' },
        { label: 'abba (Rechaza)', value: 'abba', expected: 'rejected' },
        { label: 'aba (Rechaza)', value: 'aba', expected: 'rejected' }
      ],
      transitions: [
        // Bifurcación al copiar 'a'
        { from: 'q_copy', read: ['a', 'B'], to: 'q_copy', write: ['a', 'a'], move: ['R', 'R'], note: '[Rama A] Copia "a" y asume que sigue en la primera mitad.' },
        { from: 'q_copy', read: ['a', 'B'], to: 'q_rewind', write: ['a', 'a'], move: ['R', 'S'], note: '[Rama B] Copia "a" y adivina que aquí termina la primera mitad.' },

        // Bifurcación al copiar 'b'
        { from: 'q_copy', read: ['b', 'B'], to: 'q_copy', write: ['b', 'b'], move: ['R', 'R'], note: '[Rama A] Copia "b" y asume que sigue en la primera mitad.' },
        { from: 'q_copy', read: ['b', 'B'], to: 'q_rewind', write: ['b', 'b'], move: ['R', 'S'], note: '[Rama B] Copia "b" y adivina que aquí termina la primera mitad.' },

        // Rebobinar cinta 2 al inicio (solo si aún quedan símbolos por leer en cinta 1)
        { from: 'q_rewind', read: ['a', 'a'], to: 'q_rewind', write: ['a', 'a'], move: ['S', 'L'], note: 'Cinta 1 espera (S); rebobina cinta 2 al inicio.' },
        { from: 'q_rewind', read: ['a', 'b'], to: 'q_rewind', write: ['a', 'b'], move: ['S', 'L'], note: 'Cinta 1 espera (S); rebobina cinta 2 al inicio.' },
        { from: 'q_rewind', read: ['b', 'a'], to: 'q_rewind', write: ['b', 'a'], move: ['S', 'L'], note: 'Cinta 1 espera (S); rebobina cinta 2 al inicio.' },
        { from: 'q_rewind', read: ['b', 'b'], to: 'q_rewind', write: ['b', 'b'], move: ['S', 'L'], note: 'Cinta 1 espera (S); rebobina cinta 2 al inicio.' },
        { from: 'q_rewind', read: ['a', 'B'], to: 'q_cmp', write: ['a', 'B'], move: ['S', 'R'], note: 'Cinta 2 en inicio; pasa a comparar en paralelo.' },
        { from: 'q_rewind', read: ['b', 'B'], to: 'q_cmp', write: ['b', 'B'], move: ['S', 'R'], note: 'Cinta 2 en inicio; pasa a comparar en paralelo.' },

        // Comparar segunda mitad (cinta 1) contra primera mitad (cinta 2)
        { from: 'q_cmp', read: ['a', 'a'], to: 'q_cmp', write: ['a', 'a'], move: ['R', 'R'], note: 'Coincide "a" en ambas cintas.' },
        { from: 'q_cmp', read: ['b', 'b'], to: 'q_cmp', write: ['b', 'b'], move: ['R', 'R'], note: 'Coincide "b" en ambas cintas.' },
        { from: 'q_cmp', read: ['B', 'B'], to: 'q_acc', write: ['B', 'B'], move: ['S', 'S'], note: 'Ambas mitades terminaron igual: acepta.' }
      ]
    }
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EXAMPLES };
  } else {
    root.TMExamples = EXAMPLES;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
