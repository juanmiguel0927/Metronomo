/* ==========================================================================
   METRÓNOMO PRO — app.js
   Motor Web Audio + Voz Formante Solkattu + Staff 4/fila + Vista Dual
   Polirritmia Independiente + Rutinas de Estudio + Progreso + PWA
   Desarrollado por Juan Miguel Ríos Redondo
   ========================================================================== */

(() => {
    'use strict';

    const STORAGE_KEY = 'jmrr_metronome_v19';
    const LEGACY_STORAGE_KEY = 'jmrr_metronome_v18';
    const PRESETS_KEY = 'jmrr_metronome_presets_v1';
    const PROGRESS_KEY = 'jmrr_metronome_progress_v1';
    const BEATS_PER_ROW = 4;

    // =========================================================================
    // 1. DICCIONARIO SOLKATTU / KONNAKOL Y PARÁMETROS VOCALES (FORMANTES)
    // =========================================================================
    const KONNAKOL_DICT = {
        1: [['Ta']],
        2: [['Ta', 'Ka'], ['Ta', 'Ke']],
        3: [['Ta', 'Ki', 'Da'], ['Ta', 'Ki', 'Te']],
        4: [['Ta', 'Ke', 'Di', 'Mi'], ['Ta', 'Ka', 'Jha', 'Nu']],
        5: [
            ['Ta', 'Di', 'Ghi', 'Na', 'Ton'],
            ['Ta', 'Ka', 'Ta', 'Ki', 'Da'],
            ['Ta', 'Ki', 'Da', 'Ta', 'Ka']
        ],
        6: [
            ['Ta', 'Ki', 'Ta', 'Ta', 'Ki', 'Ta'],
            ['Ta', 'Ke', 'Di', 'Mi', 'Ta', 'Ka'],
            ['Ta', 'Di', 'Ghi', 'Na', 'Ton', 'Ta']
        ],
        7: [
            ['Ta', 'Ki', 'Da', 'Ta', 'Ke', 'Di', 'Mi'],
            ['Ta', 'Ke', 'Di', 'Mi', 'Ta', 'Ki', 'Da'],
            ['Ta', 'Di', 'Ghi', 'Na', 'Ton', 'Ta', 'Ka']
        ],
        8: [['Ta', 'Ke', 'Di', 'Mi', 'Ta', 'Ka', 'Jha', 'Nu']],
        9: [
            ['Ta', 'Ke', 'Di', 'Mi', 'Ta', 'Di', 'Ghi', 'Na', 'Ton'],
            ['Ta', 'Di', 'Ghi', 'Na', 'Ton', 'Ta', 'Ke', 'Di', 'Mi'],
            ['Ta', 'Ki', 'Da', 'Ta', 'Ki', 'Da', 'Ta', 'Ki', 'Da']
        ]
    };

    // Formantes vocálicos F1/F2/F3 + coarticulación consonántica (100% Web Audio natural)
    const SYLLABLE_FORMANTS = {
        Ta:  { f1: 730, f2: 1180, f3: 2550, f2Start: 1750, consType: 'plosive', consFreq: 3800, consGain: 0.34, nasal: false },
        Ka:  { f1: 720, f2: 1120, f3: 2480, f2Start: 1950, consType: 'plosive', consFreq: 2300, consGain: 0.38, nasal: false },
        Ke:  { f1: 500, f2: 1860, f3: 2620, f2Start: 2250, consType: 'plosive', consFreq: 2600, consGain: 0.35, nasal: false },
        Ki:  { f1: 290, f2: 2260, f3: 2950, f2Start: 2600, consType: 'plosive', consFreq: 3000, consGain: 0.34, nasal: false },
        Da:  { f1: 710, f2: 1160, f3: 2520, f2Start: 1700, consType: 'voiced',  consFreq: 1600, consGain: 0.22, nasal: false },
        Di:  { f1: 300, f2: 2220, f3: 2900, f2Start: 1900, consType: 'voiced',  consFreq: 1800, consGain: 0.22, nasal: false },
        Mi:  { f1: 295, f2: 2180, f3: 2850, f2Start: 1100, consType: 'nasal',   consFreq: 900,  consGain: 0.10, nasal: true  },
        Ghi: { f1: 315, f2: 2150, f3: 2820, f2Start: 2450, consType: 'voiced',  consFreq: 1500, consGain: 0.25, nasal: false },
        Na:  { f1: 690, f2: 1240, f3: 2540, f2Start: 1650, consType: 'nasal',   consFreq: 1200, consGain: 0.12, nasal: true  },
        Ton: { f1: 430, f2: 860,  f3: 2420, f2Start: 1600, consType: 'plosive', consFreq: 3200, consGain: 0.32, nasal: true  },
        Jha: { f1: 720, f2: 1200, f3: 2560, f2Start: 2100, consType: 'fricative', consFreq: 3400, consGain: 0.36, nasal: false },
        Nu:  { f1: 320, f2: 820,  f3: 2380, f2Start: 1550, consType: 'nasal',   consFreq: 1100, consGain: 0.12, nasal: true  },
        Te:  { f1: 490, f2: 1880, f3: 2640, f2Start: 1750, consType: 'plosive', consFreq: 3900, consGain: 0.34, nasal: false }
    };

    // =========================================================================
    // 2. HELPERS PARA CONSTRUIR COMPASES Y PATRONES
    // =========================================================================
    function createBeat(base = 1, subDivs = null, states = null) {
        const subs = subDivs ? [...subDivs] : Array(base).fill(1);
        const total = subs.reduce((a, b) => a + b, 0);
        const st = states
            ? [...states]
            : Array(total).fill(1).map((_, i) => (i === 0 ? 2 : 1));
        return { base, subDivs: subs, states: st, syllableVariants: {} };
    }

    function createSimpleBeat(subCount, states = null) {
        return createBeat(1, [subCount], states);
    }

    function buildCycleBeats(numBeats, gati, jathi) {
        const beats = [];
        let globalIdx = 0;
        for (let b = 0; b < numBeats; b++) {
            const states = [];
            for (let s = 0; s < gati; s++) {
                states.push(globalIdx % jathi === 0 ? 2 : 1);
                globalIdx++;
            }
            beats.push(createSimpleBeat(gati, states));
        }
        return beats;
    }

    function buildGroupedBar(numBeats, gati, groups) {
        const flatStates = [];
        groups.forEach((len) => {
            for (let i = 0; i < len; i++) {
                flatStates.push(i === 0 ? 2 : 1);
            }
        });
        const beats = [];
        let cursor = 0;
        for (let b = 0; b < numBeats; b++) {
            const st = [];
            for (let s = 0; s < gati; s++) {
                st.push(flatStates[cursor] !== undefined ? flatStates[cursor] : 1);
                cursor++;
            }
            beats.push(createSimpleBeat(gati, st));
        }
        return beats;
    }

    function buildPulseTrack(numBeats, accentIndices = [0]) {
        const set = new Set(accentIndices);
        return Array.from({ length: numBeats }, (_, i) =>
            createSimpleBeat(1, [set.has(i) ? 2 : 1])
        );
    }

    // =========================================================================
    // 3. CURRÍCULO PREDETERMINADO EXTENSO (43 EJERCICIOS · 7 NIVELES)
    // =========================================================================
    const TRAINING_CURRICULUM = [
        // --- NIVEL 1: GATIS Y GATI BHEDAM (6) ---
        {
            id: 'gati-ladder',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Escalera de Gatis (3-4-5-6-7)',
            source: 'Subdivisiones Fundamentales',
            bpm: 45,
            beatsPerBar: 5,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 5,
            desc: 'Recorre las 5 subdivisiones fundamentales (Tisra 3, Chatusra 4, Khanda 5, Tisra doble 6 y Misra 7) manteniendo el pulso constante.',
            method: '1) Recita en voz alta el Solkattu con pulso en la mano (Vilamba Laya 40-46 BPM). 2) Evita acelerar en 5 y 7; siente el cambio exacto en el pulso. 3) Activa el Entrenador de Silencios (3 activos / 1 mudo).',
            buildA: () => [3, 4, 5, 6, 7].map((g) => createSimpleBeat(g)),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'gati-full-sankeerna',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Escalera Completa hasta Sankeerna (2-3-4-5-6-7-8-9)',
            source: 'Subdivisiones Fundamentales',
            bpm: 40,
            beatsPerBar: 8,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 8,
            desc: 'Barrido integral desde 2 hasta 9 matras por pulso en dos sistemas de 4 tiempos, culminando en Sankeerna (9).',
            method: '1) Mantén Vilamba Laya (38-42 BPM). 2) En 9 (Sankeerna) prueba las variantes clicando en la sílaba: 4+5, 5+4 o 3+3+3. 3) Asegúrate de que el paso de 7 a 8 y de 8 a 9 no desplace el pulso.',
            buildA: () => [2, 3, 4, 5, 6, 7, 8, 9].map((g) => createSimpleBeat(g)),
            buildB: () => buildPulseTrack(8)
        },
        {
            id: 'gati-alt',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Alternancia Tisra–Chatusra–Khanda–Misra (3-4-5-7)',
            source: 'Cambio de Subdivisión (Gati Bhedam)',
            bpm: 48,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Salto directo entre 3, 4, 5 y 7 notas por pulso sin paso intermedio por el 6. Desarrolla el cambio instantáneo de Gati.',
            method: '1) Canta Ta-Ki-Da | Ta-Ke-Di-Mi | Ta-Di-Ghi-Na-Ton | Ta-Ki-Da-Ta-Ke-Di-Mi. 2) Usa el Acelerador (+4 BPM cada 4 compases hasta 68 BPM).',
            buildA: () => [3, 4, 5, 7].map((g) => createSimpleBeat(g)),
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'gati-odd-even',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Contraste Par / Impar (4-5-4-7-4-9)',
            source: 'Calibración de Gati',
            bpm: 42,
            beatsPerBar: 6,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 6,
            desc: 'Usa Chatusra (4) como ancla estable entre cada subdivisión impar (5, 7 y 9) para calibrar la precisión de cada Gati.',
            method: '1) Siente el retorno a 4 como un punto de control exacto. 2) Si 5 o 7 se arrastran, lo notarás inmediatamente al volver a las semicorcheas.',
            buildA: () => [4, 5, 4, 7, 4, 9].map((g) => createSimpleBeat(g)),
            buildB: () => buildPulseTrack(6)
        },
        {
            id: 'gati-sankeerna-forms',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Sankeerna (9) en 3+3+3, 4+5 y 5+4',
            source: 'Estudio de Novillos',
            bpm: 40,
            beatsPerBar: 3,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 3,
            desc: 'Estudio profundo del novillo (Sankeerna Gati) explorando sus tres articulaciones internas principales sin cambiar la velocidad de las 9 matras.',
            method: '1) T1: 3+3+3 (tresillo de tresillos). 2) T2: 4+5 (Ta-Ke-Di-Mi Ta-Di-Ghi-Na-Ton). 3) T3: 5+4 (Ta-Di-Ghi-Na-Ton Ta-Ke-Di-Mi).',
            buildA: () => [
                createSimpleBeat(9, [2, 1, 1, 2, 1, 1, 2, 1, 1]),
                createSimpleBeat(9, [2, 1, 1, 1, 2, 1, 1, 1, 1]),
                createSimpleBeat(9, [2, 1, 1, 1, 1, 2, 1, 1, 1])
            ],
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'gati-tisra-double',
            level: 1,
            levelLabel: 'Nivel 1 · Gatis',
            title: 'Tisra Simple vs Tisra Doble (3-6-3-6)',
            source: 'Velocidades en Flujo Ternario',
            bpm: 56,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Alterna tresillos (3) y seisillos (6) para dominar la duplicación exacta dentro del flujo ternario.',
            method: '1) Canta Ta-Ki-Da en 3 y Ta-Ki-Ta-Ta-Ki-Ta en 6. 2) Mantén el acento ligero en la 4ª nota del seisillo.',
            buildA: () => [
                createSimpleBeat(3),
                createSimpleBeat(6, [2, 1, 1, 2, 1, 1]),
                createSimpleBeat(3),
                createSimpleBeat(6, [2, 1, 1, 2, 1, 1])
            ],
            buildB: () => buildPulseTrack(4)
        },

        // --- NIVEL 2: PARTICIONES Y CÉLULAS (6) ---
        {
            id: 'part-chatusra',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Particiones en Chatusra (4): 1+3, 2+2, 3+1, Síncopa',
            source: 'Células Aditivas en 4',
            bpm: 64,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Células fundamentales en semicorcheas usando ligaduras (morado) para interiorizar la subdivisión silenciosa.',
            method: '1) Siente las 4 semicorcheas continuas. 2) Canta los ataques: T1 (1+3), T2 (2+2), T3 (3+1), T4 (1+2+1 síncopa).',
            buildA: () => [
                createSimpleBeat(4, [2, 2, 3, 3]),
                createSimpleBeat(4, [2, 3, 2, 3]),
                createSimpleBeat(4, [2, 3, 3, 2]),
                createSimpleBeat(4, [2, 2, 3, 2])
            ],
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'part-khanda',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Particiones en Khanda (5): 1-1-1-1-1, 3+2, 2+3, 2+1+2',
            source: 'Células Aditivas en 5',
            bpm: 52,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Explora las agrupaciones internas del quintillo usando ligaduras para escuchar los acentos estructurales sin perder la rejilla de 5.',
            method: '1) Escucha la subdivisión de 5 constante en tu mente mientras las ligaduras dibujan 3+2, 2+3 y 2+1+2. 2) Palmea el pulso y canta solo los ataques.',
            buildA: () => [
                createSimpleBeat(5, [2, 1, 1, 1, 1]),
                createSimpleBeat(5, [2, 3, 3, 2, 3]),
                createSimpleBeat(5, [2, 3, 2, 3, 3]),
                createSimpleBeat(5, [2, 3, 2, 2, 3])
            ],
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'part-khanda-perm',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Permutaciones de 1 Nota en Khanda (5)',
            source: 'Desplazamiento de Acentos',
            bpm: 54,
            beatsPerBar: 5,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 5,
            desc: 'Desplaza un único acento a través de las 5 posiciones del quintillo (posiciones 1, 2, 3, 4 y 5).',
            method: '1) Mantén las 5 notas suaves y dispara el acento en la posición marcada en rojo. 2) Excelente para independencia y precisión de ataque.',
            buildA: () => [0, 1, 2, 3, 4].map((pos) =>
                createSimpleBeat(5, [0, 1, 2, 3, 4].map((i) => (i === pos ? 2 : 1)))
            ),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'part-misra',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Particiones en Misra (7): 3+4, 4+3, 2+2+3, 3+2+2',
            source: 'Células Aditivas en 7',
            bpm: 46,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Domina las 4 articulaciones clásicas del septillo (Misra Gati) mediante ligaduras internas.',
            method: '1) Mantén la rejilla mental de 7 matras por pulso. 2) Canta la frase de 7 y acentúa únicamente el inicio de cada célula. 3) Aplica Silencio 1 compás de cada 4.',
            buildA: () => [
                createSimpleBeat(7, [2, 3, 3, 2, 3, 3, 3]),
                createSimpleBeat(7, [2, 3, 3, 3, 2, 3, 3]),
                createSimpleBeat(7, [2, 3, 2, 3, 2, 3, 3]),
                createSimpleBeat(7, [2, 3, 3, 2, 3, 2, 3])
            ],
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'part-misra-perm',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Permutaciones de 1 Nota en Misra (7)',
            source: 'Desplazamiento en Septillos',
            bpm: 44,
            beatsPerBar: 7,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 7,
            desc: 'Desplaza un acento solitario por las 7 posiciones del septillo a lo largo de 7 pulsos.',
            method: '1) Observa el cursor para anticipar la posición desplazada. 2) Practica primero en voz alta y luego con palmas o instrumento.',
            buildA: () => [0, 1, 2, 3, 4, 5, 6].map((pos) =>
                createSimpleBeat(7, [0, 1, 2, 3, 4, 5, 6].map((i) => (i === pos ? 2 : 1)))
            ),
            buildB: () => buildPulseTrack(7)
        },
        {
            id: 'part-sankeerna',
            level: 2,
            levelLabel: 'Nivel 2 · Particiones',
            title: 'Particiones en Sankeerna (9): 4+5, 5+4, 2+3+4, 2+2+2+3',
            source: 'Células Aditivas en 9',
            bpm: 38,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Cuatro formas asimétricas de esculpir el novillo con ligaduras sobre un pulso muy lento.',
            method: '1) Estudia en Vilamba Laya (36-42 BPM). 2) Canta cada bloque sintiendo su peso relativo dentro del pulso de 9.',
            buildA: () => [
                createSimpleBeat(9, [2, 3, 3, 3, 2, 3, 3, 3, 3]),
                createSimpleBeat(9, [2, 3, 3, 3, 3, 2, 3, 3, 3]),
                createSimpleBeat(9, [2, 3, 2, 3, 3, 2, 3, 3, 3]),
                createSimpleBeat(9, [2, 3, 2, 3, 2, 3, 2, 3, 3])
            ],
            buildB: () => buildPulseTrack(4)
        },

        // --- NIVEL 3: CICLOS POLIRRÍTMICOS / GATI-JATHI (8) ---
        {
            id: 'poly-3-2',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 3:2 — Hemiola (Tisra / Binario)',
            source: 'Polirritmia Esencial',
            bpm: 60,
            beatsPerBar: 2,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: 'La hemiola clásica: 3 pulsos equidistantes sobre 2 tiempos (6 matras agrupadas de 2 en 2: Ta-Ka × 3).',
            method: '1) Activa Vista Dual para ver ambas capas alineadas. 2) Siente Pista A (2T) con el pie y Pista B (3T) con la voz (Ta-Ka × 3).',
            buildA: () => buildCycleBeats(2, 3, 2),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'poly-2-3',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 2:3 — Binario sobre Ternario',
            source: 'Polirritmia Esencial',
            bpm: 66,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 2,
            desc: '2 pulsos largos flotando sobre un compás de 3 tiempos (6 matras agrupadas de 3 en 3: Ta-Ki-Da × 2).',
            method: '1) Marca 3 tiempos con la mano y canta Ta-Ki-Da dos veces exactas. 2) Baja el volumen de Pista B para generar tú el 2:3.',
            buildA: () => buildCycleBeats(3, 2, 3),
            buildB: () => buildPulseTrack(2)
        },
        {
            id: 'poly-3-4',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 3:4 — Tisra Gati / Chatusra Jathi',
            source: 'Polirritmia Aplicada',
            bpm: 50,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: '4 pulsos en tresillo (12 matras) agrupados de 4 en 4 (Ta-Ke-Di-Mi × 3). La Pista B marca el contrapulso real de 3 sobre 4.',
            method: 'Regla clave: canta el Solkattu del JATHI (Ta-Ke-Di-Mi × 3), NO el del tresillo. 1) Escucha A+B con Vista Dual. 2) Baja Pista B y sostén el 3:4 solo.',
            buildA: () => buildCycleBeats(4, 3, 4),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'poly-4-3',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 4:3 — Chatusra Gati / Tisra Jathi',
            source: 'Polirritmia Aplicada',
            bpm: 54,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: '3 pulsos en semicorcheas (12 matras) agrupados de 3 en 3 (Ta-Ki-Da × 4). Crea una nueva velocidad 4:3.',
            method: '1) Marca el Tala de 3 tiempos con la mano y canta Ta-Ki-Da × 4. 2) Cuando los 4 ataques se sientan estables, sube el BPM gradualmente.',
            buildA: () => buildCycleBeats(3, 4, 3),
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'poly-5-3',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 5:3 — Khanda Gati / Tisra Jathi',
            source: 'Polirritmia Aplicada',
            bpm: 48,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 5,
            desc: '3 pulsos en quintillos (15 matras) agrupados de 3 en 3 (Ta-Ki-Da × 5). Polirritmo exacto 5:3.',
            method: '1) Interioriza el quintillo sobre 3 pulsos. 2) Cambia el Solkattu a Ta-Ki-Da × 5 sin alterar la velocidad de las matras.',
            buildA: () => buildCycleBeats(3, 5, 3),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'poly-5-4',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 5:4 — Khanda Gati / Chatusra Jathi',
            source: 'Polirritmia Aplicada',
            bpm: 46,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 5,
            desc: '4 pulsos en quintillos (20 matras) agrupados de 4 en 4 (Ta-Ke-Di-Mi × 5). Polirritmo 5 contra 4.',
            method: '1) Canta Ta-Ke-Di-Mi × 5 sobre 4 tiempos. 2) Observa en Vista Dual cómo cada "Ta" cae 1 matra antes del siguiente pulso. 3) Practica en Vilamba Laya (42-48 BPM).',
            buildA: () => buildCycleBeats(4, 5, 4),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'poly-7-3',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 7:3 — Misra Gati / Tisra Jathi',
            source: 'Polirritmia Avanzada',
            bpm: 44,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 7,
            desc: '3 pulsos en septillos (21 matras) agrupados de 3 en 3 (Ta-Ki-Da × 7). Polirritmo 7 contra 3.',
            method: '1) Canta Ta-Ki-Da siete veces exactas manteniendo los 3 tiempos de Pista A. 2) Usa Pista B (7 pulsos) para calibrar la equidistancia.',
            buildA: () => buildCycleBeats(3, 7, 3),
            buildB: () => buildPulseTrack(7)
        },
        {
            id: 'poly-7-4',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia',
            title: 'Ciclo 7:4 — Misra Gati / Chatusra Jathi',
            source: 'Polirritmia Avanzada',
            bpm: 42,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 7,
            desc: '4 pulsos en septillos (28 matras) agrupados de 4 en 4 (Ta-Ke-Di-Mi × 7). Polirritmo avanzado 7 contra 4.',
            method: '1) Comienza a 40-44 BPM. 2) Canta Ta-Ke-Di-Mi siete veces manteniendo los 4 pulsos en la mano. 3) Silencia Pista B gradualmente.',
            buildA: () => buildCycleBeats(4, 7, 4),
            buildB: () => buildPulseTrack(7)
        },

        // --- NIVEL 4: POLIPULSOS VERTICALES / DÚOS (5) ---
        {
            id: 'duo-5-3-2',
            level: 4,
            levelLabel: 'Nivel 4 · Polipulsos',
            title: 'Polipulso Vertical 5:3:2 (3:2 vs 5:2)',
            source: 'Superposición de Velocidades',
            bpm: 48,
            beatsPerBar: 2,
            trackBEnabled: true,
            trackBMode: 'sync',
            trackBBeats: 2,
            desc: 'Sobre 2 pulsos: Pista A ejecuta 3:2 (Tisra Jathi 2) y Pista B ejecuta 5:2 (Khanda Jathi 2).',
            method: '1) Activa Vista Dual y alterna tu foco auditivo entre los 3 acentos de A y los 5 acentos de B sobre el mismo pulso de 2 tiempos.',
            buildA: () => buildCycleBeats(2, 3, 2),
            buildB: () => buildCycleBeats(2, 5, 2)
        },
        {
            id: 'duo-4-5-3',
            level: 4,
            levelLabel: 'Nivel 4 · Polipulsos',
            title: 'Polipulso Vertical 5:4:3 (4:3 vs 5:3)',
            source: 'Superposición de Velocidades',
            bpm: 46,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'sync',
            trackBBeats: 3,
            desc: 'Dos velocidades simultáneas en 3 pulsos: Pista A toca 4:3 (Chatusra Jathi 3) y Pista B toca 5:3 (Khanda Jathi 3).',
            method: '1) Escucha A sola (Ta-Ki-Da × 4). 2) Escucha B sola (Ta-Ki-Da × 5). 3) Mezcla ambas y cambia de una a otra mentalmente sin perder el 3.',
            buildA: () => buildCycleBeats(3, 4, 3),
            buildB: () => buildCycleBeats(3, 5, 3)
        },
        {
            id: 'duo-3-5-4',
            level: 4,
            levelLabel: 'Nivel 4 · Polipulsos',
            title: 'Polipulso Vertical 5:3:4 (3:4 vs 5:4)',
            source: 'Superposición de Velocidades',
            bpm: 46,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Pista A ejecuta 3:4 (Tisra Jathi 4) y Pista B ejecuta 5:4 (Khanda Jathi 4) sobre 4 pulsos.',
            method: '1) Canta la línea de Pista A mientras escuchas Pista B, y luego invierte los roles.',
            buildA: () => buildCycleBeats(4, 3, 4),
            buildB: () => buildCycleBeats(4, 5, 4)
        },
        {
            id: 'duo-7-4-3',
            level: 4,
            levelLabel: 'Nivel 4 · Polipulsos',
            title: 'Polipulso Vertical 7:4:3 (4:3 vs 7:3)',
            source: 'Polipulsos Avanzados',
            bpm: 42,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'sync',
            trackBBeats: 3,
            desc: 'Superposición avanzada sobre 3 pulsos: Pista A en 4:3 y Pista B en 7:3.',
            method: '1) Mantén Vilamba Laya (40-44 BPM). 2) Usa el mezclador para enfatizar primero A y luego B.',
            buildA: () => buildCycleBeats(3, 4, 3),
            buildB: () => buildCycleBeats(3, 7, 3)
        },
        {
            id: 'duo-7-5-4',
            level: 4,
            levelLabel: 'Nivel 4 · Polipulsos',
            title: 'Polipulso Vertical 7:5:4 (5:4 vs 7:4)',
            source: 'Polipulsos Avanzados',
            bpm: 40,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Reto maestro: 5 contra 4 (Pista A) simultáneo con 7 contra 4 (Pista B) en un ciclo de 4 tiempos.',
            method: '1) Canta Ta-Ke-Di-Mi × 5 mientras escuchas los 7 ataques de B. 2) Cambia a Ta-Ke-Di-Mi × 7 sobre A.',
            buildA: () => buildCycleBeats(4, 5, 4),
            buildB: () => buildCycleBeats(4, 7, 4)
        },

        // --- NIVEL 5: JATHI BHEDAM Y GRUPOS MIXTOS (6) ---
        {
            id: 'jathi-bhedam',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Jathi Bhedam en Chatusra (9T = 36 matras)',
            source: 'Fraseo Asimétrico',
            bpm: 56,
            beatsPerBar: 9,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 9,
            desc: 'Secuencia asimétrica de 36 semicorcheas: 7 + 4 + 5 + 3 + 3 + 1 + 5 + 2 + 3 + 3 que resuelven exactamente en el Sam (Tiempo 1).',
            method: '1) Canta el Solkattu de cada frase sin perder la subdivisión de 4 por pulso. 2) Lee los sistemas verticales de 4 tiempos siguiendo el cursor.',
            buildA: () => buildGroupedBar(9, 4, [7, 4, 5, 3, 3, 1, 5, 2, 3, 3]),
            buildB: () => buildPulseTrack(9)
        },
        {
            id: 'jathi-bhedam-tisra',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Jathi Bhedam en Tisra (7T = 21 matras)',
            source: 'Fraseo Asimétrico',
            bpm: 60,
            beatsPerBar: 7,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 7,
            desc: 'Fraseo asimétrico 5 + 4 + 3 + 5 + 4 = 21 matras sobre 7 pulsos en tresillo (Tisra Gati).',
            method: '1) Canta: (5) Ta-Di-Ghi-Na-Ton | (4) Ta-Ke-Di-Mi | (3) Ta-Ki-Da | (5) | (4). 2) Siente la resolución magnética en el Sam.',
            buildA: () => buildGroupedBar(7, 3, [5, 4, 3, 5, 4]),
            buildB: () => buildPulseTrack(7)
        },
        {
            id: 'mixed-12345',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Grupos Mixtos Aditivos (1+2+3+4+5)',
            source: 'Agrupaciones Progresivas',
            bpm: 50,
            beatsPerBar: 3,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 3,
            desc: 'Expansión aritmética 1 + 2 + 3 + 4 + 5 = 15 matras distribuidas sobre 3 pulsos en Khanda (quintillos).',
            method: '1) Recita: Ta | Ta-Ka | Ta-Ki-Da | Ta-Ke-Di-Mi | Ta-Di-Ghi-Na-Ton. 2) Disfruta la ilusión de desaceleración dentro de un tempo fijo.',
            buildA: () => buildGroupedBar(3, 5, [1, 2, 3, 4, 5]),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'mixed-pyramid',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Pirámide Rítmica (1+2+3+4+3+2+1)',
            source: 'Yati Simétrico (Mridanga)',
            bpm: 62,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: '1 + 2 + 3 + 4 + 3 + 2 + 1 = 16 semicorcheas exactas en 4 tiempos (expansión y contracción simétrica).',
            method: '1) Siente la simetría perfecta alrededor del grupo de 4 central. 2) Prueba luego a 80-100 BPM con el Acelerador Progresivo.',
            buildA: () => buildGroupedBar(4, 4, [1, 2, 3, 4, 3, 2, 1]),
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'mixed-misra-21',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Grupos Mixtos en Misra (4+5+3+2+7 = 21)',
            source: 'Fraseo en Septillos',
            bpm: 44,
            beatsPerBar: 3,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 3,
            desc: '3 pulsos en septillos (21 matras) articulados en 4 + 5 + 3 + 2 + 7.',
            method: '1) Canta el Solkattu de cada frase cruzando libremente los 3 pulsos de Misra. 2) Mantén el pulso de la mano imperturbable.',
            buildA: () => buildGroupedBar(3, 7, [4, 5, 3, 2, 7]),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'jathi-5-over-4',
            level: 5,
            levelLabel: 'Nivel 5 · Jathi Bhedam',
            title: 'Desplazamiento de 5 sobre Chatusra (5T = 20 matras)',
            source: 'Khanda Jathi en Chatusra',
            bpm: 66,
            beatsPerBar: 5,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: '5 pulsos en semicorcheas (20 matras) agrupados de 5 en 5 (Ta-Di-Ghi-Na-Ton × 4). Cada frase se desplaza 1 semicorchea hacia adelante.',
            method: '1) Canta Ta-Di-Ghi-Na-Ton cuatro veces exactas sobre 5 tiempos. 2) Pista B (4 pulsos) confirma el ciclo 4:5.',
            buildA: () => buildCycleBeats(5, 4, 5),
            buildB: () => buildPulseTrack(4)
        },

        // --- NIVEL 6: ANULOMA-PRATILOMA, NADAI BHEDAM Y CICLOS ANIDADOS (6) ---
        {
            id: 'nadai-4-3-tisra',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Nadai Bhedam: 4:3 subdividido en Tisra (12:3)',
            source: 'Ciclos Anidados',
            bpm: 48,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: 'Pista A marca el marco de 3 pulsos; Pista B crea un nuevo tempo 4:3 donde cada uno de los 4 pulsos se subdivide en 3 (Tisra Nadai).',
            method: '1) Activa Vista Dual y escucha Pista B como un 4/4 en tresillos flotando sobre 3 pulsos de A. 2) Canta Ta-Ki-Da sobre los 4 pulsos de B.',
            buildA: () => buildPulseTrack(3),
            buildB: () => Array.from({ length: 4 }, () => createSimpleBeat(3))
        },
        {
            id: 'wheels-15-2',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Ciclos Anidados: 3:2 → 15:2 (Khanda sobre 3:2)',
            source: 'Ciclos Anidados',
            bpm: 44,
            beatsPerBar: 2,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: 'Pista A marca 2 pulsos; Pista B ejecuta un tresillo macro (3:2) donde cada tiempo se subdivide en 5 (Khanda) = 15 matras sobre 2 pulsos.',
            method: '1) Primero siente el 3:2 entre los acentos de B y los 2 pulsos de A. 2) Luego rellena cada pulso interior con Ta-Di-Ghi-Na-Ton.',
            buildA: () => buildPulseTrack(2),
            buildB: () => Array.from({ length: 3 }, () => createSimpleBeat(5))
        },
        {
            id: 'wheels-20-3',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Ciclos Anidados: 4:3 → 20:3 (Khanda sobre 4:3)',
            source: 'Ciclos Anidados',
            bpm: 40,
            beatsPerBar: 3,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: 'Pista A marca 3 tiempos; Pista B genera un marco 4:3 con quintillos (5) dentro de cada uno de los 4 pulsos.',
            method: '1) Estudia en Vilamba Laya (38-42 BPM). 2) Usa Vista Dual para visualizar ambas capas simultáneamente.',
            buildA: () => buildPulseTrack(3),
            buildB: () => Array.from({ length: 4 }, () => createSimpleBeat(5))
        },
        {
            id: 'anuloma-chatusra',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Anuloma en Chatusra (1ª vs 2ª vs 3ª velocidad: 4-8-12)',
            source: 'Multiplicación de Velocidades',
            bpm: 46,
            beatsPerBar: 6,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 6,
            desc: 'T1-T2 en 4 (semicorcheas), T3-T4 en 8 (2×4 fusas), T5-T6 en 12 (3×4 tresillo de semicorcheas) sin mover el pulso.',
            method: '1) Siente la aceleración proporcional ×1, ×2 y ×3. 2) Mantén relajada la articulación al pasar a 12 notas por pulso.',
            buildA: () => [
                createSimpleBeat(4),
                createSimpleBeat(4),
                createBeat(2, [4, 4], [2, 1, 1, 1, 2, 1, 1, 1]),
                createBeat(2, [4, 4], [2, 1, 1, 1, 2, 1, 1, 1]),
                createBeat(3, [4, 4, 4], [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1]),
                createBeat(3, [4, 4, 4], [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1])
            ],
            buildB: () => buildPulseTrack(6)
        },
        {
            id: 'anuloma-khanda',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Anuloma en Khanda (1ª vs 2ª velocidad: 5 vs 10)',
            source: 'Multiplicación de Velocidades',
            bpm: 42,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Tiempos 1-2 en 1ª velocidad (5 matras/pulso) y tiempos 3-4 en 2ª velocidad (subdivisión anidada 2×5 = 10 matras/pulso).',
            method: '1) Mantén un pulso sereno (40-44 BPM). 2) Pasa de Ta-Di-Ghi-Na-Ton (×1) al doble de velocidad (×2) sin mover el pulso principal.',
            buildA: () => [
                createSimpleBeat(5),
                createSimpleBeat(5),
                createBeat(2, [5, 5], [2, 1, 1, 1, 1, 2, 1, 1, 1, 1]),
                createBeat(2, [5, 5], [2, 1, 1, 1, 1, 2, 1, 1, 1, 1])
            ],
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'pratiloma-6-4',
            level: 6,
            levelLabel: 'Nivel 6 · Nadai Bhedam',
            title: 'Pratiloma 3:4 con Subdivisión Binaria (6:4)',
            source: 'Modulación Métrica',
            bpm: 52,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: 'Pista A mantiene 4 pulsos; Pista B crea un compás de 3 tiempos sobre esos 4 pulsos con 2 notas por tiempo (6:4).',
            method: '1) Escucha la sensación de vals (3/4 con corcheas) flotando sobre un 4/4 firme.',
            buildA: () => buildPulseTrack(4),
            buildB: () => Array.from({ length: 3 }, () => createSimpleBeat(2))
        },

        // --- NIVEL 7: TALAS, YATIS Y MUKTHAYIS (6) ---
        {
            id: 'tala-adi',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Adi Tala (8 tiempos — Laghu 4 + Drutam + Drutam)',
            source: 'Ciclos Métricos (Talas)',
            bpm: 60,
            beatsPerBar: 8,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 8,
            desc: 'El ciclo más usado en la música Karnática (8 tiempos = 4+2+2). Acentos en los Angas principales: tiempos 1 (Sam), 5 y 7.',
            method: 'Kriya (gesto de mano): 1=Palma, 2=Meñique, 3=Anular, 4=Medio, 5=Palma, 6=Giro, 7=Palma, 8=Giro.',
            buildA: () => [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
                createSimpleBeat(4, [i === 0 || i === 4 || i === 6 ? 2 : 1, 1, 1, 1])
            ),
            buildB: () => buildPulseTrack(8, [0, 4, 6])
        },
        {
            id: 'tala-misra-chapu',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Misra Chapu (7 tiempos — 3+2+2)',
            source: 'Talas Asimétricos (Chapu)',
            bpm: 72,
            beatsPerBar: 7,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 7,
            desc: 'Tala asimétrico de 7 tiempos agrupado en 3 + 2 + 2 (acentos en 1, 4 y 6), sentido habitualmente en flujo ternario (Tisra).',
            method: 'Kriya: 1-2-3 (Giro-silencio-silencio o Palma en 1), 4-5 (Palma), 6-7 (Palma). Canta el groove 3+2+2 con ligereza.',
            buildA: () => [0, 1, 2, 3, 4, 5, 6].map((i) =>
                createSimpleBeat(3, [i === 0 || i === 3 || i === 5 ? 2 : 1, 1, 1])
            ),
            buildB: () => buildPulseTrack(7, [0, 3, 5])
        },
        {
            id: 'tala-khanda-chapu',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Khanda Chapu (5 tiempos — 2+1+2)',
            source: 'Talas Asimétricos (Chapu)',
            bpm: 68,
            beatsPerBar: 5,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 5,
            desc: 'Tala asimétrico de 5 tiempos estructurado en 2 + 1 + 2 (acentos en tiempos 1, 3 y 4).',
            method: 'Kriya: 1-2 (Palma), 3 (Palma), 4-5 (Palma). Ideal para interiorizar 5/4 con dirección melódica.',
            buildA: () => [0, 1, 2, 3, 4].map((i) =>
                createSimpleBeat(4, [i === 0 || i === 2 || i === 3 ? 2 : 1, 1, 1, 1])
            ),
            buildB: () => buildPulseTrack(5, [0, 2, 3])
        },
        {
            id: 'tala-rupaka',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Rupaka Tala (6 tiempos — Drutam 2 + Laghu 4)',
            source: 'Ciclos Métricos (Talas)',
            bpm: 64,
            beatsPerBar: 6,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 6,
            desc: 'Tala de 6 tiempos (2 + 4): acento en Tiempo 1 (Sam) y Tiempo 3 (inicio del Laghu de 4).',
            method: 'Kriya: 1=Palma, 2=Giro, 3=Palma, 4=Meñique, 5=Anular, 6=Medio. Muy útil para fraseos en 6/4 o 3/2.',
            buildA: () => [0, 1, 2, 3, 4, 5].map((i) =>
                createSimpleBeat(4, [i === 0 || i === 2 ? 2 : 1, 1, 1, 1])
            ),
            buildB: () => buildPulseTrack(6, [0, 2])
        },
        {
            id: 'yati-srotovaha',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Srotovaha Yati (Expansión 3+5+7 en 5T Tisra)',
            source: 'Formas Geométricas (Yatis)',
            bpm: 56,
            beatsPerBar: 5,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 5,
            desc: 'Forma geométrica "río que se ensancha" (Srotovaha Yati): 3 + 5 + 7 = 15 matras distribuidas sobre 5 tiempos en tresillo.',
            method: '1) Recita: Ta-Ki-Da (3) | Ta-Di-Ghi-Na-Ton (5) | Ta-Ki-Da-Ta-Ke-Di-Mi (7). 2) Aterriza con fuerza en el Tiempo 1.',
            buildA: () => buildGroupedBar(5, 3, [3, 5, 7]),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'cadence-mukthayi',
            level: 7,
            levelLabel: 'Nivel 7 · Talas & Cadencias',
            title: 'Mukthayi / Tihai Clásico (5·pausa·5·pausa·5 en 4T+Sam)',
            source: 'Cadencias Triples (Mukthayi)',
            bpm: 64,
            beatsPerBar: 4,
            trackBEnabled: false,
            trackBMode: 'sync',
            trackBBeats: 4,
            desc: 'Cadencia triple sobre 4 tiempos en Chatusra (16 matras): tres frases de 5 separadas por 1 pausa que resuelven con precisión exacta en el Sam.',
            method: '1) Canta: Ta-Di-Ghi-Na-Ton (pausa) Ta-Di-Ghi-Na-Ton (pausa) Ta-Di-Ghi-Na → ¡TA! en el Tiempo 1 del siguiente compás.',
            buildA: () => [
                createSimpleBeat(4, [2, 1, 1, 1]),
                createSimpleBeat(4, [1, 0, 2, 1]),
                createSimpleBeat(4, [1, 1, 1, 0]),
                createSimpleBeat(4, [2, 1, 1, 1])
            ],
            buildB: () => buildPulseTrack(4)
        }
    ];

    // Compases Tradicionales: Simples, Compuestos y de Amalgama / Aksak
    const METER_PRESETS = {
        '2/4':      { num: 2,  den: 4, beats: 2,  build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1])] },
        '3/4':      { num: 3,  den: 4, beats: 3,  build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1]), createSimpleBeat(2, [1, 1])] },
        '4/4':      { num: 4,  den: 4, beats: 4,  build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1]), createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1])] },
        '2/2':      { num: 2,  den: 2, beats: 2,  build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '3/2':      { num: 3,  den: 2, beats: 3,  build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '4/2':      { num: 4,  den: 2, beats: 4,  build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1]), createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '6/8':      { num: 6,  den: 8, beats: 2,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '9/8':      { num: 9,  den: 8, beats: 3,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '12/8':     { num: 12, den: 8, beats: 4,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1])] },
        '6/4':      { num: 6,  den: 4, beats: 2,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '9/4':      { num: 9,  den: 4, beats: 3,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '12/4':     { num: 12, den: 4, beats: 4,  build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1])] },
        '5/4-32':   { num: 5,  den: 4, beats: 5,  build: () => buildPulseTrack(5, [0, 3]) },
        '5/4-23':   { num: 5,  den: 4, beats: 5,  build: () => buildPulseTrack(5, [0, 2]) },
        '5/8-32':   { num: 5,  den: 8, beats: 5,  build: () => buildPulseTrack(5, [0, 3]) },
        '7/4-43':   { num: 7,  den: 4, beats: 7,  build: () => buildPulseTrack(7, [0, 4]) },
        '7/8-223':  { num: 7,  den: 8, beats: 7,  build: () => buildPulseTrack(7, [0, 2, 4]) },
        '7/8-322':  { num: 7,  den: 8, beats: 7,  build: () => buildPulseTrack(7, [0, 3, 5]) },
        '8/8-332':  { num: 8,  den: 8, beats: 8,  build: () => buildPulseTrack(8, [0, 3, 6]) },
        '9/8-2223': { num: 9,  den: 8, beats: 9,  build: () => buildPulseTrack(9, [0, 2, 4, 6]) },
        '10/8-3322':{ num: 10, den: 8, beats: 10, build: () => buildPulseTrack(10, [0, 3, 6, 8]) },
        '11/8-3332':{ num: 11, den: 8, beats: 11, build: () => buildPulseTrack(11, [0, 3, 6, 9]) },
        '15/8':     { num: 15, den: 8, beats: 5,  build: () => Array.from({ length: 5 }, (_, i) => createSimpleBeat(3, [i === 0 || i === 3 ? 2 : 1, 1, 1])) }
    };

    // Rutinas predeterminadas (Playlist de Estudio)
    const BUILTIN_ROUTINES = [
        {
            id: 'rt-gatis',
            name: 'Rutina Diaria · Gatis y Particiones (4 ejercicios)',
            barsPerItem: 4,
            items: ['gati-ladder', 'gati-alt', 'part-khanda', 'part-misra']
        },
        {
            id: 'rt-poly',
            name: 'Rutina Polirritmia Esencial (3:2 → 3:4 → 4:3 → 5:4)',
            barsPerItem: 6,
            items: ['poly-3-2', 'poly-3-4', 'poly-4-3', 'poly-5-4']
        },
        {
            id: 'rt-asymmetric',
            name: 'Rutina Fraseo Asimétrico & Cadencias',
            barsPerItem: 4,
            items: ['mixed-12345', 'mixed-pyramid', 'jathi-bhedam-tisra', 'cadence-mukthayi']
        },
        {
            id: 'rt-talas',
            name: 'Rutina Talas y Ciclos Anidados',
            barsPerItem: 4,
            items: ['tala-adi', 'tala-misra-chapu', 'tala-khanda-chapu', 'nadai-4-3-tisra']
        }
    ];

    let dynamicLesson = null;

    // =========================================================================
    // 4. ESTADO GLOBAL, PROGRESO Y RUTINA ACTIVA
    // =========================================================================
    let state = {
        beatsPerBar: 4,
        selectedMeter: '4/4',
        timeSigNum: 4,
        timeSigDen: 4,
        abbrTimeSig: false,
        trackBEnabled: false,
        trackBMode: 'sync', // 'sync' | 'polymeter' | 'poly'
        trackBBeats: 3,
        activeTrack: 'A',
        dualView: false,
        selectedBeatIndex: 0,
        tracks: {
            A: Array.from({ length: 4 }, () => createBeat(1)),
            B: Array.from({ length: 4 }, () => createBeat(1))
        },
        currentBPM: 60,
        isFocusMode: false,
        isLocked: false,
        isDarkMode: false,
        volA: 1.0,
        volB: 0.85,
        volPulse: 0.5,
        soundTimbre: 'woodblock', // woodblock | clave | rimshot | cowbell | hihat | digital | solkattu
        solkattuVoiceOn: false,
        pitchDiff: true,
        flashOn: false,
        vibrateOn: false,
        silenceOn: false,
        silencePlayBars: 3,
        silenceMuteBars: 1,
        silenceRandomMode: false,
        speedTrainerOn: false,
        speedStepBPM: 4,
        speedEveryBars: 4,
        speedTargetBPM: 100,
        cursorEnabled: true,
        activeLessonId: null
    };

    let progress = {
        mastered: {},
        maxBpm: {},
        totalMinutes: 0,
        todayMinutes: 0,
        todayDate: new Date().toISOString().slice(0, 10)
    };

    // Estado de Rutina Activa (Playlist)
    let activeRoutine = null; // { name, items: string[], barsPerItem: number, currentIndex: number, barsInCurrent: number }
    let customRoutineQueue = ['gati-ladder', 'poly-3-4', 'jathi-bhedam'];

    let clipboardBeat = null;
    let currentCurriculumFilter = 'all';
    const svgNoteCoords = new Map(); // key: `${trackKey}-${bIdx}-${gIdx}` -> { x, yTop, yBot, row, totalRows }
    let cachedSolkattuA = new Map();
    let cachedSolkattuB = new Map();

    // Audio & Scheduling Runtime
    let audioCtx = null;
    let sessionGain = null;
    let noiseBuffer = null;
    let glottalWave = null;
    let timerWorker = null;
    let wakeLockSentinel = null;
    let practiceTimerId = null;

    let isPlaying = false;
    let currentBeatA = 0;
    let currentBeatB = 0;
    let totalBeatCount = 0;
    let nextBeatTimeA = 0.0;
    let barCounter = 0;
    let currentBarMuted = false;

    const LOOKAHEAD_SEC = 0.1;
    const pendingVisualTimeouts = new Set();

    // Tap Tempo
    let tapTimes = [];
    const MAX_TAPS = 4;

    // =========================================================================
    // 5. PERSISTENCIA (Estado, Presets y Progreso)
    // =========================================================================
    function clamp(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }

    function gcd(a, b) {
        let x = Math.abs(a);
        let y = Math.abs(b);
        while (y) {
            const t = y;
            y = x % y;
            x = t;
        }
        return x || 1;
    }

    function getPolymeterSyncInfo() {
        const a = state.beatsPerBar;
        const b = state.trackBBeats;
        const lcmBeats = (a * b) / gcd(a, b);
        return {
            a,
            b,
            lcmBeats,
            barsA: lcmBeats / a,
            barsB: lcmBeats / b
        };
    }

    function getPolyrhythmBpmInfo() {
        const a = state.beatsPerBar;
        const b = state.trackBBeats;
        const bpmA = state.currentBPM;
        const rawBpmB = bpmA * (b / a);
        const bpmBStr = Math.abs(rawBpmB - Math.round(rawBpmB)) < 0.05
            ? String(Math.round(rawBpmB))
            : rawBpmB.toFixed(1);
        return { a, b, bpmA, bpmB: rawBpmB, bpmBStr };
    }

    function ensureTrackLengths() {
        const lenA = state.beatsPerBar;
        const lenB = state.trackBMode !== 'sync' ? state.trackBBeats : state.beatsPerBar;

        while (state.tracks.A.length < lenA) state.tracks.A.push(createBeat(1));
        if (state.tracks.A.length > lenA) state.tracks.A.length = lenA;

        while (state.tracks.B.length < lenB) state.tracks.B.push(createBeat(1));
        if (state.tracks.B.length > lenB) state.tracks.B.length = lenB;

        const maxIdx = getActiveTrackBeats().length - 1;
        if (state.selectedBeatIndex > maxIdx) state.selectedBeatIndex = Math.max(0, maxIdx);
    }

    function getActiveTrackBeats() {
        return state.tracks[state.activeTrack];
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('No se pudo guardar el estado:', e);
        }
    }

    function loadState() {
        try {
            let raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) raw = localStorage.getItem(LEGACY_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);

            if (parsed.beatsPerBar) state.beatsPerBar = clamp(parsed.beatsPerBar, 1, 16);
            if (parsed.selectedMeter) state.selectedMeter = parsed.selectedMeter;
            if (parsed.timeSigNum) state.timeSigNum = parsed.timeSigNum;
            if (parsed.timeSigDen) state.timeSigDen = parsed.timeSigDen;
            if (parsed.abbrTimeSig !== undefined) state.abbrTimeSig = !!parsed.abbrTimeSig;
            if (parsed.trackBBeats) state.trackBBeats = clamp(parsed.trackBBeats, 1, 16);
            if (parsed.trackBMode === 'poly' || parsed.trackBMode === 'polymeter' || parsed.trackBMode === 'sync') {
                state.trackBMode = parsed.trackBMode;
            }
            if (parsed.trackBEnabled !== undefined) state.trackBEnabled = !!parsed.trackBEnabled;
            if (parsed.activeTrack === 'A' || parsed.activeTrack === 'B') state.activeTrack = parsed.activeTrack;
            if (parsed.dualView !== undefined) state.dualView = !!parsed.dualView;
            if (parsed.tracks && Array.isArray(parsed.tracks.A) && Array.isArray(parsed.tracks.B)) {
                state.tracks = parsed.tracks;
            }
            if (parsed.currentBPM) state.currentBPM = clamp(parsed.currentBPM, 20, 400);
            if (parsed.isFocusMode !== undefined) state.isFocusMode = !!parsed.isFocusMode;
            if (parsed.isLocked !== undefined) state.isLocked = !!parsed.isLocked;
            if (parsed.isDarkMode !== undefined) state.isDarkMode = !!parsed.isDarkMode;
            if (parsed.volA !== undefined) state.volA = clamp(parsed.volA, 0, 1);
            if (parsed.volB !== undefined) state.volB = clamp(parsed.volB, 0, 1);
            if (parsed.volPulse !== undefined) state.volPulse = clamp(parsed.volPulse, 0, 1);
            if (parsed.soundTimbre) state.soundTimbre = parsed.soundTimbre;
            if (parsed.solkattuVoiceOn !== undefined) state.solkattuVoiceOn = !!parsed.solkattuVoiceOn;
            if (parsed.pitchDiff !== undefined) state.pitchDiff = !!parsed.pitchDiff;
            if (parsed.flashOn !== undefined) state.flashOn = !!parsed.flashOn;
            if (parsed.vibrateOn !== undefined) state.vibrateOn = !!parsed.vibrateOn;
            if (parsed.silenceOn !== undefined) state.silenceOn = !!parsed.silenceOn;
            if (parsed.silencePlayBars) state.silencePlayBars = clamp(parsed.silencePlayBars, 1, 16);
            if (parsed.silenceMuteBars) state.silenceMuteBars = clamp(parsed.silenceMuteBars, 1, 8);
            if (parsed.silenceRandomMode !== undefined) state.silenceRandomMode = !!parsed.silenceRandomMode;
            if (parsed.speedTrainerOn !== undefined) state.speedTrainerOn = !!parsed.speedTrainerOn;
            if (parsed.speedStepBPM) state.speedStepBPM = clamp(parsed.speedStepBPM, 1, 30);
            if (parsed.speedEveryBars) state.speedEveryBars = clamp(parsed.speedEveryBars, 1, 32);
            if (parsed.speedTargetBPM) state.speedTargetBPM = clamp(parsed.speedTargetBPM, 20, 400);
            if (parsed.cursorEnabled !== undefined) state.cursorEnabled = !!parsed.cursorEnabled;
            if (parsed.activeLessonId !== undefined) state.activeLessonId = parsed.activeLessonId;

            ensureTrackLengths();
        } catch (e) {
            console.warn('Error cargando estado:', e);
        }
    }

    function loadProgress() {
        try {
            const raw = localStorage.getItem(PROGRESS_KEY);
            if (raw) {
                const p = JSON.parse(raw);
                progress.mastered = p.mastered || {};
                progress.maxBpm = p.maxBpm || {};
                progress.totalMinutes = Number(p.totalMinutes) || 0;
                const today = new Date().toISOString().slice(0, 10);
                if (p.todayDate === today) {
                    progress.todayMinutes = Number(p.todayMinutes) || 0;
                } else {
                    progress.todayMinutes = 0;
                }
                progress.todayDate = today;
            }
        } catch {}
    }

    function saveProgress() {
        try {
            localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
        } catch {}
    }

    function getUserPresets() {
        try {
            const raw = localStorage.getItem(PRESETS_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    }

    function saveUserPresets(list) {
        try {
            localStorage.setItem(PRESETS_KEY, JSON.stringify(list));
        } catch {}
    }

    // =========================================================================
    // 6. REFERENCIAS DOM
    // =========================================================================
    const $ = (id) => document.getElementById(id);

    const dom = {
        splashIntro: $('splash-intro'),
        flashOverlay: $('flash-overlay'),
        // Header
        btnTraining: $('btn-training'),
        btnRoutines: $('btn-routines'),
        btnPresets: $('btn-presets'),
        btnTheme: $('btn-theme'),
        btnLock: $('btn-lock'),
        btnReset: $('btn-reset'),
        btnHelp: $('btn-help'),
        // Banners
        routineBanner: $('routine-banner'),
        routineBannerText: $('routine-banner-text'),
        btnRoutineNext: $('btn-routine-next'),
        btnRoutineStop: $('btn-routine-stop'),
        exerciseBanner: $('exercise-banner'),
        exBannerTitle: $('ex-banner-title'),
        exBannerSource: $('ex-banner-source'),
        exBannerDesc: $('ex-banner-desc'),
        exBannerMethod: $('ex-banner-method'),
        btnCloseBanner: $('btn-close-banner'),
        // Monitor
        tabTrackA: $('tab-track-a'),
        tabTrackB: $('tab-track-b'),
        badgeTrackB: $('badge-track-b'),
        monitorTrackLabel: $('monitor-track-label'),
        ratioPill: $('ratio-pill'),
        systemCuePill: $('system-cue-pill'),
        btnDualView: $('btn-dual-view'),
        btnCursorToggle: $('btn-cursor-toggle'),
        btnToggleTrackB: $('btn-toggle-track-b'),
        btnFocusMode: $('btn-focus-mode'),
        svgWrapper: $('svg-scroll-wrapper'),
        notationSvg: $('notation-svg'),
        simpleTracker: $('simple-beat-tracker'),
        simpleTrackerRow: $('simple-tracker-row'),
        trainerAlert: $('trainer-alert'),
        speedAlert: $('speed-alert'),
        // BPM
        bpmInput: $('bpm-input'),
        bpmSlider: $('bpm-slider'),
        bpmMinus: $('bpm-minus'),
        bpmPlus: $('bpm-plus'),
        italianTempoTag: $('italian-tempo-tag'),
        layaTag: $('laya-tag'),
        btnTap: $('btn-tap'),
        // Beats
        selectMeter: $('select-meter'),
        toggleAbbrSig: $('toggle-abbr-sig'),
        beatsDisplay: $('beats-display'),
        beatsMinus: $('beats-minus'),
        beatsPlus: $('beats-plus'),
        trackBPolySection: $('track-b-poly-section'),
        selectTrackBMode: $('select-track-b-mode'),
        trackBBeatsRow: $('track-b-beats-row'),
        polymeterInfo: $('polymeter-info'),
        beatsBDisplay: $('beats-b-display'),
        beatsBMinus: $('beats-b-minus'),
        beatsBPlus: $('beats-b-plus'),
        // Mixer & Timbre
        volASlider: $('vol-a'),
        volBSlider: $('vol-b'),
        volPulseSlider: $('vol-pulse'),
        selectTimbre: $('select-timbre'),
        toggleSolkattuVoice: $('toggle-solkattu-voice'),
        togglePitchDiff: $('toggle-pitch-diff'),
        // Trainers
        toggleCursor: $('toggle-cursor'),
        toggleFlash: $('toggle-flash'),
        toggleVibrate: $('toggle-vibrate'),
        toggleSilence: $('toggle-silence'),
        silenceConfig: $('silence-config'),
        silencePlayInput: $('silence-play-bars'),
        silenceMuteInput: $('silence-mute-bars'),
        toggleSilenceRandom: $('toggle-silence-random'),
        toggleSpeedTrainer: $('toggle-speed-trainer'),
        speedConfig: $('speed-config'),
        speedStepInput: $('speed-step-bpm'),
        speedEveryInput: $('speed-every-bars'),
        speedTargetInput: $('speed-target-bpm'),
        // Play
        btnPlay: $('btn-play'),
        // Editor
        beatTabsContainer: $('beat-tabs-container'),
        editingBeatTitle: $('editing-beat-title'),
        btnCopyBeat: $('btn-copy-beat'),
        btnPasteBeat: $('btn-paste-beat'),
        btnApplyAllBeats: $('btn-apply-all-beats'),
        baseSelectors: $('base-selectors'),
        nestedInputs: $('nested-inputs-wrapper'),
        patternContainer: $('pattern-container'),
        // Modals
        helpModal: $('help-modal'),
        btnCloseHelp: $('btn-close-help'),
        trainingModal: $('training-modal'),
        btnCloseTraining: $('btn-close-training'),
        progressText: $('progress-text'),
        progressTimeText: $('progress-time-text'),
        progressBarFill: $('progress-bar-fill'),
        curriculumFilters: $('curriculum-filters'),
        curriculumGrid: $('curriculum-grid'),
        randCategory: $('rand-category'),
        randBeats: $('rand-beats'),
        randDifficulty: $('rand-difficulty'),
        btnGenerateRandom: $('btn-generate-random'),
        routinesModal: $('routines-modal'),
        btnCloseRoutines: $('btn-close-routines'),
        builtinRoutinesList: $('builtin-routines-list'),
        customRoutineSelect: $('custom-routine-select'),
        btnAddToRoutine: $('btn-add-to-routine'),
        routineBarsInput: $('routine-bars-input'),
        customRoutineList: $('custom-routine-list'),
        btnStartCustomRoutine: $('btn-start-custom-routine'),
        presetsModal: $('presets-modal'),
        btnClosePresets: $('btn-close-presets'),
        presetNameInput: $('preset-name-input'),
        btnSavePreset: $('btn-save-preset'),
        btnExportPresets: $('btn-export-presets'),
        btnImportPresets: $('btn-import-presets'),
        importFileInput: $('import-file-input'),
        presetList: $('preset-list')
    };

    // =========================================================================
    // 7. WEB AUDIO ENGINE + VOZ FORMANTE SOLKATTU (GITHUB PAGES READY)
    // =========================================================================
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        if (!noiseBuffer) {
            const len = Math.floor(audioCtx.sampleRate * 0.16);
            noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
        }
        if (!glottalWave) {
            // Onda glotal cálida (caída armónica natural tipo pulso laríngeo humano, sin zumbido robótico)
            const harmonics = 24;
            const real = new Float32Array(harmonics);
            const imag = new Float32Array(harmonics);
            for (let n = 1; n < harmonics; n++) {
                // Caída suave ~1/n^1.65 con fase natural
                imag[n] = (1 / Math.pow(n, 1.65)) * (n === 1 ? 1.0 : 0.85);
                real[n] = (0.18 / Math.pow(n, 1.8));
            }
            glottalWave = audioCtx.createPeriodicWave(real, imag, { disableNormalization: false });
        }
    }

    function createSessionGain() {
        if (sessionGain) {
            try {
                sessionGain.gain.cancelScheduledValues(audioCtx.currentTime);
                sessionGain.gain.setValueAtTime(sessionGain.gain.value, audioCtx.currentTime);
                sessionGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.015);
                const oldGain = sessionGain;
                setTimeout(() => {
                    try { oldGain.disconnect(); } catch {}
                }, 40);
            } catch {}
        }
        sessionGain = audioCtx.createGain();
        sessionGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
        sessionGain.connect(audioCtx.destination);
    }

    function playSolkattuVoice(time, syllable, isAccent, isTrackB, isMuted, noteDurSec = 0.14) {
        if (isMuted || !audioCtx || !sessionGain || !syllable || syllable === '—') return;
        const trackVol = isTrackB ? state.volB : state.volA;
        if (trackVol <= 0.01) return;

        const spec = SYLLABLE_FORMANTS[syllable] || SYLLABLE_FORMANTS.Ta;
        const dur = clamp(noteDurSec * 0.78, 0.068, spec.nasal ? 0.19 : 0.155);
        const amp = (isAccent ? 0.80 : 0.48) * trackVol;

        // Micro-variación humana (±0.8%) para evitar monotonía robótica en sílabas consecutivas
        const humanJitter = 1 + (Math.random() - 0.5) * 0.016;
        const f0 = (isTrackB ? (isAccent ? 220 : 196) : (isAccent ? 152 : 136)) * humanJitter;

        // Voice Onset Time (VOT): retraso natural de la vocal tras consonante oclusiva sorda (T, K)
        const vot = spec.consType === 'plosive' ? 0.018 : spec.consType === 'fricative' ? 0.022 : 0.005;
        const voiceStart = time + vot;
        const voiceDur = Math.max(0.048, dur - vot * 0.5);

        const osc = audioCtx.createOscillator();
        if (glottalWave) osc.setPeriodicWave(glottalWave);
        else osc.type = 'triangle';

        // Contorno melódico hablado natural
        osc.frequency.setValueAtTime(f0 * (isAccent ? 1.09 : 1.03), voiceStart);
        osc.frequency.exponentialRampToValueAtTime(f0, voiceStart + 0.026);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.91, voiceStart + voiceDur);

        // Tracto vocal tipo Klatt: F1 -> F2 en CASCADA (resonancia acústica real) + F3 paralelo suave
        const f1 = audioCtx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(spec.f1 * 0.86, voiceStart);
        f1.frequency.exponentialRampToValueAtTime(spec.f1, voiceStart + 0.024);
        f1.Q.setValueAtTime(3.2, voiceStart);

        const f2 = audioCtx.createBiquadFilter();
        f2.type = 'peaking';
        f2.frequency.setValueAtTime(spec.f2Start || spec.f2, voiceStart);
        f2.frequency.exponentialRampToValueAtTime(spec.f2, voiceStart + 0.026);
        f2.Q.setValueAtTime(4.5, voiceStart);
        f2.gain.setValueAtTime(11, voiceStart);

        const f3 = audioCtx.createBiquadFilter();
        f3.type = 'bandpass';
        f3.frequency.setValueAtTime(spec.f3 || 2600, voiceStart);
        f3.Q.setValueAtTime(7.5, voiceStart);
        const g3 = audioCtx.createGain();
        g3.gain.setValueAtTime(0.18, voiceStart);

        const warmth = audioCtx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.setValueAtTime(3300, voiceStart);

        const voiceEnv = audioCtx.createGain();
        voiceEnv.gain.setValueAtTime(0.0008, voiceStart);
        voiceEnv.gain.linearRampToValueAtTime(amp, voiceStart + 0.012);
        voiceEnv.gain.setValueAtTime(amp * 0.88, voiceStart + voiceDur * 0.52);
        voiceEnv.gain.exponentialRampToValueAtTime(0.0008, voiceStart + voiceDur);

        osc.connect(f1);
        f1.connect(f2);
        f2.connect(warmth);

        osc.connect(f3);
        f3.connect(g3);
        g3.connect(warmth);

        if (spec.nasal) {
            const nasalFilter = audioCtx.createBiquadFilter();
            nasalFilter.type = 'bandpass';
            nasalFilter.frequency.setValueAtTime(255, voiceStart);
            nasalFilter.Q.setValueAtTime(3.0, voiceStart);
            const gNasal = audioCtx.createGain();
            gNasal.gain.setValueAtTime(0.42, voiceStart);
            osc.connect(nasalFilter);
            nasalFilter.connect(gNasal);
            gNasal.connect(warmth);
        }

        warmth.connect(voiceEnv);
        voiceEnv.connect(sessionGain);

        // Micro-reflexión de sala (18 ms muy suave) para sensación acústica orgánica
        const roomDelay = audioCtx.createDelay(0.05);
        roomDelay.delayTime.setValueAtTime(0.018, voiceStart);
        const roomGain = audioCtx.createGain();
        roomGain.gain.setValueAtTime(0.16, voiceStart);
        voiceEnv.connect(roomDelay);
        roomDelay.connect(roomGain);
        roomGain.connect(sessionGain);

        osc.start(voiceStart);
        osc.stop(voiceStart + voiceDur + 0.02);

        // Consonante inicial + aspiración natural antes de la vocal (VOT)
        const consDur = spec.consType === 'fricative' ? 0.026 : spec.consType === 'plosive' ? 0.011 : 0.009;
        triggerNoiseTransient(time, spec.consFreq, 1.8, amp * spec.consGain, consDur);
        if (spec.consType === 'plosive') {
            triggerNoiseTransient(time + 0.009, spec.f2, 2.5, amp * 0.12, 0.016);
        }
        // Aliento vocálico sutil durante la vocal
        triggerNoiseTransient(voiceStart, spec.f2, 2.8, amp * 0.04, voiceDur * 0.6);
    }

    function playTone(time, type, isTrackB = false, isSam = false, isMuted = false, syllable = '', noteDurSec = 0.14) {
        if (isMuted || !audioCtx || !sessionGain) return;

        let trackVol = type === 'pulse' ? state.volPulse : (isTrackB ? state.volB : state.volA);
        if (trackVol <= 0.01) return;

        if (type === 'pulse') {
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'triangle';
            const f = isSam ? 210 : 150;
            osc.frequency.setValueAtTime(f, time);
            osc.frequency.exponentialRampToValueAtTime(f * 0.45, time + 0.045);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(0.42 * trackVol, time + 0.002);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
            osc.connect(g);
            g.connect(sessionGain);
            osc.start(time);
            osc.stop(time + 0.06);
            return;
        }

        const isAccent = type === 'accent';

        // Si el timbre principal es "solkattu" solo reproduce voz formante
        if (state.soundTimbre === 'solkattu') {
            playSolkattuVoice(time, syllable || 'Ta', isAccent, isTrackB, isMuted, noteDurSec);
            return;
        }

        // Si el interruptor "Voz Solkattu" está activo, superpone la voz a la percusión
        if (state.solkattuVoiceOn && syllable) {
            playSolkattuVoice(time, syllable, isAccent, isTrackB, isMuted, noteDurSec);
        }

        let pitchMult = 1.0;
        if (state.pitchDiff) {
            if (isSam && isAccent) pitchMult = 1.24;
            else if (isAccent) pitchMult = 1.0;
            else pitchMult = 0.74;
            if (isTrackB) pitchMult *= 0.82;
        } else if (isTrackB) {
            pitchMult = 0.85;
        }

        const amp = (isAccent ? 0.92 : 0.46) * trackVol;
        const timbre = state.soundTimbre;

        if (timbre === 'woodblock') {
            const baseFreq = (isTrackB ? 980 : 1220) * pitchMult;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(baseFreq, time);
            osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, time + 0.032);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(amp, time + 0.002);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
            osc.connect(g);
            g.connect(sessionGain);
            osc.start(time);
            osc.stop(time + 0.05);
            triggerNoiseTransient(time, 3200, 1.5, amp * 0.25, 0.015);
            return;
        }

        if (timbre === 'clave') {
            const baseFreq = (isTrackB ? 1950 : 2450) * pitchMult;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(baseFreq, time);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(amp * 0.9, time + 0.0015);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.038);
            osc.connect(g);
            g.connect(sessionGain);
            osc.start(time);
            osc.stop(time + 0.042);
            return;
        }

        if (timbre === 'rimshot') {
            const baseFreq = (isTrackB ? 420 : 520) * pitchMult;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseFreq, time);
            osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.35, time + 0.03);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(amp * 0.85, time + 0.002);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
            osc.connect(g);
            g.connect(sessionGain);
            osc.start(time);
            osc.stop(time + 0.045);
            triggerNoiseTransient(time, 2600, 2.2, amp * 0.75, 0.032);
            return;
        }

        if (timbre === 'cowbell') {
            const f1 = (isTrackB ? 540 : 620) * pitchMult;
            const f2 = f1 * 1.48;
            const g = audioCtx.createGain();
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(f1 * 1.3, time);
            filter.Q.setValueAtTime(2.0, time);
            [f1, f2].forEach((freq) => {
                const osc = audioCtx.createOscillator();
                osc.type = 'square';
                osc.frequency.setValueAtTime(freq, time);
                osc.connect(filter);
                osc.start(time);
                osc.stop(time + 0.085);
            });
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(amp * 0.55, time + 0.002);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
            filter.connect(g);
            g.connect(sessionGain);
            return;
        }

        if (timbre === 'hihat') {
            const freq = (isTrackB ? 5500 : 7800) * (isAccent ? 1.1 : 0.9);
            triggerNoiseTransient(time, freq, 1.0, amp * 0.85, isAccent ? 0.055 : 0.025, 'highpass');
            return;
        }

        const freq = (isTrackB ? 740 : 1040) * pitchMult;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = isTrackB ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(freq, time);
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(amp * 0.42, time + 0.001);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.028);
        osc.connect(g);
        g.connect(sessionGain);
        osc.start(time);
        osc.stop(time + 0.032);
    }

    function triggerNoiseTransient(time, freq, q, gainVal, duration, filterType = 'bandpass') {
        if (!noiseBuffer || !audioCtx || !sessionGain) return;
        const src = audioCtx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = audioCtx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(freq, time);
        filter.Q.setValueAtTime(q, time);
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(gainVal, time + 0.0015);
        g.gain.exponentialRampToValueAtTime(0.001, time + duration);
        src.connect(filter);
        filter.connect(g);
        g.connect(sessionGain);
        src.start(time);
        src.stop(time + duration + 0.005);
    }

    // Wake Lock API
    async function acquireWakeLock() {
        if (!('wakeLock' in navigator)) return;
        try {
            wakeLockSentinel = await navigator.wakeLock.request('screen');
        } catch {}
    }

    function releaseWakeLock() {
        if (wakeLockSentinel) {
            wakeLockSentinel.release().catch(() => {});
            wakeLockSentinel = null;
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && isPlaying) acquireWakeLock();
    });

    // =========================================================================
    // 8. SCHEDULER (WEB WORKER + POLIRRITMIA + RUTINAS + PROGRESO)
    // =========================================================================
    function createTimerWorker() {
        const blobCode = `
            let timerID = null;
            self.onmessage = function(e) {
                if (e.data === 'start') {
                    if (timerID) clearInterval(timerID);
                    timerID = setInterval(() => self.postMessage('tick'), 20);
                } else if (e.data === 'stop') {
                    if (timerID) clearInterval(timerID);
                    timerID = null;
                }
            };
        `;
        const blob = new Blob([blobCode], { type: 'application/javascript' });
        return new Worker(URL.createObjectURL(blob));
    }

    function scheduleVisualCallback(audioTime, fn) {
        if (!audioCtx) return;
        const delayMs = Math.max(0, (audioTime - audioCtx.currentTime) * 1000);
        const id = setTimeout(() => {
            pendingVisualTimeouts.delete(id);
            if (!isPlaying) return;
            fn();
        }, delayMs);
        pendingVisualTimeouts.add(id);
    }

    function clearAllVisualTimeouts() {
        pendingVisualTimeouts.forEach((id) => clearTimeout(id));
        pendingVisualTimeouts.clear();
    }

    function scheduleBeat(beatIdx, startTime, beatDuration, isTrackB, isMuted) {
        const trackArr = isTrackB ? state.tracks.B : state.tracks.A;
        const beat = trackArr[beatIdx];
        if (!beat) return;

        const isSam = beatIdx === 0;
        const trackKey = isTrackB ? 'B' : 'A';
        const solMap = isTrackB ? cachedSolkattuB : cachedSolkattuA;

        if (!isTrackB) {
            playTone(startTime, 'pulse', false, isSam, isMuted);
            scheduleVisualCallback(startTime, () => {
                if (state.flashOn && isSam && !isMuted) {
                    dom.flashOverlay.classList.add('flash-active');
                    setTimeout(() => dom.flashOverlay.classList.remove('flash-active'), 110);
                }
                if (state.vibrateOn && isSam && !isMuted && navigator.vibrate) {
                    navigator.vibrate(42);
                }
                highlightFocusDot(beatIdx, isSam);
            });
        }

        const baseDur = beatDuration / beat.base;
        let globalNoteIdx = 0;

        for (let b = 0; b < beat.base; b++) {
            const subCount = beat.subDivs[b];
            const subDur = baseDur / subCount;

            for (let s = 0; s < subCount; s++) {
                const noteTime = startTime + b * baseDur + s * subDur;
                const noteState = beat.states[globalNoteIdx];
                const capturedIdx = globalNoteIdx;
                const solObj = solMap.get(`${beatIdx}-${capturedIdx}`);
                const syllable = solObj ? solObj.text : '';

                if (noteState === 2) {
                    playTone(noteTime, 'accent', isTrackB, isSam && capturedIdx === 0, isMuted, syllable, subDur);
                } else if (noteState === 1) {
                    playTone(noteTime, 'normal', isTrackB, false, isMuted, syllable, subDur);
                }

                const showInDual = state.trackBEnabled && state.dualView;
                const shouldDrawVisual =
                    showInDual ||
                    (state.activeTrack === 'A' && !isTrackB) ||
                    (state.activeTrack === 'B' && isTrackB);

                if (shouldDrawVisual) {
                    const durMs = Math.max(55, subDur * 820);
                    const isLastBeatOfBar = !isTrackB && beatIdx === trackArr.length - 1 && capturedIdx === 0;
                    scheduleVisualCallback(noteTime, () => {
                        highlightSVGNote(trackKey, beatIdx, capturedIdx, noteState, isTrackB, durMs, isLastBeatOfBar);
                        if (state.vibrateOn && noteState === 2 && !isSam && !isMuted && navigator.vibrate) {
                            navigator.vibrate(18);
                        }
                    });
                }

                globalNoteIdx++;
            }
        }
    }

    function scheduler() {
        while (nextBeatTimeA < audioCtx.currentTime + LOOKAHEAD_SEC) {
            if (currentBeatA === 0) {
                barCounter++;

                // Avance automático de Rutina de Estudio al completar los compases
                if (activeRoutine && barCounter > 1) {
                    activeRoutine.barsInCurrent++;
                    if (activeRoutine.barsInCurrent >= activeRoutine.barsPerItem) {
                        activeRoutine.barsInCurrent = 0;
                        activeRoutine.currentIndex = (activeRoutine.currentIndex + 1) % activeRoutine.items.length;
                        const nextLessonId = activeRoutine.items[activeRoutine.currentIndex];
                        applyLessonSilent(nextLessonId);
                        scheduleVisualCallback(nextBeatTimeA, () => {
                            syncAllUI();
                            renderRoutineBanner();
                        });
                    } else {
                        scheduleVisualCallback(nextBeatTimeA, () => renderRoutineBanner());
                    }
                } else if (activeRoutine) {
                    scheduleVisualCallback(nextBeatTimeA, () => renderRoutineBanner());
                }

                // Acelerador Progresivo
                if (
                    state.speedTrainerOn &&
                    barCounter > 1 &&
                    (barCounter - 1) % state.speedEveryBars === 0
                ) {
                    const diff = state.speedTargetBPM - state.currentBPM;
                    if (diff !== 0) {
                        const step = Math.sign(diff) * Math.min(Math.abs(diff), state.speedStepBPM);
                        const nextBpm = clamp(state.currentBPM + step, 20, 400);
                        state.currentBPM = nextBpm;
                        const capturedBpm = nextBpm;
                        scheduleVisualCallback(nextBeatTimeA, () => {
                            syncBPMUI(capturedBpm);
                            updateSpeedAlertUI(barCounter);
                        });
                    }
                } else if (state.speedTrainerOn) {
                    const capturedBar = barCounter;
                    scheduleVisualCallback(nextBeatTimeA, () => updateSpeedAlertUI(capturedBar));
                }

                // Entrenador de Silencios
                if (state.silenceOn) {
                    if (state.silenceRandomMode) {
                        currentBarMuted = barCounter > 1 && Math.random() < 0.35;
                    } else {
                        const cycle = state.silencePlayBars + state.silenceMuteBars;
                        const pos = (barCounter - 1) % cycle;
                        currentBarMuted = pos >= state.silencePlayBars;
                    }
                } else {
                    currentBarMuted = false;
                }

                const capturedMuted = currentBarMuted;
                const capturedBarNum = barCounter;
                scheduleVisualCallback(nextBeatTimeA, () => {
                    updateSilenceAlertUI(capturedMuted, capturedBarNum);
                });

                // Polirritmia Independiente Pista B
                if (state.trackBEnabled && state.trackBMode === 'poly') {
                    const barDuration = state.beatsPerBar * (60.0 / state.currentBPM);
                    const beatDurB = barDuration / state.trackBBeats;
                    for (let b = 0; b < state.trackBBeats; b++) {
                        scheduleBeat(b, nextBeatTimeA + b * beatDurB, beatDurB, true, currentBarMuted);
                    }
                }
            }

            const beatDurA = 60.0 / state.currentBPM;
            scheduleBeat(currentBeatA, nextBeatTimeA, beatDurA, false, currentBarMuted);

            if (state.trackBEnabled && state.trackBMode === 'sync') {
                scheduleBeat(currentBeatA, nextBeatTimeA, beatDurA, true, currentBarMuted);
            } else if (state.trackBEnabled && state.trackBMode === 'polymeter') {
                scheduleBeat(currentBeatB, nextBeatTimeA, beatDurA, true, currentBarMuted);
                const info = getPolymeterSyncInfo();
                const isCoincide = currentBeatA === 0 && currentBeatB === 0;
                const posInCycle = totalBeatCount % info.lcmBeats;
                const beatsUntil = posInCycle === 0 ? 0 : info.lcmBeats - posInCycle;
                scheduleVisualCallback(nextBeatTimeA, () => {
                    if (isCoincide) {
                        dom.ratioPill.textContent = `★ T1 COINCIDE (${info.barsA} comp. A = ${info.barsB} comp. B)`;
                    } else {
                        dom.ratioPill.textContent = `POLIMETRÍA ${info.a} vs ${info.b} · T1 en ${beatsUntil}p`;
                    }
                });
                currentBeatB = (currentBeatB + 1) % state.trackBBeats;
            }

            nextBeatTimeA += beatDurA;
            currentBeatA = (currentBeatA + 1) % state.beatsPerBar;
            totalBeatCount++;
        }
    }

    function startPracticeTracker() {
        stopPracticeTracker();
        practiceTimerId = setInterval(() => {
            if (!isPlaying) return;
            const today = new Date().toISOString().slice(0, 10);
            if (progress.todayDate !== today) {
                progress.todayDate = today;
                progress.todayMinutes = 0;
            }
            progress.todayMinutes += 0.25;
            progress.totalMinutes += 0.25;
            if (state.activeLessonId && state.activeLessonId !== '__random__') {
                const prev = progress.maxBpm[state.activeLessonId] || 0;
                if (state.currentBPM > prev) {
                    progress.maxBpm[state.activeLessonId] = state.currentBPM;
                }
            }
            saveProgress();
        }, 15000);
    }

    function stopPracticeTracker() {
        if (practiceTimerId) {
            clearInterval(practiceTimerId);
            practiceTimerId = null;
        }
    }

    function startMetronome() {
        initAudio();
        createSessionGain();
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);

        isPlaying = true;
        currentBeatA = 0;
        currentBeatB = 0;
        totalBeatCount = 0;
        barCounter = 0;
        currentBarMuted = false;
        nextBeatTimeA = audioCtx.currentTime + 0.06;

        if (!timerWorker) {
            timerWorker = createTimerWorker();
            timerWorker.onmessage = (e) => {
                if (e.data === 'tick' && isPlaying) scheduler();
            };
        }
        timerWorker.postMessage('start');
        acquireWakeLock();
        startPracticeTracker();
        updatePlayButtonUI();
    }

    function stopMetronome() {
        isPlaying = false;
        if (timerWorker) timerWorker.postMessage('stop');
        clearAllVisualTimeouts();
        stopPracticeTracker();
        if (sessionGain && audioCtx) {
            try {
                sessionGain.gain.cancelScheduledValues(audioCtx.currentTime);
                sessionGain.gain.setValueAtTime(sessionGain.gain.value, audioCtx.currentTime);
                sessionGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.015);
            } catch {}
        }
        releaseWakeLock();
        dom.trainerAlert.classList.add('hidden');
        dom.speedAlert.classList.add('hidden');
        dom.systemCuePill.classList.add('hidden');
        updateRatioPill();
        document.querySelectorAll('.focus-dot').forEach((el) => el.classList.remove('active', 'active-sam'));
        renderNotationSVG();
        updatePlayButtonUI();
    }

    function togglePlay() {
        if (isPlaying) stopMetronome();
        else startMetronome();
    }

    // =========================================================================
    // 9. SOLKATTU CROSS-BAR & STAFF MULTI-SISTEMA (4 COMPASES/FILA + VISTA DUAL)
    // =========================================================================
    function getSyllablesForLength(len, variantIdx = 0) {
        if (len <= 0) return [];
        if (KONNAKOL_DICT[len]) {
            const variants = KONNAKOL_DICT[len];
            return variants[variantIdx % variants.length];
        }
        const result = [];
        let rem = len;
        while (rem > 0) {
            const chunk = rem > 9 ? 4 : rem;
            result.push(...KONNAKOL_DICT[chunk][0]);
            rem -= chunk;
        }
        return result;
    }

    function computeBarSolkattu(trackData) {
        const flat = [];
        trackData.forEach((beat, bIdx) => {
            let gIdx = 0;
            for (let b = 0; b < beat.base; b++) {
                for (let s = 0; s < beat.subDivs[b]; s++) {
                    flat.push({ bIdx, gIdx, state: beat.states[gIdx] });
                    gIdx++;
                }
            }
        });

        const map = new Map();
        let i = 0;
        while (i < flat.length) {
            const item = flat[i];
            if (item.state === 0 || item.state === 3) {
                map.set(`${item.bIdx}-${item.gIdx}`, {
                    text: item.state === 3 ? '—' : '',
                    phraseStartB: item.bIdx,
                    phraseStartG: item.gIdx,
                    phraseLen: 0
                });
                i++;
                continue;
            }
            const start = i;
            let end = i + 1;
            while (end < flat.length && flat[end].state === 1) end++;
            const len = end - start;
            const startBeat = trackData[flat[start].bIdx];
            const varIdx = (startBeat.syllableVariants && startBeat.syllableVariants[flat[start].gIdx]) || 0;
            const syllables = getSyllablesForLength(len, varIdx);

            for (let k = 0; k < len; k++) {
                const f = flat[start + k];
                map.set(`${f.bIdx}-${f.gIdx}`, {
                    text: syllables[k] || 'Ta',
                    phraseStartB: flat[start].bIdx,
                    phraseStartG: flat[start].gIdx,
                    phraseLen: len
                });
            }
            i = end;
        }
        return map;
    }

    function drawBeatInRect(beat, bIdx, trackKey, x, yOffset, bw, solkattuMap, palette, rowIdx, totalRows, showSelection) {
        const isTrackB = trackKey === 'B';
        const isSelected = showSelection && state.activeTrack === trackKey && bIdx === state.selectedBeatIndex;
        const totalNotes = beat.states.length;
        const staffY = yOffset + 94;
        const accentColor = isTrackB ? '#10b981' : '#ef4444';
        const selectedStroke = isTrackB ? '#10b981' : '#3b82f6';
        const selectedFill = isTrackB
            ? (state.isDarkMode ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.08)')
            : (state.isDarkMode ? 'rgba(59, 130, 246, 0.16)' : 'rgba(59, 130, 246, 0.08)');

        let html = '';

        // Hitbox de selección del tiempo
        html += `<rect class="beat-hitbox" data-track="${trackKey}" data-beat="${bIdx}" x="${x + 2}" y="${yOffset + 8}" width="${bw - 4}" height="148" rx="8"
            style="${isSelected ? `fill:${selectedFill}; stroke:${selectedStroke}; stroke-width:1.6;` : ''}" />`;

        // Número de tiempo en la esquina superior izquierda (separado de los corchetes de agrupación)
        const labelColor = isSelected ? selectedStroke : (bIdx === 0 ? '#f59e0b' : palette.mutedText);
        const badgeBg = isSelected
            ? (isTrackB ? 'rgba(16, 185, 129, 0.18)' : 'rgba(59, 130, 246, 0.18)')
            : (state.isDarkMode ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.06)');
        html += `<rect x="${x + 7}" y="${yOffset + 12}" width="22" height="16" rx="4" fill="${badgeBg}" />`;
        html += `<text x="${x + 18}" y="${yOffset + 23.5}" text-anchor="middle" font-size="10" font-weight="800" fill="${labelColor}">${bIdx + 1}</text>`;

        const innerPad = Math.min(20, bw * 0.12);
        const usableW = Math.max(10, bw - innerPad * 2);
        const stepX = totalNotes > 1 ? usableW / (totalNotes - 1) : 0;

        const noteCoords = [];
        let gIdx = 0;

        for (let b = 0; b < beat.base; b++) {
            const subCount = beat.subDivs[b];
            const groupStartG = gIdx;

            for (let s = 0; s < subCount; s++) {
                const cx = totalNotes === 1 ? x + bw / 2 : x + innerPad + gIdx * stepX;
                const st = beat.states[gIdx];
                svgNoteCoords.set(`${trackKey}-${bIdx}-${gIdx}`, {
                    x: cx,
                    yTop: yOffset + 12,
                    yBot: yOffset + 154,
                    row: rowIdx,
                    totalRows
                });
                noteCoords.push({ cx, gIdx, state: st });
                gIdx++;
            }

            // Corchete solo para divisiones irregulares (3, 5, 6, 7, 9); nunca en potencias de 2 (1, 2, 4, 8)
            const isRegularPowerOf2 = subCount === 1 || subCount === 2 || subCount === 4 || subCount === 8;
            if (!isRegularPowerOf2) {
                const first = noteCoords[groupStartG];
                const last = noteCoords[gIdx - 1];
                if (first && last && last.cx > first.cx) {
                    const midX = (first.cx + last.cx) / 2;
                    html += `<path d="M ${first.cx} ${yOffset + 49} L ${first.cx} ${yOffset + 44} L ${last.cx} ${yOffset + 44} L ${last.cx} ${yOffset + 49}" fill="none" stroke="${palette.mutedText}" stroke-width="1.2" />`;
                    html += `<text x="${midX}" y="${yOffset + 41}" text-anchor="middle" font-size="9" font-weight="800" fill="${palette.mutedText}">${subCount}</text>`;
                }
            }
        }

        // Corchete externo "3" cuando se selecciona la base Ternaria (beat.base === 3)
        if (beat.base === 3 && noteCoords.length >= 2) {
            const first = noteCoords[0];
            const last = noteCoords[noteCoords.length - 1];
            const hasInnerTuplet = beat.subDivs.some((s) => s !== 1 && s !== 2 && s !== 4 && s !== 8);
            const brY = hasInnerTuplet ? yOffset + 32 : yOffset + 44;
            const midX = (first.cx + last.cx) / 2;
            html += `<path d="M ${first.cx} ${brY + 5} L ${first.cx} ${brY} L ${last.cx} ${brY} L ${last.cx} ${brY + 5}" fill="none" stroke="${palette.mutedText}" stroke-width="1.2" />`;
            html += `<text x="${midX}" y="${brY - 3}" text-anchor="middle" font-size="9" font-weight="800" fill="${palette.mutedText}">3</text>`;
        }

        // Barra de unión (beam)
        const activeCoords = noteCoords.filter((n) => n.state !== 0);
        if (totalNotes > 1 && activeCoords.length >= 2) {
            const x1 = activeCoords[0].cx + 5.5;
            const x2 = activeCoords[activeCoords.length - 1].cx + 5.5;
            html += `<line x1="${x1}" y1="${yOffset + 56}" x2="${x2}" y2="${yOffset + 56}" stroke="${palette.noteColor}" stroke-width="3.6" stroke-linecap="round" />`;
            if (totalNotes >= 4) {
                html += `<line x1="${x1}" y1="${yOffset + 63}" x2="${x2}" y2="${yOffset + 63}" stroke="${palette.noteColor}" stroke-width="2.6" stroke-linecap="round" />`;
            }
        }

        const fontSizeSol = totalNotes >= 8 ? 9 : totalNotes >= 6 ? 10 : 11;

        noteCoords.forEach((n, idx) => {
            const { cx, gIdx: noteG, state: st } = n;
            const sol = solkattuMap.get(`${bIdx}-${noteG}`);

            html += `<g class="interactive-note" data-track="${trackKey}" data-beat="${bIdx}" data-note="${noteG}" style="cursor:pointer;">`;
            html += `<rect x="${cx - 12}" y="${yOffset + 52}" width="24" height="70" rx="5" fill="transparent" />`;

            if (st === 0) {
                html += `<text id="svg-note-${trackKey}-${bIdx}-${noteG}" x="${cx}" y="${staffY + 7}" text-anchor="middle" font-size="20" font-weight="900" fill="${palette.mutedText}">𝄾</text>`;
            } else if (st === 3) {
                const prevX = idx > 0 ? noteCoords[idx - 1].cx : cx - 18;
                const midTieX = (prevX + cx) / 2;
                html += `<path d="M ${prevX + 3} ${staffY + 8} Q ${midTieX} ${staffY + 21} ${cx - 3} ${staffY + 8}" fill="none" stroke="#8b5cf6" stroke-width="2.2" stroke-linecap="round" />`;
                html += `<circle id="svg-note-${trackKey}-${bIdx}-${noteG}" cx="${cx}" cy="${staffY}" r="4.5" fill="#8b5cf6" opacity="0.8" />`;
            } else {
                const fill = st === 2 ? accentColor : palette.noteColor;
                const rx = totalNotes >= 8 ? 5.8 : 7;
                const ry = totalNotes >= 8 ? 4.4 : 5.2;
                html += `<line x1="${cx + rx - 1}" y1="${staffY}" x2="${cx + rx - 1}" y2="${yOffset + 56}" stroke="${fill}" stroke-width="1.8" />`;
                html += `<ellipse id="svg-note-${trackKey}-${bIdx}-${noteG}" cx="${cx}" cy="${staffY}" rx="${rx}" ry="${ry}" transform="rotate(-18 ${cx} ${staffY})" fill="${fill}" />`;
                if (st === 2) {
                    html += `<text x="${cx}" y="${staffY + 24}" text-anchor="middle" font-size="13" font-weight="900" fill="${accentColor}">&gt;</text>`;
                }
            }
            html += `</g>`;

            if (sol && sol.text) {
                const isPhraseAccent = st === 2;
                const txtColor = isPhraseAccent ? accentColor : palette.mutedText;
                html += `<text id="svg-konnakol-${trackKey}-${bIdx}-${noteG}" class="interactive-text"
                    data-track="${trackKey}" data-phrase-b="${sol.phraseStartB}" data-phrase-g="${sol.phraseStartG}" data-phrase-len="${sol.phraseLen}"
                    x="${cx}" y="${yOffset + 146}" text-anchor="middle" font-size="${fontSizeSol}" font-weight="${isPhraseAccent ? '800' : '600'}" fill="${txtColor}">${sol.text}</text>`;
            }
        });

        return html;
    }

    function drawTimeSignature(cx, staffY, num, den, color, allowClick = true, ratioText = null) {
        if (ratioText) {
            let html = `<g title="Proporción polirrítmica ${ratioText}">`;
            html += `<rect x="${cx - 22}" y="${staffY - 18}" width="44" height="36" rx="6" fill="rgba(16, 185, 129, 0.14)" stroke="${color}" stroke-width="1.2" />`;
            html += `<text x="${cx}" y="${staffY + 6}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-weight="900" fill="${color}">${ratioText}</text>`;
            html += `</g>`;
            return html;
        }
        const isCommon = state.abbrTimeSig && num === 4 && den === 4;
        const isCut = state.abbrTimeSig && num === 2 && den === 2;
        const clickCls = allowClick && ((num === 4 && den === 4) || (num === 2 && den === 2)) ? 'interactive-timesig' : '';
        const cursorStyle = clickCls ? 'cursor:pointer;' : '';
        let html = `<g class="${clickCls}" style="${cursorStyle}" title="${clickCls ? 'Clic para alternar abreviatura (C / Alla Breve)' : `${num}/${den}`}">`;
        html += `<rect x="${cx - 18}" y="${staffY - 32}" width="36" height="64" rx="6" fill="transparent" />`;

        if (isCommon || isCut) {
            // Símbolo C clásico (Compasillo 4/4) o C cortada vertical de norte a sur (Alla Breve 2/2)
            html += `<text x="${cx}" y="${staffY + 13}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="700" fill="${color}">C</text>`;
            if (isCut) {
                html += `<line x1="${cx + 1}" y1="${staffY - 24}" x2="${cx + 1}" y2="${staffY + 24}" stroke="${color}" stroke-width="2.6" stroke-linecap="round" />`;
            }
        } else {
            // Fraccionario tradicional (numerador arriba, denominador abajo del pentagrama)
            const fs = num >= 10 ? 22 : 25;
            html += `<text x="${cx}" y="${staffY - 5}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fs}" font-weight="900" fill="${color}">${num}</text>`;
            html += `<line x1="${cx - 12}" y1="${staffY}" x2="${cx + 12}" y2="${staffY}" stroke="${color}" stroke-width="1.5" opacity="0.55" />`;
            html += `<text x="${cx}" y="${staffY + 24}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fs}" font-weight="900" fill="${color}">${den}</text>`;
        }

        html += `</g>`;
        return html;
    }

    function renderNotationSVG() {
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);
        svgNoteCoords.clear();

        const dark = state.isDarkMode;
        const palette = {
            staffColor: dark ? '#475569' : '#cbd5e1',
            noteColor: dark ? '#e2e8f0' : '#1e293b',
            mutedText: dark ? '#94a3b8' : '#64748b'
        };

        const SVG_W = 1000;
        const PAD_LEFT = 66;
        const PAD_RIGHT = 40;
        const USABLE_W = SVG_W - PAD_LEFT - PAD_RIGHT;
        const ROW_H = 166;
        const sigX = 36;

        const sigNumA = state.selectedMeter !== 'custom' && METER_PRESETS[state.selectedMeter]
            ? METER_PRESETS[state.selectedMeter].num
            : state.tracks.A.length;
        const sigDenA = state.selectedMeter !== 'custom' && METER_PRESETS[state.selectedMeter]
            ? METER_PRESETS[state.selectedMeter].den
            : 4;
        const sigNumB = state.trackBMode !== 'sync' ? state.tracks.B.length : sigNumA;
        const sigDenB = state.trackBMode !== 'sync' ? 4 : sigDenA;

        let html = '';
        let totalHeight = ROW_H;

        const showDual = state.trackBEnabled && state.dualView;

        if (showDual && (state.trackBMode === 'poly' || state.trackBMode === 'polymeter')) {
            // VISTA DUAL: POLIRRITMIA (mismo compás) O POLIMETRÍA (mismo pulso, compases distintos)
            const isPolymeter = state.trackBMode === 'polymeter';
            totalHeight = ROW_H * 2 + 24;
            const maxBeats = Math.max(state.tracks.A.length, state.tracks.B.length);
            const bwA = isPolymeter ? USABLE_W / maxBeats : USABLE_W / state.tracks.A.length;
            const bwB = isPolymeter ? USABLE_W / maxBeats : USABLE_W / state.tracks.B.length;
            const barEndXA = PAD_LEFT + state.tracks.A.length * bwA + 24;
            const barEndXB = PAD_LEFT + state.tracks.B.length * bwB + 24;

            const pInfo = getPolymeterSyncInfo();
            const polyBpm = getPolyrhythmBpmInfo();
            const aHeaderText = isPolymeter
                ? `PISTA A · ♩ = ${state.currentBPM} BPM`
                : `PISTA A · ♩ = ${polyBpm.bpmA} BPM`;
            const bHeaderText = isPolymeter
                ? `PISTA B · ♩ = ${state.currentBPM} BPM · POLIMETRÍA (${pInfo.barsA} comp. A = ${pInfo.barsB} comp. B · T1 cada ${pInfo.lcmBeats} pulsos)`
                : `PISTA B · ♩ = ${polyBpm.bpmBStr} BPM · POLIRRITMIA ${polyBpm.b}:${polyBpm.a}`;

            html += `<line x1="12" y1="22" x2="12" y2="${totalHeight - 22}" stroke="#64748b" stroke-width="3" stroke-linecap="round" />`;
            html += `<text x="20" y="15" font-size="10" font-weight="800" fill="#3b82f6">${aHeaderText}</text>`;
            html += `<text x="20" y="${ROW_H + 22}" font-size="10" font-weight="800" fill="#10b981">${bHeaderText}</text>`;

            html += `<line x1="16" y1="${10 + 94}" x2="${barEndXA}" y2="${10 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;
            html += `<line x1="16" y1="${ROW_H + 18 + 94}" x2="${barEndXB}" y2="${ROW_H + 18 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;

            html += drawTimeSignature(sigX, 10 + 94, sigNumA, sigDenA, palette.noteColor, true);
            html += drawTimeSignature(sigX, ROW_H + 18 + 94, sigNumB, sigDenB, '#10b981', !isPolymeter ? false : true, !isPolymeter ? `${polyBpm.b}:${polyBpm.a}` : null);

            state.tracks.A.forEach((beat, bIdx) => {
                const bx = PAD_LEFT + bIdx * bwA;
                if (bIdx > 0) {
                    html += `<line x1="${bx}" y1="22" x2="${bx}" y2="${ROW_H + 6}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" opacity="0.6" />`;
                }
                html += drawBeatInRect(beat, bIdx, 'A', bx, 10, bwA, cachedSolkattuA, palette, 0, 1, true);
            });

            state.tracks.B.forEach((beat, bIdx) => {
                const bx = PAD_LEFT + bIdx * bwB;
                if (bIdx > 0) {
                    html += `<line x1="${bx}" y1="${ROW_H + 26}" x2="${bx}" y2="${totalHeight - 16}" stroke="#10b981" stroke-width="1" stroke-dasharray="3 3" opacity="0.45" />`;
                }
                html += drawBeatInRect(beat, bIdx, 'B', bx, ROW_H + 18, bwB, cachedSolkattuB, palette, 0, 1, true);
            });

            // Barras de repetición individuales para Pista A y Pista B
            html += `<circle cx="${barEndXA - 15}" cy="${10 + 86}" r="2.3" fill="${palette.noteColor}" />`;
            html += `<circle cx="${barEndXA - 15}" cy="${10 + 102}" r="2.3" fill="${palette.noteColor}" />`;
            html += `<line x1="${barEndXA - 7}" y1="22" x2="${barEndXA - 7}" y2="${ROW_H + 2}" stroke="${palette.staffColor}" stroke-width="2" />`;
            html += `<line x1="${barEndXA}" y1="22" x2="${barEndXA}" y2="${ROW_H + 2}" stroke="${palette.noteColor}" stroke-width="4.5" />`;

            html += `<circle cx="${barEndXB - 15}" cy="${ROW_H + 18 + 86}" r="2.3" fill="${palette.noteColor}" />`;
            html += `<circle cx="${barEndXB - 15}" cy="${ROW_H + 18 + 102}" r="2.3" fill="${palette.noteColor}" />`;
            html += `<line x1="${barEndXB - 7}" y1="${ROW_H + 26}" x2="${barEndXB - 7}" y2="${totalHeight - 16}" stroke="${palette.staffColor}" stroke-width="2" />`;
            html += `<line x1="${barEndXB}" y1="${ROW_H + 26}" x2="${barEndXB}" y2="${totalHeight - 16}" stroke="${palette.noteColor}" stroke-width="4.5" />`;
        } else if (showDual) {
            // VISTA DUAL SINCRONIZADA EN SISTEMAS VERTICALES DE 4 TIEMPOS
            const numBeats = state.tracks.A.length;
            const totalRows = Math.ceil(numBeats / BEATS_PER_ROW);
            const DUAL_H = ROW_H * 2 + 24;
            totalHeight = totalRows * DUAL_H + 8;

            for (let r = 0; r < totalRows; r++) {
                const startB = r * BEATS_PER_ROW;
                const endB = Math.min(numBeats, startB + BEATS_PER_ROW);
                const rowY = r * DUAL_H + 4;
                const slots = numBeats < BEATS_PER_ROW ? numBeats : BEATS_PER_ROW;
                const bw = USABLE_W / slots;
                const contentRight = PAD_LEFT + (endB - startB) * bw;
                const barEndX = contentRight + (r === totalRows - 1 ? 24 : 8);

                html += `<line x1="12" y1="${rowY + 18}" x2="12" y2="${rowY + DUAL_H - 22}" stroke="#64748b" stroke-width="3" stroke-linecap="round" />`;
                html += `<text x="20" y="${rowY + 13}" font-size="9" font-weight="800" fill="#3b82f6">PISTA A</text>`;
                html += `<text x="20" y="${rowY + ROW_H + 19}" font-size="9" font-weight="800" fill="#10b981">PISTA B</text>`;

                html += `<line x1="${r === 0 ? 16 : PAD_LEFT}" y1="${rowY + 10 + 94}" x2="${barEndX}" y2="${rowY + 10 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;
                html += `<line x1="${r === 0 ? 16 : PAD_LEFT}" y1="${rowY + ROW_H + 16 + 94}" x2="${barEndX}" y2="${rowY + ROW_H + 16 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;

                if (r === 0) {
                    html += drawTimeSignature(sigX, rowY + 10 + 94, sigNumA, sigDenA, palette.noteColor, true);
                    html += drawTimeSignature(sigX, rowY + ROW_H + 16 + 94, sigNumB, sigDenB, '#10b981', true);
                }

                for (let bIdx = startB; bIdx < endB; bIdx++) {
                    const bx = PAD_LEFT + (bIdx - startB) * bw;
                    if (bIdx > startB) {
                        html += `<line x1="${bx}" y1="${rowY + 20}" x2="${bx}" y2="${rowY + DUAL_H - 18}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" />`;
                    }
                    html += drawBeatInRect(state.tracks.A[bIdx], bIdx, 'A', bx, rowY + 10, bw, cachedSolkattuA, palette, r, totalRows, true);
                    html += drawBeatInRect(state.tracks.B[bIdx], bIdx, 'B', bx, rowY + ROW_H + 16, bw, cachedSolkattuB, palette, r, totalRows, true);
                }

                if (r === totalRows - 1) {
                    html += `<circle cx="${barEndX - 15}" cy="${rowY + 10 + 86}" r="2.3" fill="${palette.noteColor}" />`;
                    html += `<circle cx="${barEndX - 15}" cy="${rowY + 10 + 102}" r="2.3" fill="${palette.noteColor}" />`;
                    html += `<circle cx="${barEndX - 15}" cy="${rowY + ROW_H + 16 + 86}" r="2.3" fill="${palette.noteColor}" />`;
                    html += `<circle cx="${barEndX - 15}" cy="${rowY + ROW_H + 16 + 102}" r="2.3" fill="${palette.noteColor}" />`;
                    html += `<line x1="${barEndX - 7}" y1="${rowY + 20}" x2="${barEndX - 7}" y2="${rowY + DUAL_H - 18}" stroke="${palette.staffColor}" stroke-width="2" />`;
                    html += `<line x1="${barEndX}" y1="${rowY + 20}" x2="${barEndX}" y2="${rowY + DUAL_H - 18}" stroke="${palette.noteColor}" stroke-width="4.5" />`;
                } else {
                    html += `<line x1="${barEndX}" y1="${rowY + 20}" x2="${barEndX}" y2="${rowY + DUAL_H - 18}" stroke="${palette.staffColor}" stroke-width="2" />`;
                }
            }
        } else {
            // VISTA DE PISTA ÚNICA EN SISTEMAS DE 4 TIEMPOS POR FILA (APILADOS VERTICALMENTE)
            const trackKey = state.activeTrack;
            const trackData = state.tracks[trackKey];
            const solMap = trackKey === 'B' ? cachedSolkattuB : cachedSolkattuA;
            const numBeats = trackData.length;
            const totalRows = Math.ceil(numBeats / BEATS_PER_ROW);
            totalHeight = totalRows * ROW_H + 10;

            const curNum = trackKey === 'B' ? sigNumB : sigNumA;
            const curDen = trackKey === 'B' ? sigDenB : sigDenA;

            for (let r = 0; r < totalRows; r++) {
                const startB = r * BEATS_PER_ROW;
                const endB = Math.min(numBeats, startB + BEATS_PER_ROW);
                const countInRow = endB - startB;
                const slots = numBeats < BEATS_PER_ROW ? numBeats : BEATS_PER_ROW;
                const bw = USABLE_W / slots;
                const rowY = r * ROW_H + 4;
                const contentRight = PAD_LEFT + countInRow * bw;
                const barEndX = contentRight + (r === totalRows - 1 ? 24 : 8);

                if (r > 0) {
                    html += `<line x1="16" y1="${rowY}" x2="${SVG_W - PAD_RIGHT + 24}" y2="${rowY}" stroke="${palette.staffColor}" stroke-width="1" opacity="0.35" />`;
                }

                // Línea de inicio del pentagrama + fraccionario de compás en la primera fila
                const staffStartX = r === 0 ? 16 : PAD_LEFT;
                html += `<line x1="${staffStartX}" y1="${rowY + 94}" x2="${barEndX}" y2="${rowY + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;

                if (r === 0) {
                    const isPolyTrackB = trackKey === 'B' && state.trackBMode === 'poly';
                    const polyBpm = getPolyrhythmBpmInfo();
                    html += `<line x1="16" y1="${rowY + 64}" x2="16" y2="${rowY + 124}" stroke="${palette.noteColor}" stroke-width="2.5" />`;
                    html += drawTimeSignature(sigX, rowY + 94, curNum, curDen, isPolyTrackB ? '#10b981' : palette.noteColor, !isPolyTrackB, isPolyTrackB ? `${polyBpm.b}:${polyBpm.a}` : null);
                }

                for (let bIdx = startB; bIdx < endB; bIdx++) {
                    const bx = PAD_LEFT + (bIdx - startB) * bw;
                    if (bIdx > startB) {
                        html += `<line x1="${bx}" y1="${rowY + 22}" x2="${bx}" y2="${rowY + 148}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" />`;
                    }
                    html += drawBeatInRect(trackData[bIdx], bIdx, trackKey, bx, rowY, bw, solMap, palette, r, totalRows, true);
                }

                if (r === totalRows - 1) {
                    html += `<circle cx="${barEndX - 16}" cy="${rowY + 85}" r="2.6" fill="${palette.noteColor}" />`;
                    html += `<circle cx="${barEndX - 16}" cy="${rowY + 103}" r="2.6" fill="${palette.noteColor}" />`;
                    html += `<line x1="${barEndX - 8}" y1="${rowY + 64}" x2="${barEndX - 8}" y2="${rowY + 124}" stroke="${palette.staffColor}" stroke-width="2" />`;
                    html += `<line x1="${barEndX}" y1="${rowY + 64}" x2="${barEndX}" y2="${rowY + 124}" stroke="${palette.noteColor}" stroke-width="4.5" />`;
                } else {
                    html += `<line x1="${barEndX}" y1="${rowY + 64}" x2="${barEndX}" y2="${rowY + 124}" stroke="${palette.staffColor}" stroke-width="2" />`;
                }
            }
        }

        // Cursores (playhead A y playhead B)
        html += `<line id="svg-playhead-A" class="svg-playhead" x1="0" y1="0" x2="0" y2="0" />`;
        html += `<line id="svg-playhead-B" class="svg-playhead" style="stroke:#10b981;" x1="0" y1="0" x2="0" y2="0" />`;

        dom.notationSvg.setAttribute('viewBox', `0 0 ${SVG_W} ${totalHeight}`);
        dom.notationSvg.innerHTML = html;
    }

    function updatePlayheadAndVerticalScroll(trackKey, coord, isLastBeatOfBar) {
        if (!state.cursorEnabled || !coord) return;
        const playhead = document.getElementById(`svg-playhead-${trackKey}`);
        if (playhead) {
            playhead.setAttribute('x1', coord.x);
            playhead.setAttribute('x2', coord.x);
            playhead.setAttribute('y1', coord.yTop);
            playhead.setAttribute('y2', coord.yBot);
            playhead.classList.add('visible');
        }

        // Aviso visual de sistema y retorno a Sam + auto-scroll vertical
        if (trackKey === 'A' || !(state.trackBEnabled && state.dualView)) {
            if (coord.totalRows > 1) {
                dom.systemCuePill.classList.remove('hidden');
                if (isLastBeatOfBar) {
                    dom.systemCuePill.textContent = '↻ RETORNO A SAM (T1)';
                } else {
                    dom.systemCuePill.textContent = `SISTEMA ${coord.row + 1} / ${coord.totalRows}`;
                }
                const wrapper = dom.svgWrapper;
                if (wrapper && wrapper.scrollHeight > wrapper.clientHeight + 8) {
                    const svgRect = dom.notationSvg.getBoundingClientRect();
                    const viewBoxH = dom.notationSvg.viewBox.baseVal.height || 1;
                    const scaleY = svgRect.height / viewBoxH;
                    const targetTop = Math.max(0, coord.yTop * scaleY - 16);
                    wrapper.scrollTo({ top: targetTop, behavior: 'smooth' });
                }
            } else {
                dom.systemCuePill.classList.add('hidden');
            }
        }
    }

    function highlightSVGNote(trackKey, beatIdx, noteIdx, noteState, isTrackB, durMs, isLastBeatOfBar) {
        const coord = svgNoteCoords.get(`${trackKey}-${beatIdx}-${noteIdx}`);
        updatePlayheadAndVerticalScroll(trackKey, coord, isLastBeatOfBar);

        const noteEl = document.getElementById(`svg-note-${trackKey}-${beatIdx}-${noteIdx}`);
        const konEl = document.getElementById(`svg-konnakol-${trackKey}-${beatIdx}-${noteIdx}`);
        const activeColor = isTrackB ? '#10b981' : '#3b82f6';
        const accentFlash = '#f59e0b';

        if (noteEl) {
            const origFill = noteEl.getAttribute('fill');
            noteEl.setAttribute('fill', noteState === 2 ? accentFlash : activeColor);
            noteEl.style.filter = 'drop-shadow(0 0 6px rgba(245, 158, 11, 0.7))';
            setTimeout(() => {
                if (noteEl) {
                    noteEl.setAttribute('fill', origFill);
                    noteEl.style.filter = '';
                }
            }, durMs);
        }

        if (konEl) {
            const origFill = konEl.getAttribute('fill');
            const origSize = konEl.getAttribute('font-size');
            konEl.setAttribute('fill', noteState === 2 ? accentFlash : activeColor);
            konEl.setAttribute('font-size', String(Number(origSize) + 2));
            setTimeout(() => {
                if (konEl) {
                    konEl.setAttribute('fill', origFill);
                    konEl.setAttribute('font-size', origSize);
                }
            }, durMs);
        }
    }

    function renderFocusDots() {
        let html = '';
        for (let i = 0; i < state.beatsPerBar; i++) {
            html += `<div id="focus-dot-${i}" class="focus-dot">${i + 1}</div>`;
        }
        dom.simpleTrackerRow.innerHTML = html;
    }

    function highlightFocusDot(beatIdx, isSam) {
        document.querySelectorAll('.focus-dot').forEach((el) => el.classList.remove('active', 'active-sam'));
        const dot = document.getElementById(`focus-dot-${beatIdx}`);
        if (dot) {
            dot.classList.add(isSam ? 'active-sam' : 'active');
            if (state.cursorEnabled && dom.simpleTracker && dom.simpleTracker.scrollWidth > dom.simpleTracker.clientWidth + 8) {
                const targetLeft = Math.max(0, dot.offsetLeft - dom.simpleTracker.clientWidth / 2 + dot.offsetWidth / 2);
                dom.simpleTracker.scrollTo({ left: targetLeft, behavior: 'smooth' });
            }
        }
    }

    // =========================================================================
    // 10. UI RENDERING & SINCRONIZACIÓN
    // =========================================================================
    function getItalianTempoLabel(bpm) {
        if (bpm < 40) return 'Larghissimo (20–39)';
        if (bpm <= 44) return 'Grave (40–44)';
        if (bpm <= 59) return 'Largo / Lento (45–59)';
        if (bpm <= 65) return 'Larghetto (60–65)';
        if (bpm <= 75) return 'Adagio (66–75)';
        if (bpm <= 91) return 'Andante (76–91)';
        if (bpm <= 107) return 'Andantino (92–107)';
        if (bpm <= 119) return 'Moderato (108–119)';
        if (bpm <= 131) return 'Allegretto (120–131)';
        if (bpm <= 155) return 'Allegro (132–155)';
        if (bpm <= 175) return 'Vivace (156–175)';
        if (bpm <= 199) return 'Presto (176–199)';
        return 'Prestissimo (200–400)';
    }

    function getLayaLabel(bpm) {
        if (bpm <= 46) return 'Vilamba Laya (Lento · 20–46 BPM)';
        if (bpm <= 68) return 'Madhya Laya (Medio · 47–68 BPM)';
        if (bpm <= 130) return 'Druta Laya (Rápido · 69–130 BPM)';
        return 'Ati-Druta Laya (Muy Rápido · 131–400 BPM)';
    }

    function syncBPMUI(bpm) {
        dom.bpmInput.value = bpm;
        dom.bpmSlider.value = clamp(bpm, 20, 400);
        if (dom.italianTempoTag) dom.italianTempoTag.textContent = getItalianTempoLabel(bpm);
        dom.layaTag.textContent = getLayaLabel(bpm);
        updateRatioPill();
        if (state.trackBEnabled && state.trackBMode === 'poly') {
            renderTrackTabs();
            renderNotationSVG();
        }
    }

    function updateBPM(val, resetTaps = true) {
        const parsed = parseInt(val, 10);
        if (isNaN(parsed)) return;
        state.currentBPM = clamp(parsed, 20, 400);
        if (resetTaps) tapTimes = [];
        syncBPMUI(state.currentBPM);
        saveState();
    }

    function updatePlayButtonUI() {
        if (isPlaying) {
            dom.btnPlay.classList.add('is-playing');
            dom.btnPlay.innerHTML = `
                <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
                <span>DETENER</span>`;
        } else {
            dom.btnPlay.classList.remove('is-playing');
            dom.btnPlay.innerHTML = `
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                <span>INICIAR</span>`;
        }
    }

    function updateSilenceAlertUI(isMuted, barNum) {
        if (!state.silenceOn) {
            dom.trainerAlert.classList.add('hidden');
            return;
        }
        dom.trainerAlert.classList.remove('hidden');
        if (isMuted) {
            dom.trainerAlert.textContent = `🔇 COMPÁS ${barNum}: SILENCIO ACTIVO — MANTÉN TU PULSO INTERNO`;
        } else {
            const modeTxt = state.silenceRandomMode
                ? 'Modo Aleatorio'
                : `${state.silencePlayBars} activos / ${state.silenceMuteBars} mudo`;
            dom.trainerAlert.textContent = `🔊 COMPÁS ${barNum}: AUDIO ACTIVO (${modeTxt})`;
        }
    }

    function updateSpeedAlertUI(barNum) {
        if (!state.speedTrainerOn) {
            dom.speedAlert.classList.add('hidden');
            return;
        }
        dom.speedAlert.classList.remove('hidden');
        if (state.currentBPM === state.speedTargetBPM) {
            dom.speedAlert.textContent = `🎯 META ALCANZADA: ${state.currentBPM} BPM`;
        } else {
            const rem = state.speedEveryBars - ((barNum - 1) % state.speedEveryBars);
            dom.speedAlert.textContent = `🚀 ACELERADOR: ${state.currentBPM} → ${state.speedTargetBPM} BPM (próximo cambio en ${rem} comp.)`;
        }
    }

    function updateRatioPill() {
        if (state.trackBEnabled && state.trackBMode === 'polymeter') {
            const info = getPolymeterSyncInfo();
            dom.ratioPill.textContent = `POLIMETRÍA ${info.a} vs ${info.b} · T1 cada ${info.lcmBeats}p (${info.barsA}A = ${info.barsB}B)`;
            dom.ratioPill.classList.remove('hidden');
            if (dom.polymeterInfo) {
                dom.polymeterInfo.textContent = `Tiempo 1 coincide cada ${info.lcmBeats} pulsos (${info.barsA} comp. de A = ${info.barsB} comp. de B)`;
                dom.polymeterInfo.classList.remove('hidden');
            }
        } else if (state.trackBEnabled && state.trackBMode === 'poly') {
            const poly = getPolyrhythmBpmInfo();
            dom.ratioPill.textContent = `POLIRRITMIA ${poly.b}:${poly.a} · A: ${poly.bpmA} BPM | B: ${poly.bpmBStr} BPM`;
            dom.ratioPill.classList.remove('hidden');
            if (dom.polymeterInfo) {
                dom.polymeterInfo.textContent = `Pista A: ${poly.bpmA} BPM · Pista B: ${poly.bpmBStr} BPM (proporción ${poly.b}:${poly.a})`;
                dom.polymeterInfo.classList.remove('hidden');
            }
        } else if (state.trackBEnabled) {
            dom.ratioPill.textContent = `DÚO SYNC (${state.beatsPerBar}T)`;
            dom.ratioPill.classList.remove('hidden');
            if (dom.polymeterInfo) dom.polymeterInfo.classList.add('hidden');
        } else {
            dom.ratioPill.classList.add('hidden');
            if (dom.polymeterInfo) dom.polymeterInfo.classList.add('hidden');
        }
    }

    function renderRoutineBanner() {
        if (!activeRoutine) {
            dom.routineBanner.classList.add('hidden');
            return;
        }
        const curLesson = TRAINING_CURRICULUM.find((l) => l.id === activeRoutine.items[activeRoutine.currentIndex]);
        const rem = activeRoutine.barsPerItem - activeRoutine.barsInCurrent;
        dom.routineBannerText.innerHTML = `<strong>RUTINA ACTIVA:</strong> ${escapeHtml(activeRoutine.name)} · Paso ${activeRoutine.currentIndex + 1}/${activeRoutine.items.length} (${curLesson ? escapeHtml(curLesson.title) : ''}) · <em>Faltan ${rem} comp.</em>`;
        dom.routineBanner.classList.remove('hidden');
    }

    function renderExerciseBanner() {
        const lesson =
            state.activeLessonId === '__random__'
                ? dynamicLesson
                : TRAINING_CURRICULUM.find((l) => l.id === state.activeLessonId);
        if (!lesson) {
            dom.exerciseBanner.classList.add('hidden');
            return;
        }
        dom.exBannerTitle.textContent = `${lesson.levelLabel} — ${lesson.title}`;
        dom.exBannerSource.textContent = lesson.source;
        dom.exBannerDesc.textContent = lesson.desc;
        dom.exBannerMethod.textContent = `Metodología: ${lesson.method}`;
        dom.exerciseBanner.classList.remove('hidden');
    }

    function renderTrackTabs() {
        dom.tabTrackA.classList.toggle('active-a', state.activeTrack === 'A');
        dom.tabTrackB.classList.toggle('active-b', state.activeTrack === 'B');
        dom.badgeTrackB.textContent = state.trackBEnabled ? 'ON' : 'OFF';
        dom.badgeTrackB.classList.toggle('is-on', state.trackBEnabled);

        if (state.trackBEnabled && state.dualView) {
            const bLen = state.trackBMode !== 'sync' ? state.trackBBeats : state.beatsPerBar;
            if (state.trackBMode === 'poly') {
                const poly = getPolyrhythmBpmInfo();
                dom.monitorTrackLabel.textContent = `VISTA DUAL · A (${poly.bpmA} BPM) + B (${poly.bpmBStr} BPM)`;
            } else {
                dom.monitorTrackLabel.textContent = `VISTA DUAL · PISTA A (${state.beatsPerBar}T) + PISTA B (${bLen}T)`;
            }
        } else if (state.activeTrack === 'A') {
            dom.monitorTrackLabel.textContent = `PISTA A · PRINCIPAL (${state.beatsPerBar}T · ${state.currentBPM} BPM)`;
        } else {
            const bLen = state.trackBMode !== 'sync' ? state.trackBBeats : state.beatsPerBar;
            if (state.trackBMode === 'poly') {
                const poly = getPolyrhythmBpmInfo();
                dom.monitorTrackLabel.textContent = `PISTA B · POLIRRITMIA ${poly.b}:${poly.a} (${poly.bpmBStr} BPM)`;
            } else {
                const modeLbl = state.trackBMode === 'polymeter' ? 'POLIMETRÍA' : 'SYNC';
                dom.monitorTrackLabel.textContent = `PISTA B · ${modeLbl} (${bLen}T · ${state.currentBPM} BPM)`;
            }
        }

        dom.btnToggleTrackB.textContent = state.trackBEnabled ? 'Silenciar Pista B' : 'Activar Pista B';
        dom.btnDualView.classList.toggle('hidden', !state.trackBEnabled);
        dom.btnDualView.classList.toggle('is-active', state.dualView);
        dom.btnDualView.textContent = state.dualView ? 'Vista Dual: ON' : 'Vista Dual';
        dom.trackBPolySection.classList.toggle('hidden', !state.trackBEnabled);
        dom.trackBBeatsRow.classList.toggle('hidden', state.trackBMode === 'sync');
        updateRatioPill();
    }

    function renderBeatTabs() {
        const trackData = getActiveTrackBeats();
        const activeClass = state.activeTrack === 'A' ? 'active-a' : 'active-b';
        let html = '';
        trackData.forEach((beat, idx) => {
            const total = beat.states.length;
            const isActive = idx === state.selectedBeatIndex;
            html += `<button type="button" class="beat-tab ${isActive ? activeClass : ''}" data-beat-tab="${idx}">
                T${idx + 1}
                <span class="beat-tab-sub">${total}n</span>
            </button>`;
        });
        dom.beatTabsContainer.innerHTML = html;
        dom.editingBeatTitle.textContent = `Editando Tiempo ${state.selectedBeatIndex + 1} (Pista ${state.activeTrack})`;
    }

    function renderEditor() {
        ensureTrackLengths();
        renderBeatTabs();
        const beat = getActiveTrackBeats()[state.selectedBeatIndex];
        if (!beat) return;

        dom.baseSelectors.querySelectorAll('.base-btn').forEach((btn) => {
            const val = parseInt(btn.dataset.base, 10);
            btn.classList.toggle('active', beat.base === val);
        });

        let nestedHtml = '';
        for (let b = 0; b < beat.base; b++) {
            const subVal = beat.subDivs[b];
            const label = beat.base === 1 ? 'Subdivisión (Gati)' : `Parte ${b + 1}`;
            nestedHtml += `
                <div class="nested-card">
                    <span class="nested-card-label">${label}</span>
                    <div class="counter-group">
                        <button type="button" class="square-btn nested-dec" data-part="${b}">−</button>
                        <span class="counter-val" style="font-size:16px;">${subVal}</span>
                        <button type="button" class="square-btn nested-inc" data-part="${b}">+</button>
                    </div>
                </div>`;
        }
        dom.nestedInputs.innerHTML = nestedHtml;

        let patHtml = '';
        beat.states.forEach((st, idx) => {
            let cls = 'step-normal';
            let sym = '•';
            if (st === 2) { cls = 'step-accent'; sym = '>'; }
            else if (st === 3) { cls = 'step-tie'; sym = '⌒'; }
            else if (st === 0) { cls = 'step-rest'; sym = '—'; }
            patHtml += `<button type="button" class="step-btn ${cls}" data-step="${idx}" title="Nota ${idx + 1}">${sym}</button>`;
        });
        dom.patternContainer.innerHTML = patHtml;
    }

    function syncAllUI() {
        ensureTrackLengths();
        document.body.classList.toggle('dark-mode', state.isDarkMode);
        document.body.classList.toggle('app-locked', state.isLocked);
        dom.btnLock.classList.toggle('is-locked', state.isLocked);
        dom.btnLock.querySelector('span').textContent = state.isLocked ? 'Bloqueado' : 'Bloquear';
        dom.btnTheme.querySelector('span').textContent = state.isDarkMode ? 'Modo Claro' : 'Modo Oscuro';

        dom.svgWrapper.classList.toggle('hidden', state.isFocusMode);
        dom.simpleTracker.classList.toggle('hidden', !state.isFocusMode);
        dom.btnFocusMode.classList.toggle('is-focus', state.isFocusMode);
        dom.btnFocusMode.textContent = state.isFocusMode ? 'Ver Partitura' : 'Modo Foco';
        dom.btnCursorToggle.classList.toggle('is-active', state.cursorEnabled);
        dom.btnCursorToggle.textContent = state.cursorEnabled ? 'Cursor: ON' : 'Cursor: OFF';
        dom.toggleCursor.checked = state.cursorEnabled;

        syncBPMUI(state.currentBPM);
        if (dom.selectMeter) dom.selectMeter.value = state.selectedMeter || 'custom';
        if (dom.toggleAbbrSig) dom.toggleAbbrSig.checked = state.abbrTimeSig;
        dom.beatsDisplay.textContent = state.beatsPerBar;
        dom.beatsBDisplay.textContent = state.trackBBeats;
        if (dom.selectTrackBMode) dom.selectTrackBMode.value = state.trackBMode;

        dom.volASlider.value = state.volA;
        dom.volBSlider.value = state.volB;
        dom.volPulseSlider.value = state.volPulse;
        dom.selectTimbre.value = state.soundTimbre;
        dom.toggleSolkattuVoice.checked = state.solkattuVoiceOn;
        dom.togglePitchDiff.checked = state.pitchDiff;

        dom.toggleFlash.checked = state.flashOn;
        dom.toggleVibrate.checked = state.vibrateOn;

        dom.toggleSilence.checked = state.silenceOn;
        dom.silenceConfig.classList.toggle('hidden', !state.silenceOn);
        dom.silencePlayInput.value = state.silencePlayBars;
        dom.silenceMuteInput.value = state.silenceMuteBars;
        dom.toggleSilenceRandom.checked = state.silenceRandomMode;

        dom.toggleSpeedTrainer.checked = state.speedTrainerOn;
        dom.speedConfig.classList.toggle('hidden', !state.speedTrainerOn);
        dom.speedStepInput.value = state.speedStepBPM;
        dom.speedEveryInput.value = state.speedEveryBars;
        dom.speedTargetInput.value = state.speedTargetBPM;

        renderRoutineBanner();
        renderExerciseBanner();
        renderTrackTabs();
        renderFocusDots();
        renderEditor();
        renderNotationSVG();
        updatePlayButtonUI();
    }

    // =========================================================================
    // 11. EDICIÓN DE TIEMPOS, TAP TEMPO Y RUTINAS
    // =========================================================================
    function cycleNoteState(trackKey, beatIdx, noteIdx) {
        if (state.isLocked) return;
        const beat = state.tracks[trackKey][beatIdx];
        if (!beat) return;
        const order = [2, 1, 3, 0];
        const nextIdx = (order.indexOf(beat.states[noteIdx]) + 1) % order.length;
        beat.states[noteIdx] = order[nextIdx];
        state.activeTrack = trackKey;
        state.selectedBeatIndex = beatIdx;
        renderTrackTabs();
        renderEditor();
        renderNotationSVG();
        saveState();
    }

    function setBeatBase(newBase) {
        if (state.isLocked) return;
        const beat = getActiveTrackBeats()[state.selectedBeatIndex];
        if (!beat) return;
        beat.base = newBase;
        beat.subDivs = Array(newBase).fill(1);
        beat.states = Array(newBase).fill(1).map((_, i) => (i === 0 ? 2 : 1));
        beat.syllableVariants = {};
        renderEditor();
        renderNotationSVG();
        saveState();
    }

    function changeSubDiv(partIdx, delta) {
        if (state.isLocked) return;
        const beat = getActiveTrackBeats()[state.selectedBeatIndex];
        if (!beat) return;
        const nextVal = clamp(beat.subDivs[partIdx] + delta, 1, 9);
        if (nextVal === beat.subDivs[partIdx]) return;
        beat.subDivs[partIdx] = nextVal;
        const total = beat.subDivs.reduce((a, b) => a + b, 0);
        beat.states = Array(total).fill(1).map((_, i) => (i === 0 ? 2 : 1));
        beat.syllableVariants = {};
        renderEditor();
        renderNotationSVG();
        saveState();
    }

    function cloneBeat(beat) {
        return {
            base: beat.base,
            subDivs: [...beat.subDivs],
            states: [...beat.states],
            syllableVariants: { ...(beat.syllableVariants || {}) }
        };
    }

    function handleTap() {
        const now = performance.now();
        dom.btnTap.classList.remove('tap-pulse');
        void dom.btnTap.offsetWidth;
        dom.btnTap.classList.add('tap-pulse');

        if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2500) {
            tapTimes = [];
        }
        tapTimes.push(now);
        if (tapTimes.length > MAX_TAPS) tapTimes.shift();

        if (tapTimes.length >= 2) {
            let sum = 0;
            for (let i = 1; i < tapTimes.length; i++) {
                sum += tapTimes[i] - tapTimes[i - 1];
            }
            const avgMs = sum / (tapTimes.length - 1);
            updateBPM(Math.round(60000 / avgMs), false);
        }
    }

    // =========================================================================
    // 12. CURRÍCULO, PROGRESO, GENERADOR ALEATORIO Y RUTINAS
    // =========================================================================
    function applyLessonSilent(lessonId) {
        const lesson = TRAINING_CURRICULUM.find((l) => l.id === lessonId);
        if (!lesson) return;
        state.beatsPerBar = lesson.beatsPerBar;
        state.selectedMeter = 'custom';
        state.timeSigNum = lesson.beatsPerBar;
        state.timeSigDen = 4;
        state.currentBPM = lesson.bpm;
        state.trackBEnabled = lesson.trackBEnabled;
        state.trackBMode = lesson.trackBMode;
        state.trackBBeats = lesson.trackBBeats;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = lesson.buildA();
        state.tracks.B = lesson.buildB();
        state.activeLessonId = lesson.id;
        if (lesson.trackBEnabled) state.dualView = true;
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);
    }

    function loadCurriculumLesson(lessonId) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;
        applyLessonSilent(lessonId);
        syncAllUI();
        saveState();
        closeAllModals();
    }

    function startRoutine(name, items, barsPerItem) {
        if (!items || items.length === 0) return;
        if (isPlaying) stopMetronome();
        activeRoutine = {
            name,
            items: [...items],
            barsPerItem: clamp(parseInt(barsPerItem, 10) || 4, 1, 64),
            currentIndex: 0,
            barsInCurrent: 0
        };
        applyLessonSilent(activeRoutine.items[0]);
        syncAllUI();
        saveState();
        closeAllModals();
        startMetronome();
    }

    function renderCurriculumModal() {
        const totalCount = TRAINING_CURRICULUM.length;
        const masteredCount = TRAINING_CURRICULUM.filter((l) => progress.mastered[l.id]).length;
        const pct = Math.round((masteredCount / totalCount) * 100);

        dom.progressText.textContent = `Progreso: ${masteredCount} / ${totalCount} ejercicios dominados (${pct}%)`;
        dom.progressTimeText.textContent = `Estudio hoy: ${Math.floor(progress.todayMinutes)} min · Total: ${Math.floor(progress.totalMinutes)} min`;
        dom.progressBarFill.style.width = `${pct}%`;

        const levels = [
            { id: 'all', label: `Todos (${totalCount})` },
            { id: '1', label: '1 · Gatis (6)' },
            { id: '2', label: '2 · Particiones (6)' },
            { id: '3', label: '3 · Polirritmia (8)' },
            { id: '4', label: '4 · Polipulsos (5)' },
            { id: '5', label: '5 · Jathi Bhedam (6)' },
            { id: '6', label: '6 · Nadai / Ciclos (6)' },
            { id: '7', label: '7 · Talas & Cadencias (6)' }
        ];

        dom.curriculumFilters.innerHTML = levels
            .map(
                (lv) =>
                    `<button type="button" class="pill-btn ${String(currentCurriculumFilter) === lv.id ? 'active' : ''}" data-filter="${lv.id}">${lv.label}</button>`
            )
            .join('');

        const filtered =
            currentCurriculumFilter === 'all'
                ? TRAINING_CURRICULUM
                : TRAINING_CURRICULUM.filter((l) => String(l.level) === String(currentCurriculumFilter));

        dom.curriculumGrid.innerHTML = filtered
            .map((l) => {
                const isM = !!progress.mastered[l.id];
                const bestBpm = progress.maxBpm[l.id];
                return `
            <div class="lesson-card ${isM ? 'is-mastered' : ''}">
                <div class="lesson-header">
                    <span class="lesson-tag">${l.levelLabel}</span>
                    <span class="lesson-source">${l.bpm} BPM · ${l.beatsPerBar}T${l.trackBEnabled && l.trackBMode === 'poly' ? ` (${l.trackBBeats}:${l.beatsPerBar})` : ''}</span>
                </div>
                <div class="lesson-title">${l.title}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span class="lesson-source">${l.source}</span>
                    ${bestBpm ? `<span class="lesson-bpm-badge">Máx: ${bestBpm} BPM</span>` : ''}
                </div>
                <p class="lesson-desc">${l.desc}</p>
                <div class="lesson-method"><strong>Metodología:</strong> ${l.method}</div>
                <div class="lesson-actions-row">
                    <button type="button" class="btn-emerald load-lesson-btn" data-lesson="${l.id}">Cargar</button>
                    <button type="button" class="master-toggle-btn ${isM ? 'active' : ''}" data-master="${l.id}">${isM ? '✓ Dominado' : 'Marcar'}</button>
                </div>
            </div>`;
            })
            .join('');
    }

    function renderRoutinesModal() {
        dom.builtinRoutinesList.innerHTML = BUILTIN_ROUTINES.map(
            (rt) => `
            <div class="routine-item">
                <div>
                    <div style="font-weight:800; font-size:13px;">${escapeHtml(rt.name)}</div>
                    <div style="font-size:11px; color:var(--text-muted);">${rt.items.length} ejercicios · ${rt.barsPerItem} compases cada uno</div>
                </div>
                <button type="button" class="btn-emerald start-builtin-routine" data-rt="${rt.id}">Iniciar Rutina</button>
            </div>`
        ).join('');

        if (dom.customRoutineSelect.options.length === 0) {
            dom.customRoutineSelect.innerHTML = TRAINING_CURRICULUM.map(
                (l) => `<option value="${l.id}">${escapeHtml(l.levelLabel)} — ${escapeHtml(l.title)}</option>`
            ).join('');
        }

        if (customRoutineQueue.length === 0) {
            dom.customRoutineList.innerHTML = `<p style="font-size:12px; color:var(--text-muted); text-align:center; padding:10px;">Agrega ejercicios arriba para armar tu sesión personalizada.</p>`;
        } else {
            dom.customRoutineList.innerHTML = customRoutineQueue
                .map((id, idx) => {
                    const l = TRAINING_CURRICULUM.find((x) => x.id === id);
                    return `
                <div class="routine-item">
                    <span style="font-size:12px; font-weight:700;">${idx + 1}. ${l ? escapeHtml(l.title) : id}</span>
                    <button type="button" class="mini-btn remove-routine-item" data-idx="${idx}" style="color:var(--accent-red);">Quitar</button>
                </div>`;
                })
                .join('');
        }
    }

    function pickRandom(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function generateRandomTraining(category, beatsChoice, difficulty) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const resolvedCat =
            category === 'any'
                ? pickRandom(['gati', 'partitions', 'poly', 'polypulse', 'jathi', 'nadai'])
                : category;

        const gatiPool =
            difficulty === 'basic'
                ? [2, 3, 4]
                : difficulty === 'intermediate'
                    ? [3, 4, 5, 6]
                    : [3, 4, 5, 7, 9];

        const numBeats =
            beatsChoice === 'auto'
                ? pickRandom(difficulty === 'basic' ? [4, 5, 6] : [4, 5, 6, 7, 8, 9, 12])
                : clamp(parseInt(beatsChoice, 10) || 4, 2, 16);

        let bpm = difficulty === 'basic' ? 60 : difficulty === 'intermediate' ? 50 : 42;
        let trackBEnabled = false;
        let trackBMode = 'sync';
        let trackBBeats = numBeats;
        let beatsA = [];
        let beatsB = buildPulseTrack(numBeats);
        let title = '';
        let desc = '';
        let method = '';

        if (resolvedCat === 'gati') {
            const seq = Array.from({ length: numBeats }, () => pickRandom(gatiPool));
            beatsA = seq.map((g) => createSimpleBeat(g));
            title = `Gati Bhedam Aleatorio (${seq.join('-')})`;
            desc = `Secuencia aleatoria de ${numBeats} tiempos alternando subdivisiones ${seq.join(', ')} matras por pulso.`;
            method = '1) Recita el Solkattu en Vilamba/Madhya Laya sin alterar el pulso guía. 2) Activa la Voz Solkattu si deseas referencia vocal.';
        } else if (resolvedCat === 'partitions') {
            const gati = pickRandom(difficulty === 'basic' ? [4, 5] : [5, 7, 9]);
            bpm = gati >= 7 ? 42 : 52;
            beatsA = Array.from({ length: numBeats }, () => {
                const st = Array(gati).fill(3);
                st[0] = 2;
                let pos = pickRandom([2, 3]);
                while (pos < gati) {
                    st[pos] = 2;
                    pos += pickRandom([2, 3]);
                }
                return createSimpleBeat(gati, st);
            });
            title = `Particiones Aleatorias en Gati ${gati} (${numBeats}T)`;
            desc = `Células aditivas con ligaduras internas sobre ${numBeats} tiempos en subdivisión de ${gati}.`;
            method = `1) Mantén la rejilla mental de ${gati} matras constante. 2) Canta únicamente los ataques en rojo sintiendo la duración de las ligaduras moradas.`;
        } else if (resolvedCat === 'poly') {
            const pairs =
                difficulty === 'basic'
                    ? [[3, 2], [2, 3], [3, 4], [4, 3]]
                    : difficulty === 'intermediate'
                        ? [[3, 4], [4, 3], [5, 3], [5, 4]]
                        : [[5, 3], [5, 4], [7, 3], [7, 4], [7, 5]];
            const [gati, bCount] = pickRandom(pairs);
            beatsA = buildCycleBeats(bCount, gati, bCount);
            trackBEnabled = true;
            trackBMode = 'poly';
            trackBBeats = gati;
            beatsB = buildPulseTrack(gati);
            bpm = gati >= 7 ? 42 : 48;
            state.beatsPerBar = bCount;
            title = `Ciclo Polirrítmico Aleatorio ${gati}:${bCount}`;
            desc = `${bCount} pulsos en Gati ${gati} (${gati * bCount} matras) agrupados en Jathi ${bCount}, con contrapulso real en Pista B (${gati}T).`;
            method = `1) Canta el Solkattu del Jathi (${bCount} sílabas) × ${gati} veces. 2) Usa Vista Dual para ver la alineación exacta y baja Pista B gradualmente.`;
        } else if (resolvedCat === 'polypulse') {
            const frame = pickRandom([3, 4]);
            const g1 = pickRandom([3, 4]);
            const g2 = pickRandom(g1 === 3 ? [4, 5, 7] : [5, 7]);
            beatsA = buildCycleBeats(frame, g1, frame);
            beatsB = buildCycleBeats(frame, g2, frame);
            trackBEnabled = true;
            trackBMode = 'sync';
            trackBBeats = frame;
            state.beatsPerBar = frame;
            bpm = g2 >= 7 ? 40 : 46;
            title = `Polipulso Vertical ${g2}:${g1}:${frame}`;
            desc = `Dos velocidades simultáneas en ${frame} tiempos: Pista A toca ${g1}:${frame} y Pista B toca ${g2}:${frame}.`;
            method = '1) Activa Vista Dual y escucha A y B por separado usando el mezclador. 2) Mézclalas y alterna tu atención entre ambas capas.';
        } else if (resolvedCat === 'jathi') {
            const gati = pickRandom(difficulty === 'basic' ? [3, 4] : [4, 5, 7]);
            const totalMatras = numBeats * gati;
            const groups = [];
            let rem = totalMatras;
            const maxG = difficulty === 'basic' ? 5 : 7;
            while (rem > 0) {
                if (rem <= maxG && (rem >= 2 || groups.length > 0)) {
                    groups.push(rem);
                    rem = 0;
                } else {
                    const g = clamp(2 + Math.floor(Math.random() * (maxG - 1)), 2, rem - 1);
                    groups.push(g);
                    rem -= g;
                }
            }
            beatsA = buildGroupedBar(numBeats, gati, groups);
            bpm = gati >= 5 ? 48 : 56;
            title = `Jathi Bhedam Aleatorio (${numBeats}T × ${gati} = ${totalMatras} matras)`;
            desc = `Agrupación asimétrica exacta: ${groups.join(' + ')} = ${totalMatras} matras que resuelven en el Sam (Tiempo 1).`;
            method = '1) Sigue el cursor a través de los sistemas de 4 tiempos cantando las frases Solkattu. 2) Mantén el pulso de la mano firme hasta aterrizar en el 1.';
        } else {
            const aBeats = pickRandom([2, 3, 4]);
            const bBeats = pickRandom(aBeats === 2 ? [3, 5] : aBeats === 3 ? [4, 5] : [3, 5]);
            const innerNadai = pickRandom(difficulty === 'basic' ? [2, 3] : [3, 4, 5]);
            state.beatsPerBar = aBeats;
            beatsA = buildPulseTrack(aBeats);
            trackBEnabled = true;
            trackBMode = 'poly';
            trackBBeats = bBeats;
            beatsB = Array.from({ length: bBeats }, () => createSimpleBeat(innerNadai));
            bpm = innerNadai >= 5 ? 40 : 46;
            title = `Ciclos Anidados: ${bBeats}:${aBeats} en Nadai ${innerNadai} (${bBeats * innerNadai}:${aBeats})`;
            desc = `Pista A marca ${aBeats} tiempos; Pista B crea un tempo ${bBeats}:${aBeats} donde cada pulso se subdivide en ${innerNadai}.`;
            method = `1) Siente primero el marco ${bBeats}:${aBeats}. 2) Activa Vista Dual para leer simultáneamente las subdivisiones de ${innerNadai}.`;
        }

        if (resolvedCat !== 'poly' && resolvedCat !== 'polypulse' && resolvedCat !== 'nadai') {
            state.beatsPerBar = numBeats;
        }
        state.selectedMeter = 'custom';
        state.timeSigNum = state.beatsPerBar;
        state.timeSigDen = 4;
        state.currentBPM = bpm;
        state.trackBEnabled = trackBEnabled;
        state.trackBMode = trackBMode;
        state.trackBBeats = trackBBeats;
        if (trackBEnabled) state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = beatsA;
        state.tracks.B = beatsB;

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Generador Aleatorio',
            title,
            source: 'Entrenamiento Dinámico',
            desc,
            method
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function renderPresetsModal() {
        const presets = getUserPresets();
        if (presets.length === 0) {
            dom.presetList.innerHTML = `<p style="font-size:12px; color:var(--text-muted); text-align:center; padding:18px;">Aún no has guardado presets propios. Configura un ritmo y guárdalo arriba.</p>`;
            return;
        }
        dom.presetList.innerHTML = presets
            .map(
                (p) => `
            <div class="preset-item">
                <div>
                    <div style="font-weight:800; font-size:13px;">${escapeHtml(p.name)}</div>
                    <div style="font-size:11px; color:var(--text-muted);">${p.state.currentBPM} BPM · ${p.state.beatsPerBar}T${p.state.trackBEnabled ? ' · Pista B ON' : ''}</div>
                </div>
                <div class="beat-tools">
                    <button type="button" class="btn-primary load-preset-btn" data-preset-id="${p.id}">Cargar</button>
                    <button type="button" class="mini-btn delete-preset-btn" data-preset-id="${p.id}" style="color:var(--accent-red);">Eliminar</button>
                </div>
            </div>`
            )
            .join('');
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function openModal(modalEl) {
        closeAllModals();
        modalEl.classList.add('open');
    }

    function closeAllModals() {
        dom.helpModal.classList.remove('open');
        dom.trainingModal.classList.remove('open');
        dom.routinesModal.classList.remove('open');
        dom.presetsModal.classList.remove('open');
    }

    // =========================================================================
    // 13. EVENT LISTENERS
    // =========================================================================
    function bindEvents() {
        dom.btnTraining.addEventListener('click', () => {
            renderCurriculumModal();
            openModal(dom.trainingModal);
        });
        dom.btnRoutines.addEventListener('click', () => {
            renderRoutinesModal();
            openModal(dom.routinesModal);
        });
        dom.btnPresets.addEventListener('click', () => {
            renderPresetsModal();
            openModal(dom.presetsModal);
        });
        dom.btnTheme.addEventListener('click', () => {
            state.isDarkMode = !state.isDarkMode;
            syncAllUI();
            saveState();
        });
        dom.btnLock.addEventListener('click', () => {
            state.isLocked = !state.isLocked;
            syncAllUI();
            saveState();
        });
        dom.btnReset.addEventListener('click', () => {
            if (!confirm('¿Reiniciar el metrónomo a la configuración inicial (4/4 a 60 BPM)?')) return;
            if (isPlaying) stopMetronome();
            activeRoutine = null;
            state.beatsPerBar = 4;
            state.trackBEnabled = false;
            state.trackBMode = 'sync';
            state.trackBBeats = 3;
            state.dualView = false;
            state.activeTrack = 'A';
            state.selectedBeatIndex = 0;
            state.tracks = {
                A: Array.from({ length: 4 }, () => createBeat(1)),
                B: Array.from({ length: 4 }, () => createBeat(1))
            };
            state.currentBPM = 60;
            state.activeLessonId = null;
            state.silenceOn = false;
            state.speedTrainerOn = false;
            syncAllUI();
            saveState();
        });
        dom.btnHelp.addEventListener('click', () => openModal(dom.helpModal));
        dom.btnCloseBanner.addEventListener('click', () => {
            state.activeLessonId = null;
            renderExerciseBanner();
            saveState();
        });

        // Routine banner controls
        dom.btnRoutineNext.addEventListener('click', () => {
            if (!activeRoutine) return;
            activeRoutine.barsInCurrent = 0;
            activeRoutine.currentIndex = (activeRoutine.currentIndex + 1) % activeRoutine.items.length;
            applyLessonSilent(activeRoutine.items[activeRoutine.currentIndex]);
            syncAllUI();
        });
        dom.btnRoutineStop.addEventListener('click', () => {
            activeRoutine = null;
            if (isPlaying) stopMetronome();
            renderRoutineBanner();
        });

        // Modals close
        dom.btnCloseHelp.addEventListener('click', closeAllModals);
        dom.btnCloseTraining.addEventListener('click', closeAllModals);
        dom.btnCloseRoutines.addEventListener('click', closeAllModals);
        dom.btnClosePresets.addEventListener('click', closeAllModals);
        [dom.helpModal, dom.trainingModal, dom.routinesModal, dom.presetsModal].forEach((m) => {
            m.addEventListener('click', (e) => {
                if (e.target === m) closeAllModals();
            });
        });

        // Track tabs & Monitor
        dom.tabTrackA.addEventListener('click', () => {
            state.activeTrack = 'A';
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.tabTrackB.addEventListener('click', () => {
            state.activeTrack = 'B';
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.btnToggleTrackB.addEventListener('click', () => {
            state.trackBEnabled = !state.trackBEnabled;
            syncAllUI();
            saveState();
        });
        dom.btnDualView.addEventListener('click', () => {
            state.dualView = !state.dualView;
            syncAllUI();
            saveState();
        });
        dom.btnFocusMode.addEventListener('click', () => {
            state.isFocusMode = !state.isFocusMode;
            syncAllUI();
            saveState();
        });
        dom.btnCursorToggle.addEventListener('click', () => {
            state.cursorEnabled = !state.cursorEnabled;
            syncAllUI();
            saveState();
        });
        dom.toggleCursor.addEventListener('change', (e) => {
            state.cursorEnabled = e.target.checked;
            syncAllUI();
            saveState();
        });

        // SVG interaction
        dom.notationSvg.addEventListener('click', (e) => {
            const sigTarget = e.target.closest('.interactive-timesig');
            if (sigTarget) {
                state.abbrTimeSig = !state.abbrTimeSig;
                syncAllUI();
                saveState();
                return;
            }
            if (state.isLocked) return;
            const textTarget = e.target.closest('.interactive-text');
            if (textTarget) {
                const tk = textTarget.dataset.track || state.activeTrack;
                const pb = parseInt(textTarget.dataset.phraseB, 10);
                const pg = parseInt(textTarget.dataset.phraseG, 10);
                const plen = parseInt(textTarget.dataset.phraseLen, 10);
                if (KONNAKOL_DICT[plen] && KONNAKOL_DICT[plen].length > 1) {
                    const beat = state.tracks[tk][pb];
                    if (beat) {
                        if (!beat.syllableVariants) beat.syllableVariants = {};
                        beat.syllableVariants[pg] = ((beat.syllableVariants[pg] || 0) + 1) % KONNAKOL_DICT[plen].length;
                        renderNotationSVG();
                        saveState();
                    }
                }
                return;
            }
            const noteTarget = e.target.closest('.interactive-note');
            if (noteTarget) {
                cycleNoteState(
                    noteTarget.dataset.track || state.activeTrack,
                    parseInt(noteTarget.dataset.beat, 10),
                    parseInt(noteTarget.dataset.note, 10)
                );
                return;
            }
            const hitbox = e.target.closest('.beat-hitbox');
            if (hitbox) {
                state.activeTrack = hitbox.dataset.track || state.activeTrack;
                state.selectedBeatIndex = parseInt(hitbox.dataset.beat, 10);
                renderTrackTabs();
                renderEditor();
                renderNotationSVG();
            }
        });

        // BPM
        dom.bpmInput.addEventListener('change', (e) => updateBPM(e.target.value, true));
        dom.bpmSlider.addEventListener('input', (e) => updateBPM(e.target.value, true));
        dom.bpmMinus.addEventListener('click', () => updateBPM(state.currentBPM - 1, true));
        dom.bpmPlus.addEventListener('click', () => updateBPM(state.currentBPM + 1, true));
        dom.btnTap.addEventListener('click', handleTap);

        // Beats & Polyrhythm
        dom.selectMeter.addEventListener('change', (e) => {
            const key = e.target.value;
            const preset = METER_PRESETS[key];
            if (!preset) {
                state.selectedMeter = 'custom';
                saveState();
                return;
            }
            state.selectedMeter = key;
            state.timeSigNum = preset.num;
            state.timeSigDen = preset.den;
            state.beatsPerBar = preset.beats;
            state.tracks.A = preset.build();
            state.selectedBeatIndex = 0;
            state.activeLessonId = null;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.toggleAbbrSig.addEventListener('change', (e) => {
            state.abbrTimeSig = e.target.checked;
            renderNotationSVG();
            saveState();
        });
        dom.beatsMinus.addEventListener('click', () => {
            if (state.beatsPerBar <= 1) return;
            state.beatsPerBar--;
            state.selectedMeter = 'custom';
            state.timeSigNum = state.beatsPerBar;
            state.timeSigDen = 4;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.beatsPlus.addEventListener('click', () => {
            if (state.beatsPerBar >= 16) return;
            state.beatsPerBar++;
            state.selectedMeter = 'custom';
            state.timeSigNum = state.beatsPerBar;
            state.timeSigDen = 4;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.selectTrackBMode.addEventListener('change', (e) => {
            state.trackBMode = e.target.value;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.beatsBMinus.addEventListener('click', () => {
            if (state.trackBBeats <= 1) return;
            state.trackBBeats--;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.beatsBPlus.addEventListener('click', () => {
            if (state.trackBBeats >= 16) return;
            state.trackBBeats++;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });

        // Mixer & Timbre
        dom.volASlider.addEventListener('input', (e) => { state.volA = parseFloat(e.target.value); saveState(); });
        dom.volBSlider.addEventListener('input', (e) => { state.volB = parseFloat(e.target.value); saveState(); });
        dom.volPulseSlider.addEventListener('input', (e) => { state.volPulse = parseFloat(e.target.value); saveState(); });
        dom.selectTimbre.addEventListener('change', (e) => { state.soundTimbre = e.target.value; saveState(); });
        dom.toggleSolkattuVoice.addEventListener('change', (e) => { state.solkattuVoiceOn = e.target.checked; saveState(); });
        dom.togglePitchDiff.addEventListener('change', (e) => { state.pitchDiff = e.target.checked; saveState(); });

        // Trainers
        dom.toggleFlash.addEventListener('change', (e) => { state.flashOn = e.target.checked; saveState(); });
        dom.toggleVibrate.addEventListener('change', (e) => { state.vibrateOn = e.target.checked; saveState(); });
        dom.toggleSilence.addEventListener('change', (e) => {
            state.silenceOn = e.target.checked;
            dom.silenceConfig.classList.toggle('hidden', !state.silenceOn);
            if (!state.silenceOn) dom.trainerAlert.classList.add('hidden');
            saveState();
        });
        dom.silencePlayInput.addEventListener('change', (e) => {
            state.silencePlayBars = clamp(parseInt(e.target.value, 10) || 3, 1, 16);
            e.target.value = state.silencePlayBars;
            saveState();
        });
        dom.silenceMuteInput.addEventListener('change', (e) => {
            state.silenceMuteBars = clamp(parseInt(e.target.value, 10) || 1, 1, 8);
            e.target.value = state.silenceMuteBars;
            saveState();
        });
        dom.toggleSilenceRandom.addEventListener('change', (e) => { state.silenceRandomMode = e.target.checked; saveState(); });

        dom.toggleSpeedTrainer.addEventListener('change', (e) => {
            state.speedTrainerOn = e.target.checked;
            dom.speedConfig.classList.toggle('hidden', !state.speedTrainerOn);
            if (!state.speedTrainerOn) dom.speedAlert.classList.add('hidden');
            saveState();
        });
        dom.speedStepInput.addEventListener('change', (e) => {
            state.speedStepBPM = clamp(parseInt(e.target.value, 10) || 4, 1, 30);
            e.target.value = state.speedStepBPM;
            saveState();
        });
        dom.speedEveryInput.addEventListener('change', (e) => {
            state.speedEveryBars = clamp(parseInt(e.target.value, 10) || 4, 1, 32);
            e.target.value = state.speedEveryBars;
            saveState();
        });
        dom.speedTargetInput.addEventListener('change', (e) => {
            state.speedTargetBPM = clamp(parseInt(e.target.value, 10) || 100, 20, 400);
            e.target.value = state.speedTargetBPM;
            saveState();
        });

        dom.btnPlay.addEventListener('click', togglePlay);

        // Editor
        dom.beatTabsContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-beat-tab]');
            if (!btn) return;
            state.selectedBeatIndex = parseInt(btn.dataset.beatTab, 10);
            renderEditor();
            renderNotationSVG();
        });
        dom.btnCopyBeat.addEventListener('click', () => {
            const beat = getActiveTrackBeats()[state.selectedBeatIndex];
            if (!beat) return;
            clipboardBeat = cloneBeat(beat);
            dom.btnCopyBeat.textContent = '¡Copiado!';
            setTimeout(() => (dom.btnCopyBeat.textContent = 'Copiar T'), 900);
        });
        dom.btnPasteBeat.addEventListener('click', () => {
            if (!clipboardBeat || state.isLocked) return;
            getActiveTrackBeats()[state.selectedBeatIndex] = cloneBeat(clipboardBeat);
            renderEditor();
            renderNotationSVG();
            saveState();
        });
        dom.btnApplyAllBeats.addEventListener('click', () => {
            if (state.isLocked) return;
            const trackData = getActiveTrackBeats();
            const src = trackData[state.selectedBeatIndex];
            if (!src) return;
            for (let i = 0; i < trackData.length; i++) trackData[i] = cloneBeat(src);
            renderEditor();
            renderNotationSVG();
            saveState();
        });
        dom.baseSelectors.addEventListener('click', (e) => {
            const btn = e.target.closest('.base-btn');
            if (!btn) return;
            setBeatBase(parseInt(btn.dataset.base, 10));
        });
        dom.nestedInputs.addEventListener('click', (e) => {
            const dec = e.target.closest('.nested-dec');
            if (dec) { changeSubDiv(parseInt(dec.dataset.part, 10), -1); return; }
            const inc = e.target.closest('.nested-inc');
            if (inc) changeSubDiv(parseInt(inc.dataset.part, 10), 1);
        });
        dom.patternContainer.addEventListener('click', (e) => {
            const stepBtn = e.target.closest('[data-step]');
            if (!stepBtn) return;
            cycleNoteState(state.activeTrack, state.selectedBeatIndex, parseInt(stepBtn.dataset.step, 10));
        });

        // Curriculum modal
        dom.curriculumFilters.addEventListener('click', (e) => {
            const pill = e.target.closest('[data-filter]');
            if (!pill) return;
            currentCurriculumFilter = pill.dataset.filter;
            renderCurriculumModal();
        });
        dom.curriculumGrid.addEventListener('click', (e) => {
            const loadBtn = e.target.closest('.load-lesson-btn');
            if (loadBtn) {
                loadCurriculumLesson(loadBtn.dataset.lesson);
                return;
            }
            const masterBtn = e.target.closest('.master-toggle-btn');
            if (masterBtn) {
                const id = masterBtn.dataset.master;
                progress.mastered[id] = !progress.mastered[id];
                saveProgress();
                renderCurriculumModal();
            }
        });
        dom.btnGenerateRandom.addEventListener('click', () => {
            generateRandomTraining(dom.randCategory.value, dom.randBeats.value, dom.randDifficulty.value);
        });

        // Routines modal
        dom.builtinRoutinesList.addEventListener('click', (e) => {
            const btn = e.target.closest('.start-builtin-routine');
            if (!btn) return;
            const rt = BUILTIN_ROUTINES.find((r) => r.id === btn.dataset.rt);
            if (rt) startRoutine(rt.name, rt.items, rt.barsPerItem);
        });
        dom.btnAddToRoutine.addEventListener('click', () => {
            const val = dom.customRoutineSelect.value;
            if (!val) return;
            customRoutineQueue.push(val);
            renderRoutinesModal();
        });
        dom.customRoutineList.addEventListener('click', (e) => {
            const btn = e.target.closest('.remove-routine-item');
            if (!btn) return;
            customRoutineQueue.splice(parseInt(btn.dataset.idx, 10), 1);
            renderRoutinesModal();
        });
        dom.btnStartCustomRoutine.addEventListener('click', () => {
            if (customRoutineQueue.length === 0) return;
            startRoutine('Rutina Personalizada', customRoutineQueue, dom.routineBarsInput.value);
        });

        // Presets modal
        dom.btnSavePreset.addEventListener('click', () => {
            const name = dom.presetNameInput.value.trim();
            if (!name) { dom.presetNameInput.focus(); return; }
            const presets = getUserPresets();
            presets.unshift({
                id: `p_${Date.now()}`,
                name,
                date: new Date().toISOString(),
                state: JSON.parse(JSON.stringify(state))
            });
            saveUserPresets(presets);
            dom.presetNameInput.value = '';
            renderPresetsModal();
        });
        dom.presetList.addEventListener('click', (e) => {
            const loadBtn = e.target.closest('.load-preset-btn');
            if (loadBtn) {
                const preset = getUserPresets().find((p) => p.id === loadBtn.dataset.presetId);
                if (!preset) return;
                if (isPlaying) stopMetronome();
                activeRoutine = null;
                state = { ...state, ...JSON.parse(JSON.stringify(preset.state)) };
                ensureTrackLengths();
                syncAllUI();
                saveState();
                closeAllModals();
                return;
            }
            const delBtn = e.target.closest('.delete-preset-btn');
            if (delBtn) {
                saveUserPresets(getUserPresets().filter((p) => p.id !== delBtn.dataset.presetId));
                renderPresetsModal();
            }
        });
        dom.btnExportPresets.addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(getUserPresets(), null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'metronomo_presets.json';
            a.click();
            URL.revokeObjectURL(url);
        });
        dom.btnImportPresets.addEventListener('click', () => dom.importFileInput.click());
        dom.importFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const imported = JSON.parse(reader.result);
                    if (!Array.isArray(imported)) throw new Error('Inválido');
                    saveUserPresets([...imported, ...getUserPresets()]);
                    renderPresetsModal();
                } catch {
                    alert('El archivo JSON no tiene un formato de presets válido.');
                }
            };
            reader.readAsText(file);
            e.target.value = '';
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeAllModals(); return; }
            const tag = document.activeElement && document.activeElement.tagName;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

            if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
            else if (e.key === 't' || e.key === 'T') { e.preventDefault(); handleTap(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); updateBPM(state.currentBPM + (e.shiftKey ? 5 : 1), true); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); updateBPM(state.currentBPM - (e.shiftKey ? 5 : 1), true); }
            else if (e.key === 'f' || e.key === 'F') { state.isFocusMode = !state.isFocusMode; syncAllUI(); saveState(); }
            else if (e.key === 'l' || e.key === 'L') { state.isLocked = !state.isLocked; syncAllUI(); saveState(); }
            else if (e.key === 'a' || e.key === 'A') { state.activeTrack = 'A'; syncAllUI(); }
            else if (e.key === 'b' || e.key === 'B') { state.activeTrack = 'B'; syncAllUI(); }
        });
    }

    // =========================================================================
    // 14. SPLASH INTRO (5s), PWA SERVICE WORKER E INICIALIZACIÓN
    // =========================================================================
    function initSplashIntro() {
        if (!dom.splashIntro) return;
        setTimeout(() => {
            dom.splashIntro.classList.add('splash-hidden');
            setTimeout(() => {
                if (dom.splashIntro) dom.splashIntro.style.display = 'none';
            }, 700);
        }, 4800);
    }

    function registerPWA() {
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }
    }

    loadState();
    loadProgress();
    bindEvents();
    syncAllUI();
    initSplashIntro();
    registerPWA();
})();
