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
    function getActiveMeasureBeats() {
        if (state.partitionMode && state.partitionMeterBeats) return state.partitionMeterBeats;
        if (state.numMeasures > 1 && state.beatsPerMeasure) return state.beatsPerMeasure;
        return null;
    }

    function getBeatsPerRow() {
        // Muestra la cantidad de compases horizontales elegida por el usuario (por defecto 4 compases por fila antes de bajar)
        const mBeats = getActiveMeasureBeats();
        if (mBeats) {
            const mPerRow = clamp(state.measuresPerRow || 4, 1, 8);
            return mBeats * mPerRow;
        }
        return 4;
    }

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
        Ja:  { f1: 720, f2: 1200, f3: 2560, f2Start: 2100, consType: 'fricative', consFreq: 3400, consGain: 0.34, nasal: false },
        Dim: { f1: 300, f2: 2180, f3: 2860, f2Start: 1850, consType: 'voiced',    consFreq: 1700, consGain: 0.24, nasal: true  },
        Nu:  { f1: 320, f2: 820,  f3: 2380, f2Start: 1550, consType: 'nasal',     consFreq: 1100, consGain: 0.12, nasal: true  },
        Te:  { f1: 490, f2: 1880, f3: 2640, f2Start: 1750, consType: 'plosive',   consFreq: 3900, consGain: 0.34, nasal: false }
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
        // Regla especial Solkattu para Jathi 7 según Gati:
        // Tisra (3 o 6) = var 0 (Ta-Ki-Da-Ta-Ke-Di-Mi), Chatusra (4) = var 1 (Ta-Ke-Di-Mi-Ta-Ki-Da), Khanda (5) = var 2 (Ta-Di-Ghi-Na-Ton-Ta-Ka)
        const jathi7Var = jathi === 7 ? (gati === 4 ? 1 : gati === 5 ? 2 : 0) : 0;

        for (let b = 0; b < numBeats; b++) {
            const states = [];
            const variants = {};
            for (let s = 0; s < gati; s++) {
                const isAcc = globalIdx % jathi === 0;
                states.push(isAcc ? 2 : 1);
                if (isAcc && jathi === 7 && jathi7Var > 0) {
                    variants[s] = jathi7Var;
                }
                globalIdx++;
            }
            const beat = createSimpleBeat(gati, states);
            beat.syllableVariants = variants;
            beats.push(beat);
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

    // Genera TODAS las particiones posibles (2^(n-1)) de una división n (3, 4, 5, 6, 7, 8)
    // Ordenadas pedagógicamente de mayor cantidad de ataques a menor (igual que la tabla de estudio)
    function getAllPartitions(n) {
        const results = [];
        const total = 1 << (n - 1);
        for (let mask = total - 1; mask >= 0; mask--) {
            const groups = [];
            let cur = 1;
            for (let bit = n - 2; bit >= 0; bit--) {
                if ((mask >> bit) & 1) {
                    groups.push(cur);
                    cur = 1;
                } else {
                    cur++;
                }
            }
            groups.push(cur);
            results.push(groups);
        }
        // Ordenar por número de ataques descendente (más notas -> menos notas)
        results.sort((a, b) => b.length - a.length);
        return results;
    }

    // Sílabas exactas de particiones (según la tabla estándar: ta, ki, te, ke, di, mi, dim, ghi, na, ton, ja, nu)
    const PARTITION_SHORT_WORDS = {
        1: ['ta'],
        2: ['ta', 'ke'],
        3: ['ta', 'ki', 'te'],
        4: ['ta', 'ke', 'di', 'mi'],
        5: ['ta', 'di', 'ghi', 'na', 'ton'],
        6: ['ta', 'ke', 'di', 'mi', 'ta', 'ke'],
        7: ['ta', 'ke', 'ta', 'di', 'ghi', 'na', 'ton'],
        8: ['ta', 'ke', 'di', 'mi', 'ta', 'ke', 'ja', 'nu'],
        9: ['ta', 'ke', 'di', 'mi', 'ta', 'di', 'ghi', 'na', 'ton']
    };

    function getPartitionSolkattu(groups) {
        if (!groups || groups.length === 0) return [];
        if (groups.length === 1) return ['ta'];
        if (groups.length === 2) {
            const [a, b] = groups;
            if (b === 1 || (a === 2 && b === 2)) return ['ta', 'ke'];
            return ['ta', 'dim'];
        }

        const out = [];
        let i = 0;
        while (i < groups.length) {
            if (groups[i] === 1) {
                let runEnd = i;
                while (runEnd < groups.length && groups[runEnd] === 1) runEnd++;
                const runLen = runEnd - i;
                if (runLen === 1) {
                    if (i === 0) {
                        out.push('ta');
                    } else {
                        out.push('ke');
                    }
                } else {
                    const words = PARTITION_SHORT_WORDS[runLen] || PARTITION_SHORT_WORDS[4];
                    out.push(...words.slice(0, runLen));
                }
                i = runEnd;
            } else {
                // Nota larga (duración >= 2)
                if (i === 0) {
                    out.push('ta');
                } else if (i === groups.length - 1 && out[out.length - 1] === 'dim') {
                    out.push('ta');
                } else {
                    out.push('dim');
                }
                i++;
            }
        }
        return out;
    }

    function partitionToBeat(n, groups) {
        const states = [];
        const allOnes = groups.every((g) => g === 1);
        if (allOnes) {
            for (let i = 0; i < n; i++) states.push(1);
        } else {
            groups.forEach((len) => {
                for (let i = 0; i < len; i++) {
                    states.push(i === 0 ? 1 : 3);
                }
            });
        }
        const beat = createSimpleBeat(n, states);
        beat.isPartition = true;
        return beat;
    }

    // Convierte una duración en matras ligadas a figuras musicales tradicionales (con puntillos y blancas en 2/2)
    function durationToTraditionalFigures(unitBeams, dur) {
        const mk = (b, dots, offset, tiedFromPrev = false) => ({
            beams: Math.max(0, b),
            hollow: b < 0,
            dots,
            offset,
            ...(tiedFromPrev ? { tiedFromPrev: true } : {})
        });
        if (dur <= 1) return [mk(unitBeams, 0, 0)];
        if (dur === 2) return [mk(unitBeams - 1, 0, 0)];
        if (dur === 3) return [mk(unitBeams - 1, 1, 0)];
        if (dur === 4) return [mk(unitBeams - 2, 0, 0)];
        if (dur === 5) {
            return [mk(unitBeams - 2, 0, 0), mk(unitBeams, 0, 4, true)];
        }
        if (dur === 6) return [mk(unitBeams - 2, 1, 0)];
        if (dur === 7) return [mk(unitBeams - 2, 2, 0)];
        if (dur === 8) return [mk(unitBeams - 3, 0, 0)];
        return [mk(unitBeams - 3, 0, 0), mk(unitBeams, 0, 8, true)];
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
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Ciclo 7:4 — Misra Gati / Jathi 4',
            source: 'Tabla Completa de Jathis',
            bpm: 42,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 7,
            desc: '4 pulsos en septillos (28 matras) agrupados de 4 en 4 (Ta-Ke-Di-Mi × 7). Polirritmo 7 contra 4.',
            method: '1) Comienza a 40-44 BPM. 2) Canta Ta-Ke-Di-Mi siete veces manteniendo los 4 pulsos en la mano. 3) Silencia Pista B gradualmente.',
            buildA: () => buildCycleBeats(4, 7, 4),
            buildB: () => buildPulseTrack(7)
        },
        // --- JATHIS COMPLETOS RESTANTES (15/15) ---
        {
            id: 'jathi-tisra-5',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Tisra (3) · Jathi 5 (3 acentos en 5 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 56,
            beatsPerBar: 5,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: '5 pulsos en tresillo (15 matras) acentuados cada 5 (Ta-Di-Ghi-Na-Ton × 3). Relación 3:5.',
            method: '1) Canta Ta-Di-Ghi-Na-Ton tres veces exactas sobre 5 tiempos en tresillo. 2) No acentúes los tiempos intermedios, solo los 3 inicios de Jathi 5.',
            buildA: () => buildCycleBeats(5, 3, 5),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'jathi-tisra-7',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Tisra (3) · Jathi 7 (3 acentos en 7 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 54,
            beatsPerBar: 7,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 3,
            desc: '7 pulsos en tresillo (21 matras) acentuados cada 7 (Ta-Ki-Da-Ta-Ke-Di-Mi × 3). Relación 3:7.',
            method: '1) Usa la sílaba de Jathi 7 para Tisra: Ta-Ki-Da-Ta-Ke-Di-Mi (3+4) repetida 3 veces hasta resolver en el Tiempo 1.',
            buildA: () => buildCycleBeats(7, 3, 7),
            buildB: () => buildPulseTrack(3)
        },
        {
            id: 'jathi-chatusra-5',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Chatusra (4) · Jathi 5 (4 acentos en 5 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 56,
            beatsPerBar: 5,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: '5 pulsos en semicorcheas (20 matras) acentuados cada 5 (Ta-Di-Ghi-Na-Ton × 4). Relación 4:5.',
            method: '1) Canta Ta-Di-Ghi-Na-Ton cuatro veces exactas sobre 5 tiempos. 2) Visualiza cómo cada acento se desplaza 1 semicorchea.',
            buildA: () => buildCycleBeats(5, 4, 5),
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'jathi-chatusra-7',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Chatusra (4) · Jathi 7 (4 acentos en 7 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 52,
            beatsPerBar: 7,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 4,
            desc: '7 pulsos en semicorcheas (28 matras) acentuados cada 7 (Ta-Ke-Di-Mi-Ta-Ki-Da × 4). Relación 4:7.',
            method: '1) Regla de Jathi 7 en Chatusra: usa Ta-Ke-Di-Mi-Ta-Ki-Da (4+3) repetida 4 veces exactas sobre 7 tiempos.',
            buildA: () => buildCycleBeats(7, 4, 7),
            buildB: () => buildPulseTrack(4)
        },
        {
            id: 'jathi-khanda-7',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Khanda (5) · Jathi 7 (5 acentos en 7 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 44,
            beatsPerBar: 7,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 5,
            desc: '7 pulsos en quintillos (35 matras) acentuados cada 7 (Ta-Di-Ghi-Na-Ton-Ta-Ka × 5). Relación 5:7.',
            method: '1) Regla de Jathi 7 en Khanda: usa Ta-Di-Ghi-Na-Ton-Ta-Ka (5+2) cinco veces exactas sobre 7 tiempos en Vilamba Laya.',
            buildA: () => buildCycleBeats(7, 5, 7),
            buildB: () => buildPulseTrack(5)
        },
        {
            id: 'jathi-misra-5',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Misra (7) · Jathi 5 (7 acentos en 5 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 42,
            beatsPerBar: 5,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 7,
            desc: '5 pulsos en septillos (35 matras) acentuados cada 5 (Ta-Di-Ghi-Na-Ton × 7). Polirritmo 7:5.',
            method: '1) Mantén 7 matras constantes por pulso y canta Ta-Di-Ghi-Na-Ton siete veces exactas hasta resolver en el Tiempo 1.',
            buildA: () => buildCycleBeats(5, 7, 5),
            buildB: () => buildPulseTrack(7)
        },
        {
            id: 'jathi-tisra2-4',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Tisra 2ª Vel. (6) · Jathi 4 (6 acentos en 4 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 46,
            beatsPerBar: 4,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 6,
            desc: '4 pulsos en seisillos (24 matras) acentuados cada 4 (Ta-Ke-Di-Mi × 6). Relación 6:4 (3:2 en doble velocidad).',
            method: '1) Canta Ta-Ke-Di-Mi seis veces sobre 4 tiempos en seisillo. 2) Observa que resuelve cada 2 tiempos (3 acentos por cada 2 pulsos).',
            buildA: () => buildCycleBeats(4, 6, 4),
            buildB: () => buildPulseTrack(6)
        },
        {
            id: 'jathi-tisra2-5',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Tisra 2ª Vel. (6) · Jathi 5 (6 acentos en 5 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 44,
            beatsPerBar: 5,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 6,
            desc: '5 pulsos en seisillos (30 matras) acentuados cada 5 (Ta-Di-Ghi-Na-Ton × 6). Polirritmo 6:5.',
            method: '1) Canta Ta-Di-Ghi-Na-Ton seis veces exactas sobre 5 tiempos en seisillo sin acentuar el pulso.',
            buildA: () => buildCycleBeats(5, 6, 5),
            buildB: () => buildPulseTrack(6)
        },
        {
            id: 'jathi-tisra2-7',
            level: 3,
            levelLabel: 'Nivel 3 · Polirritmia & Jathis',
            title: 'Tisra 2ª Vel. (6) · Jathi 7 (6 acentos en 7 tiempos)',
            source: 'Tabla Completa de Jathis',
            bpm: 42,
            beatsPerBar: 7,
            trackBEnabled: true,
            trackBMode: 'poly',
            trackBBeats: 6,
            desc: '7 pulsos en seisillos (42 matras) acentuados cada 7 (Ta-Ki-Da-Ta-Ke-Di-Mi × 6). Polirritmo 6:7.',
            method: '1) Canta Ta-Ki-Da-Ta-Ke-Di-Mi seis veces sobre 7 tiempos en seisillo manteniendo flujo ternario doble.',
            buildA: () => buildCycleBeats(7, 6, 7),
            buildB: () => buildPulseTrack(6)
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
    // unitFigure: 'quarter' (♩), 'half' (𝅗𝅥), 'eighth' (♪), 'dotted-quarter' (♩.), 'dotted-half' (𝅗𝅥.)
    const METER_PRESETS = {
        '2/4':      { num: 2,  den: 4, beats: 2,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1])] },
        '3/4':      { num: 3,  den: 4, beats: 3,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1]), createSimpleBeat(2, [1, 1])] },
        '4/4':      { num: 4,  den: 4, beats: 4,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => [createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1]), createSimpleBeat(2, [2, 1]), createSimpleBeat(2, [1, 1])] },
        '3/8':      { num: 3,  den: 8, beats: 3,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(3, [0]) },
        '2/2':      { num: 2,  den: 2, beats: 2,  unitFigure: 'half',           unitName: 'Blanca (𝅗𝅥)',              build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '3/2':      { num: 3,  den: 2, beats: 3,  unitFigure: 'half',           unitName: 'Blanca (𝅗𝅥)',              build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '4/2':      { num: 4,  den: 2, beats: 4,  unitFigure: 'half',           unitName: 'Blanca (𝅗𝅥)',              build: () => [createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1]), createSimpleBeat(4, [2, 1, 1, 1]), createSimpleBeat(4, [1, 1, 1, 1])] },
        '6/8':      { num: 6,  den: 8, beats: 2,  unitFigure: 'dotted-quarter', unitName: 'Negra con puntillo (♩.)', build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '9/8':      { num: 9,  den: 8, beats: 3,  unitFigure: 'dotted-quarter', unitName: 'Negra con puntillo (♩.)', build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '12/8':     { num: 12, den: 8, beats: 4,  unitFigure: 'dotted-quarter', unitName: 'Negra con puntillo (♩.)', build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1])] },
        '6/4':      { num: 6,  den: 4, beats: 2,  unitFigure: 'dotted-half',    unitName: 'Blanca con puntillo (𝅗𝅥.)',build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '9/4':      { num: 9,  den: 4, beats: 3,  unitFigure: 'dotted-half',    unitName: 'Blanca con puntillo (𝅗𝅥.)',build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [2, 1, 1])] },
        '12/4':     { num: 12, den: 4, beats: 4,  unitFigure: 'dotted-half',    unitName: 'Blanca con puntillo (𝅗𝅥.)',build: () => [createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1]), createSimpleBeat(3, [2, 1, 1]), createSimpleBeat(3, [1, 1, 1])] },
        '5/4-32':   { num: 5,  den: 4, beats: 5,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => buildPulseTrack(5, [0, 3]) },
        '5/4-23':   { num: 5,  den: 4, beats: 5,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => buildPulseTrack(5, [0, 2]) },
        '5/8-32':   { num: 5,  den: 8, beats: 5,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(5, [0, 3]) },
        '7/4-43':   { num: 7,  den: 4, beats: 7,  unitFigure: 'quarter',        unitName: 'Negra (♩)',               build: () => buildPulseTrack(7, [0, 4]) },
        '7/8-223':  { num: 7,  den: 8, beats: 7,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(7, [0, 2, 4]) },
        '7/8-322':  { num: 7,  den: 8, beats: 7,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(7, [0, 3, 5]) },
        '8/8-332':  { num: 8,  den: 8, beats: 8,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(8, [0, 3, 6]) },
        '9/8-2223': { num: 9,  den: 8, beats: 9,  unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(9, [0, 2, 4, 6]) },
        '10/8-3322':{ num: 10, den: 8, beats: 10, unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(10, [0, 3, 6, 8]) },
        '11/8-3332':{ num: 11, den: 8, beats: 11, unitFigure: 'eighth',         unitName: 'Corchea (♪)',             build: () => buildPulseTrack(11, [0, 3, 6, 9]) },
        '15/8':     { num: 15, den: 8, beats: 5,  unitFigure: 'dotted-quarter', unitName: 'Negra con puntillo (♩.)', build: () => Array.from({ length: 5 }, (_, i) => createSimpleBeat(3, [i === 0 || i === 3 ? 2 : 1, 1, 1])) }
    };

    function getCurrentBeatUnitMeta() {
        const preset = METER_PRESETS[state.selectedMeter];
        if (preset) return { figure: preset.unitFigure, name: preset.unitName };
        return { figure: 'quarter', name: 'Negra (♩)' };
    }

    function buildBeatUnitTrack(numBeats, meterBeats = null) {
        const meta = getCurrentBeatUnitMeta();
        return Array.from({ length: numBeats }, (_, i) => {
            const isDownbeat = meterBeats ? i % meterBeats === 0 : i === 0;
            const b = createSimpleBeat(1, [isDownbeat ? 2 : 1]);
            b.beatUnitFigure = meta.figure;
            return b;
        });
    }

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
        },
        {
            id: 'rt-tani',
            name: 'Tani Avartanam Completo (Solo Rítmico Progresivo)',
            barsPerItem: 4,
            items: ['tala-adi', 'gati-alt', 'jathi-chatusra-5', 'jathi-bhedam', 'anuloma-chatusra', 'yati-srotovaha', 'cadence-mukthayi']
        }
    ];

    let dynamicLesson = null;

    // =========================================================================
    // 4. ESTADO GLOBAL, PROGRESO Y RUTINA ACTIVA
    // =========================================================================
    let state = {
        beatsPerBar: 4,
        beatsPerMeasure: 4,
        numMeasures: 1,
        measuresPerRow: 4,
        selectedMeter: '4/4',
        timeSigNum: 4,
        timeSigDen: 4,
        abbrTimeSig: false,
        partitionMode: false,
        partitionMeterBeats: null,
        trackBEnabled: false,
        trackBAutoMode: true,
        trackBMode: 'sync', // 'sync' | 'polymeter' | 'poly'
        trackBBeats: 3,
        kriyaLabels: null, // Array de gestos Kriya cuando se carga un Tala Suladi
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
        panA: 0,
        panB: 0,
        soundTimbre: 'solkattu', // Pista A: solkattu | woodblock | clave | rimshot | cowbell | hihat | digital
        soundTimbreB: 'woodblock', // Pista B independiente: woodblock | solkattu | clave | rimshot | cowbell | hihat | digital
        solkattuVoiceOn: false,
        pitchDiff: true,
        droneOn: false,
        droneNote: 'C',
        droneVol: 0.25,
        countInBars: 0,
        swingPercent: 50,
        loopEnabled: false,
        loopStartBeat: 1,
        loopEndBeat: 4,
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
        scoreZoom: 100,
        activeLessonId: null
    };

    let progress = {
        mastered: {},
        maxBpm: {},
        evals: {},
        totalMinutes: 0,
        todayMinutes: 0,
        todayDate: new Date().toISOString().slice(0, 10),
        streakDays: 0,
        lastStudyDate: ''
    };

    // Plan de Práctica Guiada Progresiva (estrictamente desde Nivel 1 hasta Nivel 7)
    const GUIDED_STAGES = [
        { id: 1, name: 'Nivel 1 · Subdivisiones (Gatis)',           targetBpm: 58, items: ['gati-ladder', 'gati-alt', 'gati-odd-even'] },
        { id: 2, name: 'Nivel 2 · Particiones con Puntillos',       targetBpm: 56, items: ['part-chatusra', 'part-khanda', 'part-misra'] },
        { id: 3, name: 'Nivel 3 · Polirritmia (Jathis)',            targetBpm: 54, items: ['poly-3-2', 'poly-3-4', 'poly-4-3', 'jathi-chatusra-5', 'poly-5-4', 'poly-7-4'] },
        { id: 4, name: 'Nivel 4 · Polipulsos Verticales',           targetBpm: 48, items: ['duo-5-3-2', 'duo-4-5-3', 'duo-3-5-4', 'duo-7-4-3'] },
        { id: 5, name: 'Nivel 5 · Fraseo Asimétrico (Jathi Bhedam)',targetBpm: 54, items: ['mixed-12345', 'mixed-pyramid', 'jathi-bhedam-tisra', 'jathi-bhedam'] },
        { id: 6, name: 'Nivel 6 · Velocidades (Anuloma / Nadai)',   targetBpm: 50, items: ['anuloma-chatusra', 'anuloma-khanda', 'nadai-4-3-tisra', 'wheels-15-2'] },
        { id: 7, name: 'Nivel 7 · Ciclos y Cadencias (Talas/Yatis)',targetBpm: 62, items: ['tala-adi', 'tala-misra-chapu', 'tala-khanda-chapu', 'yati-srotovaha', 'cadence-mukthayi'] }
    ];

    let guidedSessionActive = false;
    let selectedEvalRating = null;
    let preRestSnapshotA = null;
    let isScoreFullscreen = false;
    let fsToolsHidden = false;
    let isCompare44_22 = false;
    let grooveSteps = [0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    let grooveClaveDir = '2-3';
    let grooveClaveB = false;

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
    let pannerA = null;
    let pannerB = null;
    let noiseBuffer = null;
    let glottalWave = null;
    let timerWorker = null;
    let wakeLockSentinel = null;
    let practiceTimerId = null;

    // Drone Runtime
    let droneNodes = null;

    // Precision Evaluator Runtime (Tap Pad)
    const scheduledHitTimes = [];
    let precisionHits = 0;
    let precisionExact = 0;

    let isPlaying = false;
    let countInRemaining = 0;
    let lastScrolledRow = -1;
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

            if (parsed.beatsPerBar) state.beatsPerBar = clamp(parsed.beatsPerBar, 1, 64);
            if (parsed.numMeasures) state.numMeasures = clamp(parsed.numMeasures, 1, 16);
            if (parsed.measuresPerRow) state.measuresPerRow = clamp(parsed.measuresPerRow, 1, 8);
            if (parsed.beatsPerMeasure) {
                state.beatsPerMeasure = clamp(parsed.beatsPerMeasure, 1, 29);
            } else {
                state.beatsPerMeasure = state.numMeasures > 1
                    ? Math.max(1, Math.round(state.beatsPerBar / state.numMeasures))
                    : state.beatsPerBar;
            }
            if (parsed.selectedMeter) state.selectedMeter = parsed.selectedMeter;
            if (parsed.timeSigNum) state.timeSigNum = parsed.timeSigNum;
            if (parsed.timeSigDen) state.timeSigDen = parsed.timeSigDen;
            if (parsed.abbrTimeSig !== undefined) state.abbrTimeSig = !!parsed.abbrTimeSig;
            if (parsed.partitionMode !== undefined) state.partitionMode = !!parsed.partitionMode;
            if (parsed.partitionMeterBeats !== undefined) state.partitionMeterBeats = parsed.partitionMeterBeats;
            if (parsed.trackBBeats) state.trackBBeats = clamp(parsed.trackBBeats, 1, 29);
            if (parsed.trackBAutoMode !== undefined) state.trackBAutoMode = !!parsed.trackBAutoMode;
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
            if (parsed.panA !== undefined) state.panA = clamp(parsed.panA, -1, 1);
            if (parsed.panB !== undefined) state.panB = clamp(parsed.panB, -1, 1);
            if (parsed.soundTimbre) state.soundTimbre = parsed.soundTimbre;
            if (parsed.soundTimbreB) state.soundTimbreB = parsed.soundTimbreB;
            if (parsed.solkattuVoiceOn !== undefined) state.solkattuVoiceOn = !!parsed.solkattuVoiceOn;
            if (parsed.pitchDiff !== undefined) state.pitchDiff = !!parsed.pitchDiff;
            if (parsed.droneNote) state.droneNote = parsed.droneNote;
            if (parsed.droneVol !== undefined) state.droneVol = clamp(parsed.droneVol, 0.05, 0.6);
            if (parsed.countInBars !== undefined) state.countInBars = clamp(parsed.countInBars, 0, 2);
            if (parsed.swingPercent !== undefined) state.swingPercent = clamp(parsed.swingPercent, 50, 75);
            if (parsed.loopEnabled !== undefined) state.loopEnabled = !!parsed.loopEnabled;
            if (parsed.loopStartBeat) state.loopStartBeat = clamp(parsed.loopStartBeat, 1, 64);
            if (parsed.loopEndBeat) state.loopEndBeat = clamp(parsed.loopEndBeat, 1, 64);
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
        loadFromUrlHash();
    }

    function loadFromUrlHash() {
        try {
            if (!location.hash || !location.hash.startsWith('#p=')) return;
            const b64 = decodeURIComponent(location.hash.slice(3));
            const json = decodeURIComponent(escape(atob(b64)));
            const shared = JSON.parse(json);
            if (shared && shared.tracks && Array.isArray(shared.tracks.A)) {
                state.beatsPerBar = clamp(shared.beatsPerBar || shared.tracks.A.length, 1, 64);
                state.numMeasures = clamp(shared.numMeasures || 1, 1, 16);
                state.beatsPerMeasure = clamp(shared.beatsPerMeasure || (state.numMeasures > 1 ? Math.round(state.beatsPerBar / state.numMeasures) : state.beatsPerBar), 1, 29);
                state.currentBPM = clamp(shared.currentBPM || 60, 20, 400);
                state.selectedMeter = shared.selectedMeter || 'custom';
                state.timeSigNum = shared.timeSigNum || state.beatsPerBar;
                state.timeSigDen = shared.timeSigDen || 4;
                state.trackBEnabled = !!shared.trackBEnabled;
                state.trackBMode = shared.trackBMode || 'sync';
                state.trackBBeats = clamp(shared.trackBBeats || 3, 1, 16);
                state.dualView = !!shared.dualView;
                state.partitionMode = !!shared.partitionMode;
                state.partitionMeterBeats = shared.partitionMeterBeats || null;
                state.tracks = shared.tracks;
                ensureTrackLengths();
            }
        } catch (e) {
            console.warn('Enlace compartido inválido:', e);
        }
    }

    function loadProgress() {
        try {
            const raw = localStorage.getItem(PROGRESS_KEY);
            if (raw) {
                const p = JSON.parse(raw);
                progress.mastered = p.mastered || {};
                progress.maxBpm = p.maxBpm || {};
                progress.evals = p.evals || {};
                progress.totalMinutes = Number(p.totalMinutes) || 0;
                progress.streakDays = Number(p.streakDays) || 0;
                progress.lastStudyDate = p.lastStudyDate || '';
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
        btnTutorial: $('btn-tutorial'),
        btnHelp: $('btn-help'),
        installModal: $('install-modal'),
        btnInstallDismiss: $('btn-install-dismiss'),
        btnTriggerNativeInstall: $('btn-trigger-native-install'),
        installManualHint: $('install-manual-hint'),
        mobileNavTabs: $('mobile-nav-tabs'),
        tourOverlay: $('tour-overlay'),
        tourStepBadge: $('tour-step-badge'),
        tourTitle: $('tour-title'),
        tourDesc: $('tour-desc'),
        tourTip: $('tour-tip'),
        tourDots: $('tour-dots'),
        btnTourClose: $('btn-tour-close'),
        btnTourPrev: $('btn-tour-prev'),
        btnTourNext: $('btn-tour-next'),
        // Banners
        guidedBanner: $('guided-banner'),
        guidedBannerText: $('guided-banner-text'),
        btnOpenEval: $('btn-open-eval'),
        btnGuidedStop: $('btn-guided-stop'),
        routineBanner: $('routine-banner'),
        routineBannerText: $('routine-banner-text'),
        btnRoutineNext: $('btn-routine-next'),
        btnRoutineStop: $('btn-routine-stop'),
        exerciseBanner: $('exercise-banner'),
        exBannerTitle: $('ex-banner-title'),
        exBannerSource: $('ex-banner-source'),
        exBannerDesc: $('ex-banner-desc'),
        exBannerMethod: $('ex-banner-method'),
        btnToggleBannerBody: $('btn-toggle-banner-body'),
        btnCloseBanner: $('btn-close-banner'),
        // Monitor
        monitorSection: $('monitor-section'),
        tabTrackA: $('tab-track-a'),
        tabTrackB: $('tab-track-b'),
        badgeTrackB: $('badge-track-b'),
        monitorTrackLabel: $('monitor-track-label'),
        ratioPill: $('ratio-pill'),
        systemCuePill: $('system-cue-pill'),
        btnZoomOut: $('btn-zoom-out'),
        btnZoomIn: $('btn-zoom-in'),
        btnQuickRests: $('btn-quick-rests'),
        btnQuickRestore: $('btn-quick-restore'),
        btnTogglePad: $('btn-toggle-pad'),
        btnToggleGroove: $('btn-toggle-groove'),
        cardPrecision: $('card-precision'),
        cardGroove: $('card-groove'),
        btnGrooveClaveDir: $('btn-groove-clave-dir'),
        btnGrooveClaveB: $('btn-groove-clave-b'),
        btnCloseGroove: $('btn-close-groove'),
        grooveGrid: $('groove-grid'),
        grooveAnalysis: $('groove-analysis'),
        btnDualView: $('btn-dual-view'),
        btnCursorToggle: $('btn-cursor-toggle'),
        btnToggleTrackB: $('btn-toggle-track-b'),
        btnFocusMode: $('btn-focus-mode'),
        btnFullscreenScore: $('btn-fullscreen-score'),
        fsToolbar: $('fs-toolbar'),
        fsBtnPlay: $('fs-btn-play'),
        fsBpmMinus: $('fs-bpm-minus'),
        fsBpmVal: $('fs-bpm-val'),
        fsBpmPlus: $('fs-bpm-plus'),
        fsZoomOut: $('fs-zoom-out'),
        fsZoomIn: $('fs-zoom-in'),
        fsBtnRests: $('fs-btn-rests'),
        fsBtnRestore: $('fs-btn-restore'),
        fsBtnPad: $('fs-btn-pad'),
        fsBtnHideTools: $('fs-btn-hide-tools'),
        fsBtnExit: $('fs-btn-exit'),
        fsBtnShowTools: $('fs-btn-show-tools'),
        btnPrint: $('btn-print'),
        btnExportMidi: $('btn-export-midi'),
        btnShareUrl: $('btn-share-url'),
        printMeta: $('print-meta'),
        svgWrapper: $('svg-scroll-wrapper'),
        notationSvg: $('notation-svg'),
        simpleTracker: $('simple-beat-tracker'),
        simpleTrackerRow: $('simple-tracker-row'),
        countinAlert: $('countin-alert'),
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
        measuresDisplay: $('measures-display'),
        measuresMinus: $('measures-minus'),
        measuresPlus: $('measures-plus'),
        mprowDisplay: $('mprow-display'),
        mprowMinus: $('mprow-minus'),
        mprowPlus: $('mprow-plus'),
        btnConvert4422: $('btn-convert-44-22'),
        btnCompare4422: $('btn-compare-44-22'),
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
        panASlider: $('pan-a'),
        panBSlider: $('pan-b'),
        btnPanSplit: $('btn-pan-split'),
        selectTimbre: $('select-timbre'),
        selectTimbreB: $('select-timbre-b'),
        toggleSolkattuVoice: $('toggle-solkattu-voice'),
        togglePitchDiff: $('toggle-pitch-diff'),
        toggleDrone: $('toggle-drone'),
        droneConfig: $('drone-config'),
        selectDroneNote: $('select-drone-note'),
        droneVolSlider: $('drone-vol'),
        // Trainers
        selectCountIn: $('select-count-in'),
        swingSlider: $('swing-slider'),
        swingVal: $('swing-val'),
        toggleLoopAB: $('toggle-loop-ab'),
        loopABConfig: $('loop-ab-config'),
        loopStartInput: $('loop-start-input'),
        loopEndInput: $('loop-end-input'),
        toggleCursor: $('toggle-cursor'),
        toggleFlash: $('toggle-flash'),
        toggleVibrate: $('toggle-vibrate'),
        // Precision Evaluator
        precisionNeedle: $('precision-needle'),
        precisionMs: $('precision-ms'),
        precisionAcc: $('precision-acc'),
        btnPrecisionPad: $('btn-precision-pad'),
        btnPrecisionReset: $('btn-precision-reset'),
        toggleSilence: $('toggle-silence'),
        silenceConfig: $('silence-config'),
        silencePlayInput: $('silence-play-bars'),
        silenceMuteInput: $('silence-mute-bars'),
        toggleSilenceRandom: $('toggle-silence-random'),
        btnRandomNoteRests: $('btn-random-note-rests'),
        btnRestoreNoteRests: $('btn-restore-note-rests'),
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
        gamificationBar: $('gamification-bar'),
        guidedNextSummary: $('guided-next-summary'),
        guidedStagesGrid: $('guided-stages-grid'),
        btnStartGuided: $('btn-start-guided'),
        btnToggleEvalReport: $('btn-toggle-eval-report'),
        btnResetGuidedAll: $('btn-reset-guided-all'),
        guidedEvalReport: $('guided-eval-report'),
        curriculumFilters: $('curriculum-filters'),
        curriculumGrid: $('curriculum-grid'),
        partDivSelect: $('part-div-select'),
        partSetsRow: $('part-sets-row'),
        btnPartRandom: $('btn-part-random'),
        jathiGatiA: $('jathi-gati-a'),
        jathiValA: $('jathi-val-a'),
        btnLoadSingleJathi: $('btn-load-single-jathi'),
        jathiGatiB: $('jathi-gati-b'),
        jathiValB: $('jathi-val-b'),
        btnLoadVerticalJathi: $('btn-load-vertical-jathi'),
        resourceHelpModal: $('resource-help-modal'),
        resourceHelpTitle: $('resource-help-title'),
        resourceHelpSubtitle: $('resource-help-subtitle'),
        resourceHelpBody: $('resource-help-body'),
        btnCloseResourceHelp: $('btn-close-resource-help'),
        evalModal: $('eval-modal'),
        evalExerciseName: $('eval-exercise-name'),
        evalRatingGroup: $('eval-rating-group'),
        evalChkSolkattu: $('eval-chk-solkattu'),
        evalChkPulse: $('eval-chk-pulse'),
        evalChkSilence: $('eval-chk-silence'),
        evalAdviceBox: $('eval-advice-box'),
        btnCloseEval: $('btn-close-eval'),
        btnEvalCancel: $('btn-eval-cancel'),
        btnEvalSubmit: $('btn-eval-submit'),
        // Laboratorio Avanzado (35 Talas, Mukthayi, 6 Yatis, Trikala, Atita/Anagata)
        talaFamily: $('tala-family'),
        talaJathi: $('tala-jathi'),
        talaGati: $('tala-gati'),
        btnLoadTala35: $('btn-load-tala35'),
        mukBeats: $('muk-beats'),
        mukGati: $('muk-gati'),
        mukPhrase: $('muk-phrase'),
        mukGap: $('muk-gap'),
        btnCalcMukthayi: $('btn-calc-mukthayi'),
        yatiType: $('yati-type'),
        btnLoadYati: $('btn-load-yati'),
        btnLoadTrikala: $('btn-load-trikala'),
        btnLoadAtita: $('btn-load-atita'),
        btnLoadAnagata: $('btn-load-anagata'),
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

        if (audioCtx.createStereoPanner) {
            pannerA = audioCtx.createStereoPanner();
            pannerA.pan.setValueAtTime(state.panA, audioCtx.currentTime);
            pannerA.connect(sessionGain);

            pannerB = audioCtx.createStereoPanner();
            pannerB.pan.setValueAtTime(state.panB, audioCtx.currentTime);
            pannerB.connect(sessionGain);
        } else {
            pannerA = sessionGain;
            pannerB = sessionGain;
        }
    }

    function getTrackDest(isTrackB, isPulse = false) {
        if (isPulse) return sessionGain;
        return isTrackB ? (pannerB || sessionGain) : (pannerA || sessionGain);
    }

    // Dron / Pedal de Referencia (Tanpura armónica cálida)
    const DRONE_FREQS = {
        C: 130.81, 'C#': 138.59, D: 146.83, 'D#': 155.56, E: 164.81, F: 174.61,
        'F#': 185.00, G: 196.00, 'G#': 207.65, A: 220.00, 'A#': 233.08, B: 246.94
    };

    function startDrone() {
        stopDrone();
        initAudio();
        const baseFreq = DRONE_FREQS[state.droneNote] || 130.81;
        const master = audioCtx.createGain();
        master.gain.setValueAtTime(0.001, audioCtx.currentTime);
        master.gain.linearRampToValueAtTime(state.droneVol * 0.45, audioCtx.currentTime + 0.35);

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(780, audioCtx.currentTime);

        const ratios = [
            { mult: 1.0, type: 'sawtooth', gain: 0.42 },
            { mult: 1.5, type: 'triangle', gain: 0.28 },
            { mult: 2.0, type: 'sine',     gain: 0.22 }
        ];
        const oscs = ratios.map((r) => {
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = r.type;
            osc.frequency.setValueAtTime(baseFreq * r.mult, audioCtx.currentTime);
            g.gain.setValueAtTime(r.gain, audioCtx.currentTime);
            osc.connect(g);
            g.connect(filter);
            osc.start();
            return osc;
        });

        filter.connect(master);
        master.connect(audioCtx.destination);
        droneNodes = { oscs, master, filter };
    }

    function stopDrone() {
        if (!droneNodes) return;
        const { oscs, master } = droneNodes;
        droneNodes = null;
        try {
            const now = audioCtx ? audioCtx.currentTime : 0;
            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(master.gain.value, now);
            master.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
            setTimeout(() => {
                oscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch {} });
                try { master.disconnect(); } catch {}
            }, 180);
        } catch {}
    }

    function updateDroneLive() {
        if (!state.droneOn) { stopDrone(); return; }
        if (!droneNodes) { startDrone(); return; }
        const baseFreq = DRONE_FREQS[state.droneNote] || 130.81;
        const now = audioCtx.currentTime;
        const mults = [1.0, 1.5, 2.0];
        droneNodes.oscs.forEach((o, i) => o.frequency.setTargetAtTime(baseFreq * mults[i], now, 0.04));
        droneNodes.master.gain.setTargetAtTime(state.droneVol * 0.45, now, 0.05);
    }

    function playSolkattuVoice(time, syllable, isAccent, isTrackB, isMuted, noteDurSec = 0.14, isTied = false) {
        if (isMuted || !audioCtx || !sessionGain || !syllable || syllable === '—') return;
        const trackVol = isTrackB ? state.volB : state.volA;
        if (trackVol <= 0.01) return;

        const sylKey = syllable.charAt(0).toUpperCase() + syllable.slice(1).toLowerCase();
        const spec = SYLLABLE_FORMANTS[sylKey] || SYLLABLE_FORMANTS.Ta;
        const maxVoiceDur = isTied ? 1.85 : (spec.nasal ? 0.19 : 0.155);
        const dur = clamp(noteDurSec * (isTied ? 0.86 : 0.78), 0.068, maxVoiceDur);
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

        const dest = getTrackDest(isTrackB, false);
        warmth.connect(voiceEnv);
        voiceEnv.connect(dest);

        // Micro-reflexión de sala (18 ms muy suave) para sensación acústica orgánica
        const roomDelay = audioCtx.createDelay(0.05);
        roomDelay.delayTime.setValueAtTime(0.018, voiceStart);
        const roomGain = audioCtx.createGain();
        roomGain.gain.setValueAtTime(0.16, voiceStart);
        voiceEnv.connect(roomDelay);
        roomDelay.connect(roomGain);
        roomGain.connect(dest);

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

    function playTone(time, type, isTrackB = false, isSam = false, isMuted = false, syllable = '', noteDurSec = 0.14, isTied = false) {
        if (isMuted || !audioCtx || !sessionGain) return;

        let trackVol = type === 'pulse' ? state.volPulse : (isTrackB ? state.volB : state.volA);
        if (trackVol <= 0.01) return;

        // Click de cuenta previa (Count-in)
        if (type === 'countin') {
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(isSam ? 1760 : 1320, time);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(0.65, time + 0.002);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
            osc.connect(g);
            g.connect(sessionGain);
            osc.start(time);
            osc.stop(time + 0.05);
            return;
        }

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
        const timbre = isTrackB ? (state.soundTimbreB || 'woodblock') : state.soundTimbre;

        // Si el timbre de esta pista es "solkattu" solo reproduce voz formante
        if (timbre === 'solkattu') {
            playSolkattuVoice(time, syllable || 'Ta', isAccent, isTrackB, isMuted, noteDurSec, isTied);
            return;
        }

        // Si el interruptor "Voz Solkattu" está activo, superpone la voz a la percusión
        if (state.solkattuVoiceOn && syllable) {
            playSolkattuVoice(time, syllable, isAccent, isTrackB, isMuted, noteDurSec, isTied);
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
        const dest = getTrackDest(isTrackB, false);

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
            g.connect(dest);
            osc.start(time);
            osc.stop(time + 0.05);
            triggerNoiseTransient(time, 3200, 1.5, amp * 0.25, 0.015, 'bandpass', dest);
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
            g.connect(dest);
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
            g.connect(dest);
            osc.start(time);
            osc.stop(time + 0.045);
            triggerNoiseTransient(time, 2600, 2.2, amp * 0.75, 0.032, 'bandpass', dest);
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
            g.connect(dest);
            return;
        }

        if (timbre === 'hihat') {
            const freq = (isTrackB ? 5500 : 7800) * (isAccent ? 1.1 : 0.9);
            triggerNoiseTransient(time, freq, 1.0, amp * 0.85, isAccent ? 0.055 : 0.025, 'highpass', dest);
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
        g.connect(dest);
        osc.start(time);
        osc.stop(time + 0.032);
    }

    function triggerNoiseTransient(time, freq, q, gainVal, duration, filterType = 'bandpass', destNode = null) {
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
        g.connect(destNode || sessionGain);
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

        const activeMeasureBeats = getActiveMeasureBeats();
        const isSam = activeMeasureBeats
            ? beatIdx % activeMeasureBeats === 0
            : beatIdx === 0;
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
        const swingRatio = (state.swingPercent - 50) / 50; // 0.0 en 50%, 0.32 en 66%, 0.50 en 75%

        for (let b = 0; b < beat.base; b++) {
            const subCount = beat.subDivs[b];
            const subDur = baseDur / subCount;
            const applySwingToSub = swingRatio > 0 && (subCount === 2 || subCount === 4);
            const applySwingToBase = swingRatio > 0 && beat.base === 2 && subCount === 1 && b === 1;

            for (let s = 0; s < subCount; s++) {
                let swingShift = 0;
                if (applySwingToSub && s % 2 === 1) swingShift = subDur * swingRatio;
                else if (applySwingToBase) swingShift = baseDur * swingRatio * 0.5;

                const noteTime = startTime + b * baseDur + s * subDur + swingShift;
                const noteState = beat.states[globalNoteIdx];
                const capturedIdx = globalNoteIdx;
                const solObj = solMap.get(`${beatIdx}-${capturedIdx}`);
                const syllable = solObj ? solObj.text : '';

                // Registrar tiempos objetivo de Pista A para el Evaluador de Precisión (ms)
                if (!isTrackB && (noteState === 1 || noteState === 2)) {
                    scheduledHitTimes.push(noteTime);
                    if (scheduledHitTimes.length > 64) scheduledHitTimes.shift();
                }

                // Calcular duración real prolongada si le siguen ligaduras (state === 3) en este tiempo o en el siguiente
                let totalNoteDur = subDur;
                let isTiedNote = false;
                if (noteState === 1 || noteState === 2) {
                    let lookIdx = capturedIdx + 1;
                    while (lookIdx < beat.states.length && beat.states[lookIdx] === 3) {
                        totalNoteDur += subDur;
                        isTiedNote = true;
                        lookIdx++;
                    }
                    // Si la ligadura llega hasta el final del tiempo actual, continúa sumando tiempos siguientes ligados
                    if (lookIdx === beat.states.length) {
                        let nextB = (beatIdx + 1) % trackArr.length;
                        let safety = 0;
                        while (safety < trackArr.length) {
                            const nb = trackArr[nextB];
                            if (!nb || !nb.states || nb.states[0] !== 3) break;
                            const nbSubDur = beatDuration / Math.max(1, nb.states.length);
                            let k = 0;
                            while (k < nb.states.length && nb.states[k] === 3) {
                                totalNoteDur += nbSubDur;
                                isTiedNote = true;
                                k++;
                            }
                            if (k < nb.states.length) break;
                            nextB = (nextB + 1) % trackArr.length;
                            safety++;
                        }
                    }
                }

                // Las notas ligadas (3) y silencios (0) NUNCA disparan nuevo ataque sonoro ni objetivo del Pad
                if (noteState === 2) {
                    playTone(noteTime, 'accent', isTrackB, isSam && capturedIdx === 0, isMuted, syllable, totalNoteDur, isTiedNote);
                } else if (noteState === 1) {
                    playTone(noteTime, 'normal', isTrackB, false, isMuted, syllable, totalNoteDur, isTiedNote);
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

    function getLoopBounds() {
        if (!state.loopEnabled) return { start: 0, end: state.beatsPerBar - 1 };
        const s = clamp((state.loopStartBeat || 1) - 1, 0, state.beatsPerBar - 1);
        const e = clamp((state.loopEndBeat || state.beatsPerBar) - 1, s, state.beatsPerBar - 1);
        return { start: s, end: e };
    }

    function scheduler() {
        while (nextBeatTimeA < audioCtx.currentTime + LOOKAHEAD_SEC) {
            const beatDurA = 60.0 / state.currentBPM;

            // 0. Cuenta Previa (Count-in) antes de empezar el compás 1
            if (countInRemaining > 0) {
                const ciBarLen = getActiveMeasureBeats() || state.beatsPerBar;
                const totalCI = state.countInBars * ciBarLen;
                const ciBeatNum = ((totalCI - countInRemaining) % ciBarLen) + 1;
                const isFirstCI = ciBeatNum === 1;
                playTone(nextBeatTimeA, 'countin', false, isFirstCI, false);
                const capturedRem = countInRemaining;
                scheduleVisualCallback(nextBeatTimeA, () => {
                    if (dom.countinAlert) {
                        dom.countinAlert.classList.remove('hidden');
                        dom.countinAlert.textContent = `⏱ CUENTA PREVIA: ${ciBeatNum} / ${ciBarLen} (faltan ${capturedRem})`;
                    }
                });
                countInRemaining--;
                if (countInRemaining === 0) {
                    scheduleVisualCallback(nextBeatTimeA + beatDurA * 0.9, () => {
                        if (dom.countinAlert) dom.countinAlert.classList.add('hidden');
                    });
                }
                nextBeatTimeA += beatDurA;
                continue;
            }

            const loop = getLoopBounds();
            if (currentBeatA < loop.start || currentBeatA > loop.end) currentBeatA = loop.start;

            // En Modo Particiones o Multi-Compás, el Entrenador de Silencios cuenta por compás real (ej. cada 4 tiempos)
            const activeMeasureBeats = getActiveMeasureBeats();
            const isSilenceMeasureStart = activeMeasureBeats
                ? currentBeatA % activeMeasureBeats === 0
                : currentBeatA === loop.start;

            if (isSilenceMeasureStart) {
                if (state.silenceOn) {
                    const silenceBarIdx = activeMeasureBeats
                        ? Math.floor(totalBeatCount / activeMeasureBeats) + 1
                        : barCounter + (currentBeatA === loop.start ? 1 : 0);
                    if (state.silenceRandomMode) {
                        currentBarMuted = silenceBarIdx > 1 && Math.random() < 0.4;
                    } else {
                        const playB = Math.max(1, state.silencePlayBars || 3);
                        const muteB = Math.max(1, state.silenceMuteBars || 1);
                        const pos = (silenceBarIdx - 1) % (playB + muteB);
                        currentBarMuted = pos >= playB;
                    }
                    const capturedMuted = currentBarMuted;
                    const capturedBarNum = silenceBarIdx;
                    scheduleVisualCallback(nextBeatTimeA, () => {
                        updateSilenceAlertUI(capturedMuted, capturedBarNum);
                    });
                } else {
                    currentBarMuted = false;
                }
            }

            if (currentBeatA === loop.start) {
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

                // Polirritmia Independiente Pista B
                if (state.trackBEnabled && state.trackBMode === 'poly') {
                    const activeLen = loop.end - loop.start + 1;
                    const barDuration = activeLen * (60.0 / state.currentBPM);
                    const beatDurB = barDuration / state.trackBBeats;
                    for (let b = 0; b < state.trackBBeats; b++) {
                        scheduleBeat(b, nextBeatTimeA + b * beatDurB, beatDurB, true, currentBarMuted);
                    }
                }
            }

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
            currentBeatA = currentBeatA >= loop.end ? loop.start : currentBeatA + 1;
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

        const loop = getLoopBounds();
        isPlaying = true;
        const ciBarLen = getActiveMeasureBeats() || state.beatsPerBar;
        countInRemaining = state.countInBars * ciBarLen;
        lastScrolledRow = -1;
        scheduledHitTimes.length = 0;
        currentBeatA = loop.start;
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
        if (dom.countinAlert) dom.countinAlert.classList.add('hidden');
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
        const map = new Map();

        // Si un tiempo contiene particiones con ligaduras (state === 3), aplica la gramática exacta de particiones (ta/ke/ki/te/di/mi/dim...)
        const handledBeats = new Set();
        trackData.forEach((beat, bIdx) => {
            const hasTies = beat.states.includes(3);
            const isSingleNoteFull = beat.states.length === 1;
            const isPartitionBeat = (beat.isPartition || hasTies) && !beat.states.includes(0);
            if (isPartitionBeat) {
                const groups = [];
                const attackIndices = [];
                let g = 0;
                while (g < beat.states.length) {
                    if (beat.states[g] === 3) {
                        map.set(`${bIdx}-${g}`, { text: '', phraseStartB: bIdx, phraseStartG: g, phraseLen: 0 });
                        g++;
                        continue;
                    }
                    let dur = 1;
                    while (g + dur < beat.states.length && beat.states[g + dur] === 3) dur++;
                    groups.push(dur);
                    attackIndices.push(g);
                    for (let k = 1; k < dur; k++) {
                        map.set(`${bIdx}-${g + k}`, { text: '', phraseStartB: bIdx, phraseStartG: g + k, phraseLen: 0 });
                    }
                    g += dur;
                }
                const syls = getPartitionSolkattu(groups);
                attackIndices.forEach((attIdx, idx) => {
                    map.set(`${bIdx}-${attIdx}`, {
                        text: syls[idx] || 'ta',
                        phraseStartB: bIdx,
                        phraseStartG: attIdx,
                        phraseLen: 0
                    });
                });
                handledBeats.add(bIdx);
            } else if (isSingleNoteFull && beat.states[0] !== 0) {
                map.set(`${bIdx}-0`, { text: 'ta', phraseStartB: bIdx, phraseStartG: 0, phraseLen: 1 });
                handledBeats.add(bIdx);
            }
        });

        // Para los tiempos sin ligaduras (o con fraseo cross-bar Jathi / polirritmia), usa el motor cross-bar
        const flat = [];
        trackData.forEach((beat, bIdx) => {
            if (handledBeats.has(bIdx)) return;
            let gIdx = 0;
            for (let b = 0; b < beat.base; b++) {
                for (let s = 0; s < beat.subDivs[b]; s++) {
                    flat.push({ bIdx, gIdx, state: beat.states[gIdx] });
                    gIdx++;
                }
            }
        });

        let i = 0;
        while (i < flat.length) {
            const item = flat[i];
            if (item.state === 0 || item.state === 3) {
                map.set(`${item.bIdx}-${item.gIdx}`, {
                    text: item.state === 3 ? '' : '',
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

    // Dibuja silencios musicales en SVG vectorial (100% nítidos en Android, iOS, Windows y PDF sin depender de fuentes Unicode)
    function drawVectorRest(id, cx, staffY, beams, dots, color, hollow = false) {
        let html = `<g id="${id}" style="pointer-events:none;">`;
        if (hollow) {
            // Silencio de blanca tradicional (barra horizontal apoyada sobre la línea)
            html += `<rect x="${cx - 7.5}" y="${staffY - 6.5}" width="15" height="6.5" rx="1" fill="${color}" />`;
        } else if (beams === 0) {
            // Silencio de negra tradicional (rayo curvo)
            html += `<path d="M ${cx - 3} ${staffY - 14} L ${cx + 4} ${staffY - 5} L ${cx - 3} ${staffY + 2} C ${cx + 4} ${staffY + 5}, ${cx + 4} ${staffY + 12}, ${cx - 2} ${staffY + 14}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`;
        } else {
            // Silencio de corchea (1), semicorchea (2) o fusa (3)
            const count = Math.min(3, beams);
            const topY = staffY - 10;
            const botY = staffY + 12;
            html += `<line x1="${cx + 4}" y1="${topY}" x2="${cx - 3}" y2="${botY}" stroke="${color}" stroke-width="2.1" stroke-linecap="round" />`;
            for (let f = 0; f < count; f++) {
                const fy = topY + f * 6.5;
                const fx = cx + 4 - f * 2.1;
                html += `<circle cx="${fx - 6.5}" cy="${fy + 1.5}" r="2.6" fill="${color}" />`;
                html += `<path d="M ${fx - 6} ${fy + 3} Q ${fx - 1} ${fy + 4.5} ${fx} ${fy}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" />`;
            }
        }
        for (let d = 0; d < dots; d++) {
            html += `<circle cx="${cx + 10 + d * 5}" cy="${staffY - 4}" r="2.1" fill="${color}" />`;
        }
        html += `</g>`;
        return html;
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

        // Atenuar tiempos fuera del Bucle A-B y marcar límites [A / B]
        const loop = getLoopBounds();
        const isOutOfLoop = state.loopEnabled && trackKey === 'A' && (bIdx < loop.start || bIdx > loop.end);
        let html = isOutOfLoop ? `<g opacity="0.34">` : `<g>`;

        // Hitbox de selección del tiempo
        html += `<rect class="beat-hitbox" data-track="${trackKey}" data-beat="${bIdx}" x="${x + 2}" y="${yOffset + 8}" width="${bw - 4}" height="148" rx="8"
            style="${isSelected ? `fill:${selectedFill}; stroke:${selectedStroke}; stroke-width:1.6;` : ''}" />`;

        if (state.loopEnabled && trackKey === 'A' && bIdx === loop.start) {
            html += `<line x1="${x + 2}" y1="${yOffset + 12}" x2="${x + 2}" y2="${yOffset + 152}" stroke="#10b981" stroke-width="3" />`;
        }
        if (state.loopEnabled && trackKey === 'A' && bIdx === loop.end) {
            html += `<line x1="${x + bw - 2}" y1="${yOffset + 12}" x2="${x + bw - 2}" y2="${yOffset + 152}" stroke="#10b981" stroke-width="3" />`;
        }

        // Número de tiempo (y número de compás "Comp. N" al inicio de cada compás completo en Particiones, Multi-Compás o Comparador 2/2)
        const trackMeasureBeats = (isCompare44_22 && trackKey === 'B') ? 2 : getActiveMeasureBeats();
        const displayBeatNum = trackMeasureBeats
            ? (bIdx % trackMeasureBeats) + 1
            : bIdx + 1;
        const isMeasureStart = displayBeatNum === 1;
        const labelColor = isSelected ? selectedStroke : (isMeasureStart ? '#f59e0b' : palette.mutedText);
        const badgeBg = isSelected
            ? (isTrackB ? 'rgba(16, 185, 129, 0.18)' : 'rgba(59, 130, 246, 0.18)')
            : (state.isDarkMode ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.06)');

        if (trackMeasureBeats && isMeasureStart && (trackKey === 'A' || (isCompare44_22 && trackKey === 'B'))) {
            const measureNum = Math.floor(bIdx / trackMeasureBeats) + 1;
            const fillCol = trackKey === 'B' ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.18)';
            const strCol = trackKey === 'B' ? 'rgba(16, 185, 129, 0.55)' : 'rgba(245, 158, 11, 0.55)';
            const txtCol = trackKey === 'B' ? '#059669' : '#d97706';
            html += `<rect x="${x + 7}" y="${yOffset + 11}" width="54" height="17" rx="4" fill="${fillCol}" stroke="${strCol}" stroke-width="1" />`;
            html += `<text x="${x + 34}" y="${yOffset + 23}" text-anchor="middle" font-size="9.5" font-weight="900" fill="${txtCol}">Comp. ${measureNum}</text>`;
        } else {
            html += `<rect x="${x + 7}" y="${yOffset + 12}" width="22" height="16" rx="4" fill="${badgeBg}" />`;
            html += `<text x="${x + 18}" y="${yOffset + 23.5}" text-anchor="middle" font-size="10" font-weight="800" fill="${labelColor}">${displayBeatNum}</text>`;
        }

        // Guía visual de Kriya (gesto de mano) cuando hay un Tala Suladi activo
        if (trackKey === 'A' && Array.isArray(state.kriyaLabels) && state.kriyaLabels[bIdx]) {
            html += `<text x="${x + bw - 8}" y="${yOffset + 23}" text-anchor="end" font-size="9" font-weight="800" fill="#8b5cf6">${state.kriyaLabels[bIdx]}</text>`;
        }

        const innerPad = Math.min(20, bw * 0.12);
        const usableW = Math.max(10, bw - innerPad * 2);
        const stepX = totalNotes > 1 ? usableW / (totalNotes - 1) : 0;

        const slotCoords = [];
        let gIdx = 0;

        const isHalfBeatTrack =
            (trackKey === 'B' && isCompare44_22) ||
            (trackKey === 'A' && state.timeSigDen === 2 && !state.partitionMode) ||
            (trackKey === 'B' && state.trackBMode === 'sync' && state.timeSigDen === 2 && !state.partitionMode);

        for (let b = 0; b < beat.base; b++) {
            const subCount = beat.subDivs[b];
            const groupStartG = gIdx;
            const effDiv = beat.base * subCount;
            // En compás de blanca (2/2, 3/2, 4/2): 1 nota = blanca (-1), 2 = negras (0), 4 = corcheas (1), 8 = semicorcheas (2)
            const unitBeams = isHalfBeatTrack
                ? (effDiv <= 1 ? -1 : effDiv <= 3 ? 0 : effDiv <= 7 ? 1 : 2)
                : (effDiv <= 1 ? 0 : effDiv <= 3 ? 1 : effDiv <= 7 ? 2 : 3);

            for (let s = 0; s < subCount; s++) {
                // La primera nota de cada tiempo (incluso si es 1 sola figura) se alinea siempre en el ataque inicial (x + innerPad)
                // para mantener alineación vertical exacta entre Pista A y Pista B, igual que en una partitura real
                const cx = x + innerPad + gIdx * stepX;
                const st = beat.states[gIdx];
                svgNoteCoords.set(`${trackKey}-${bIdx}-${gIdx}`, {
                    x: cx,
                    yTop: yOffset + 12,
                    yBot: yOffset + 154,
                    row: rowIdx,
                    totalRows
                });
                slotCoords.push({ cx, gIdx, state: st, unitBeams });
                gIdx++;
            }

            // Corchete solo para divisiones irregulares (3, 5, 6, 7, 9); nunca en potencias de 2 (1, 2, 4, 8)
            const isRegularPowerOf2 = subCount === 1 || subCount === 2 || subCount === 4 || subCount === 8;
            if (!isRegularPowerOf2) {
                const first = slotCoords[groupStartG];
                const last = slotCoords[gIdx - 1];
                if (first && last && last.cx > first.cx) {
                    const midX = (first.cx + last.cx) / 2;
                    html += `<path d="M ${first.cx} ${yOffset + 49} L ${first.cx} ${yOffset + 44} L ${last.cx} ${yOffset + 44} L ${last.cx} ${yOffset + 49}" fill="none" stroke="${palette.mutedText}" stroke-width="1.2" />`;
                    html += `<text x="${midX}" y="${yOffset + 41}" text-anchor="middle" font-size="9" font-weight="800" fill="${palette.mutedText}">${subCount}</text>`;
                }
            }
        }

        // Corchete externo "3" cuando se selecciona la base Ternaria (beat.base === 3)
        if (beat.base === 3 && slotCoords.length >= 2) {
            const first = slotCoords[0];
            const last = slotCoords[slotCoords.length - 1];
            const hasInnerTuplet = beat.subDivs.some((s) => s !== 1 && s !== 2 && s !== 4 && s !== 8);
            const brY = hasInnerTuplet ? yOffset + 32 : yOffset + 44;
            const midX = (first.cx + last.cx) / 2;
            html += `<path d="M ${first.cx} ${brY + 5} L ${first.cx} ${brY} L ${last.cx} ${brY} L ${last.cx} ${brY + 5}" fill="none" stroke="${palette.mutedText}" stroke-width="1.2" />`;
            html += `<text x="${midX}" y="${brY - 3}" text-anchor="middle" font-size="9" font-weight="800" fill="${palette.mutedText}">3</text>`;
        }

        // Consolidar notas ligadas (state === 3) y silencios consecutivos (state === 0) en figuras musicales tradicionales
        const visualEvents = [];
        let sIdx = 0;
        while (sIdx < slotCoords.length) {
            const slot = slotCoords[sIdx];
            if (slot.state === 0) {
                let rDur = 1;
                while (
                    sIdx + rDur < slotCoords.length &&
                    slotCoords[sIdx + rDur].state === 0 &&
                    slotCoords[sIdx + rDur].unitBeams === slot.unitBeams
                ) {
                    rDur++;
                }
                const rFigs = durationToTraditionalFigures(slot.unitBeams, rDur);
                rFigs.forEach((rf) => {
                    const targetSlot = slotCoords[sIdx + rf.offset] || slot;
                    visualEvents.push({
                        type: 'rest',
                        cx: targetSlot.cx,
                        gIdx: targetSlot.gIdx,
                        beams: rf.beams,
                        dots: rf.dots,
                        hollow: !!rf.hollow
                    });
                });
                sIdx += rDur;
                continue;
            }
            if (slot.state === 3) {
                // Ligadura que cruza desde el tiempo anterior (Síncopa real entre tiempos)
                let tDur = 1;
                while (
                    sIdx + tDur < slotCoords.length &&
                    slotCoords[sIdx + tDur].state === 3 &&
                    slotCoords[sIdx + tDur].unitBeams === slot.unitBeams
                ) {
                    tDur++;
                }
                const tFigs = durationToTraditionalFigures(slot.unitBeams, tDur);
                const prevBeatLast = bIdx > 0 ? svgNoteCoords.get(`${trackKey}-${bIdx - 1}-${state.tracks[trackKey][bIdx - 1].states.length - 1}`) : null;
                const crossPrevX = prevBeatLast && prevBeatLast.row === rowIdx ? prevBeatLast.x : slot.cx - 22;
                tFigs.forEach((tf, fIdx) => {
                    const targetSlot = slotCoords[sIdx + tf.offset] || slot;
                    visualEvents.push({
                        type: 'note',
                        cx: targetSlot.cx,
                        gIdx: targetSlot.gIdx,
                        state: 1,
                        beams: tf.beams,
                        dots: tf.dots,
                        hollow: !!tf.hollow,
                        tiedFromPrev: true,
                        prevCx: fIdx === 0 ? crossPrevX : slot.cx,
                        isMainAttack: false
                    });
                });
                sIdx += tDur;
                continue;
            }
            // Ataque (1 o 2): contar cuántas ligaduras consecutivas (3) le siguen en este tiempo
            let dur = 1;
            while (
                sIdx + dur < slotCoords.length &&
                slotCoords[sIdx + dur].state === 3 &&
                slotCoords[sIdx + dur].unitBeams === slot.unitBeams
            ) {
                dur++;
            }
            const figs = durationToTraditionalFigures(slot.unitBeams, dur);
            // Si Pista B muestra la Unidad de Tiempo del compás (negra, blanca, corchea, negra con punto, blanca con punto)
            const effectiveUnitFig =
                beat.beatUnitFigure ||
                (state.partitionMode && trackKey === 'B' && totalNotes === 1 ? getCurrentBeatUnitMeta().figure : null);
            if (effectiveUnitFig && totalNotes === 1) {
                const uf = effectiveUnitFig;
                visualEvents.push({
                    type: 'note',
                    cx: slot.cx,
                    gIdx: slot.gIdx,
                    state: slot.state,
                    beams: uf === 'eighth' ? 1 : 0,
                    dots: uf === 'dotted-quarter' || uf === 'dotted-half' ? 1 : 0,
                    hollow: uf === 'half' || uf === 'dotted-half',
                    tiedFromPrev: false,
                    prevCx: null,
                    isMainAttack: true
                });
                sIdx += dur;
                continue;
            }
            figs.forEach((fig, fIdx) => {
                const targetSlot = slotCoords[sIdx + fig.offset] || slot;
                visualEvents.push({
                    type: 'note',
                    cx: targetSlot.cx,
                    gIdx: fIdx === 0 ? slot.gIdx : targetSlot.gIdx,
                    state: fIdx === 0 ? slot.state : 1,
                    beams: fig.beams,
                    dots: fig.dots,
                    hollow: !!fig.hollow,
                    tiedFromPrev: !!fig.tiedFromPrev,
                    prevCx: fIdx > 0 ? slot.cx : null,
                    isMainAttack: fIdx === 0
                });
            });
            sIdx += dur;
        }

        const rx = totalNotes >= 8 ? 5.6 : 6.8;
        const ry = totalNotes >= 8 ? 4.2 : 5.0;
        const stemOff = rx - 0.8;
        const beamTopY = yOffset + 55;

        // Barras de unión tradicionales (beams), corchetes parciales (stub beamlets) y corchetes sueltos (flags)
        let runStart = 0;
        while (runStart < visualEvents.length) {
            if (visualEvents[runStart].type !== 'note' || visualEvents[runStart].beams < 1) {
                runStart++;
                continue;
            }
            let runEnd = runStart;
            while (
                runEnd + 1 < visualEvents.length &&
                visualEvents[runEnd + 1].type === 'note' &&
                visualEvents[runEnd + 1].beams >= 1
            ) {
                runEnd++;
            }

            if (runEnd === runStart) {
                // Nota aislada con corchete(s) tradicional(es) (flag)
                const ev = visualEvents[runStart];
                const sx = ev.cx + stemOff;
                const flagColor = ev.state === 2 ? accentColor : palette.noteColor;
                for (let f = 0; f < ev.beams; f++) {
                    const fy = beamTopY + f * 6.5;
                    html += `<path d="M ${sx} ${fy} C ${sx + 9} ${fy + 3}, ${sx + 10} ${fy + 11}, ${sx + 5} ${fy + 16}" fill="none" stroke="${flagColor}" stroke-width="2.1" stroke-linecap="round" />`;
                }
            } else {
                // Grupo unido por barra(s)
                const firstEv = visualEvents[runStart];
                const lastEv = visualEvents[runEnd];
                // Nivel 1 (corchea) continuo en todo el grupo
                html += `<line x1="${firstEv.cx + stemOff}" y1="${beamTopY}" x2="${lastEv.cx + stemOff}" y2="${beamTopY}" stroke="${palette.noteColor}" stroke-width="3.6" stroke-linecap="round" />`;

                // Niveles 2 (semicorchea) y 3 (fusa) con barras parciales (stub beamlets) cuando corresponde
                for (let lvl = 2; lvl <= 3; lvl++) {
                    const ly = beamTopY + (lvl - 1) * 6.5;
                    for (let k = runStart; k <= runEnd; k++) {
                        if (visualEvents[k].beams < lvl) continue;
                        const hasPrev = k > runStart && visualEvents[k - 1].beams >= lvl;
                        const hasNext = k < runEnd && visualEvents[k + 1].beams >= lvl;
                        if (hasNext) {
                            html += `<line x1="${visualEvents[k].cx + stemOff}" y1="${ly}" x2="${visualEvents[k + 1].cx + stemOff}" y2="${ly}" stroke="${palette.noteColor}" stroke-width="2.7" stroke-linecap="round" />`;
                        } else if (!hasPrev) {
                            // Stub beamlet apuntando hacia el interior del grupo
                            const dir = k === runStart ? 1 : -1;
                            const xStart = visualEvents[k].cx + stemOff;
                            html += `<line x1="${xStart}" y1="${ly}" x2="${xStart + dir * 11}" y2="${ly}" stroke="${palette.noteColor}" stroke-width="2.7" stroke-linecap="round" />`;
                        }
                    }
                }
            }
            runStart = runEnd + 1;
        }

        // Hitboxes clicables en cada matra para edición directa en la partitura
        slotCoords.forEach((sc) => {
            html += `<rect class="interactive-note" data-track="${trackKey}" data-beat="${bIdx}" data-note="${sc.gIdx}" x="${sc.cx - 11}" y="${yOffset + 52}" width="22" height="72" rx="5" fill="transparent" style="cursor:pointer;" />`;
        });

        const fontSizeSol = totalNotes >= 8 ? 9 : totalNotes >= 6 ? 10 : 11;

        // Dibujar figuras tradicionales consolidadas, silencios vectoriales, puntillos, ligaduras reales y sílabas Solkattu
        visualEvents.forEach((ev) => {
            const { cx, gIdx: noteG } = ev;
            if (ev.type === 'rest') {
                html += drawVectorRest(`svg-note-${trackKey}-${bIdx}-${noteG}`, cx, staffY, ev.beams, ev.dots, palette.mutedText, !!ev.hollow);
                return;
            }

            const fill = ev.state === 2 ? accentColor : palette.noteColor;

            // Arco de ligadura real (solo para duraciones no representables con puntillo, p. ej. 5 = 4+1)
            if (ev.tiedFromPrev && ev.prevCx !== null) {
                const midTieX = (ev.prevCx + cx) / 2;
                html += `<path d="M ${ev.prevCx + 4} ${staffY + 8} Q ${midTieX} ${staffY + 21} ${cx - 4} ${staffY + 8}" fill="none" stroke="${palette.noteColor}" stroke-width="1.8" stroke-linecap="round" />`;
            }

            // Plica y cabeza de nota (blanca hueca si ev.hollow, negra rellena en caso contrario)
            html += `<line x1="${cx + stemOff}" y1="${staffY}" x2="${cx + stemOff}" y2="${beamTopY}" stroke="${fill}" stroke-width="1.9" style="pointer-events:none;" />`;
            if (ev.hollow) {
                const hollowBg = state.isDarkMode ? '#0f172a' : '#ffffff';
                html += `<ellipse id="svg-note-${trackKey}-${bIdx}-${noteG}" cx="${cx}" cy="${staffY}" rx="${rx + 0.8}" ry="${ry + 0.5}" transform="rotate(-18 ${cx} ${staffY})" fill="${hollowBg}" stroke="${fill}" stroke-width="2.4" style="pointer-events:none;" />`;
            } else {
                html += `<ellipse id="svg-note-${trackKey}-${bIdx}-${noteG}" cx="${cx}" cy="${staffY}" rx="${rx}" ry="${ry}" transform="rotate(-18 ${cx} ${staffY})" fill="${fill}" style="pointer-events:none;" />`;
            }

            // Puntillo(s) de prolongación tradicionales (negra con punto, corchea con punto, doble puntillo...)
            for (let d = 0; d < ev.dots; d++) {
                html += `<circle cx="${cx + rx + 5.5 + d * 5.2}" cy="${staffY - 4.5}" r="2.1" fill="${fill}" style="pointer-events:none;" />`;
            }

            // Signo de acento (>)
            if (ev.state === 2) {
                html += `<text x="${cx}" y="${staffY + 24}" text-anchor="middle" font-size="13" font-weight="900" fill="${accentColor}" style="pointer-events:none;">&gt;</text>`;
            }

            // Sílaba Solkattu bajo el ataque principal
            if (ev.isMainAttack) {
                const sol = solkattuMap.get(`${bIdx}-${noteG}`);
                if (sol && sol.text && sol.text !== '—') {
                    const isPhraseAccent = ev.state === 2;
                    const txtColor = isPhraseAccent ? accentColor : palette.mutedText;
                    html += `<text id="svg-konnakol-${trackKey}-${bIdx}-${noteG}" class="interactive-text"
                        data-track="${trackKey}" data-phrase-b="${sol.phraseStartB}" data-phrase-g="${sol.phraseStartG}" data-phrase-len="${sol.phraseLen}"
                        x="${cx}" y="${yOffset + 146}" text-anchor="middle" font-size="${fontSizeSol}" font-weight="${isPhraseAccent ? '800' : '600'}" fill="${txtColor}">${sol.text}</text>`;
                }
            }
        });

        html += `</g>`;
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

        const beatsPerRow = getBeatsPerRow();
        const PAD_LEFT = 66;
        const PAD_RIGHT = 40;
        const activeLenForWidth = state.tracks.A.length;
        const maxSlotsInRow = Math.min(activeLenForWidth, beatsPerRow);
        const SVG_W = Math.max(1000, PAD_LEFT + PAD_RIGHT + maxSlotsInRow * 92);
        const USABLE_W = SVG_W - PAD_LEFT - PAD_RIGHT;
        const ROW_H = 166;
        const sigX = 36;

        const activeMeasureBeats = getActiveMeasureBeats();
        const sigNumA = state.selectedMeter !== 'custom' && METER_PRESETS[state.selectedMeter]
            ? METER_PRESETS[state.selectedMeter].num
            : (state.numMeasures > 1 && state.beatsPerMeasure ? state.beatsPerMeasure : state.tracks.A.length);
        const sigDenA = state.selectedMeter !== 'custom' && METER_PRESETS[state.selectedMeter]
            ? METER_PRESETS[state.selectedMeter].den
            : (state.timeSigDen || 4);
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
            const aHeaderText = isCompare44_22
                ? `PISTA A · 4/4 (♩ = ${polyBpm.bpmA} BPM)`
                : isPolymeter
                    ? `PISTA A · ♩ = ${state.currentBPM} BPM`
                    : `PISTA A · ♩ = ${polyBpm.bpmA} BPM`;
            const bHeaderText = isCompare44_22
                ? `PISTA B · 2/2 COMPÁS PARTIDO (𝅗𝅥 = ${polyBpm.bpmBStr} BPM · MISMO SONIDO REAL)`
                : isPolymeter
                    ? `PISTA B · ♩ = ${state.currentBPM} BPM · POLIMETRÍA (${pInfo.barsA} comp. A = ${pInfo.barsB} comp. B · T1 cada ${pInfo.lcmBeats} pulsos)`
                    : `PISTA B · ♩ = ${polyBpm.bpmBStr} BPM · POLIRRITMIA ${polyBpm.b}:${polyBpm.a}`;

            html += `<line x1="12" y1="22" x2="12" y2="${totalHeight - 22}" stroke="#64748b" stroke-width="3" stroke-linecap="round" />`;
            html += `<text x="20" y="15" font-size="10" font-weight="800" fill="#3b82f6">${aHeaderText}</text>`;
            html += `<text x="20" y="${ROW_H + 22}" font-size="10" font-weight="800" fill="#10b981">${bHeaderText}</text>`;

            html += `<line x1="16" y1="${10 + 94}" x2="${barEndXA}" y2="${10 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;
            html += `<line x1="16" y1="${ROW_H + 18 + 94}" x2="${barEndXB}" y2="${ROW_H + 18 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;

            html += drawTimeSignature(sigX, 10 + 94, sigNumA, sigDenA, palette.noteColor, true);
            if (isCompare44_22) {
                html += drawTimeSignature(sigX, ROW_H + 18 + 94, 2, 2, '#10b981', true, null);
            } else {
                html += drawTimeSignature(sigX, ROW_H + 18 + 94, sigNumB, sigDenB, '#10b981', !isPolymeter ? false : true, !isPolymeter ? `${polyBpm.b}:${polyBpm.a}` : null);
            }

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
            // VISTA DUAL SINCRONIZADA EN SISTEMAS VERTICALES
            const numBeats = state.tracks.A.length;
            const totalRows = Math.ceil(numBeats / beatsPerRow);
            const DUAL_H = ROW_H * 2 + 24;
            totalHeight = totalRows * DUAL_H + 8;

            for (let r = 0; r < totalRows; r++) {
                const startB = r * beatsPerRow;
                const endB = Math.min(numBeats, startB + beatsPerRow);
                const rowY = r * DUAL_H + 4;
                const slots = numBeats < beatsPerRow ? numBeats : beatsPerRow;
                const bw = USABLE_W / slots;
                const contentRight = PAD_LEFT + (endB - startB) * bw;
                const barEndX = contentRight + (r === totalRows - 1 ? 24 : 8);

                const unitMeta = getCurrentBeatUnitMeta();
                const aDualLabel = isCompare44_22
                    ? `PISTA A · 4/4 (♩ = ${state.currentBPM} BPM · 1 compás = 4 negras)`
                    : 'PISTA A';
                const bDualLabel = isCompare44_22
                    ? `PISTA B · 2/2 COMPÁS PARTIDO (𝅗𝅥 = ${state.currentBPM} BPM · 2 compases = 2+2 blancas)`
                    : state.partitionMode
                        ? `PISTA B · UNIDAD DE TIEMPO: ${unitMeta.name.toUpperCase()}`
                        : 'PISTA B';
                html += `<line x1="12" y1="${rowY + 18}" x2="12" y2="${rowY + DUAL_H - 22}" stroke="#64748b" stroke-width="3" stroke-linecap="round" />`;
                html += `<text x="20" y="${rowY + 13}" font-size="9" font-weight="800" fill="#3b82f6">${aDualLabel}</text>`;
                html += `<text x="20" y="${rowY + ROW_H + 19}" font-size="9" font-weight="800" fill="#10b981">${bDualLabel}</text>`;

                html += `<line x1="${r === 0 ? 16 : PAD_LEFT}" y1="${rowY + 10 + 94}" x2="${barEndX}" y2="${rowY + 10 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;
                html += `<line x1="${r === 0 ? 16 : PAD_LEFT}" y1="${rowY + ROW_H + 16 + 94}" x2="${barEndX}" y2="${rowY + ROW_H + 16 + 94}" stroke="${palette.staffColor}" stroke-width="2" />`;

                if (r === 0) {
                    const hidePartitionSig = state.partitionMode && !state.partitionMeterBeats;
                    if (hidePartitionSig) {
                        html += `<rect x="${sigX - 7}" y="${rowY + 10 + 80}" width="4.5" height="28" rx="1" fill="${palette.noteColor}" />`;
                        html += `<rect x="${sigX + 2.5}" y="${rowY + 10 + 80}" width="4.5" height="28" rx="1" fill="${palette.noteColor}" />`;
                        html += `<rect x="${sigX - 7}" y="${rowY + ROW_H + 16 + 80}" width="4.5" height="28" rx="1" fill="#10b981" />`;
                        html += `<rect x="${sigX + 2.5}" y="${rowY + ROW_H + 16 + 80}" width="4.5" height="28" rx="1" fill="#10b981" />`;
                    } else if (isCompare44_22) {
                        html += drawTimeSignature(sigX, rowY + 10 + 94, 4, 4, palette.noteColor, true);
                        html += drawTimeSignature(sigX, rowY + ROW_H + 16 + 94, 2, 2, '#10b981', true);
                    } else {
                        html += drawTimeSignature(sigX, rowY + 10 + 94, sigNumA, sigDenA, palette.noteColor, true);
                        html += drawTimeSignature(sigX, rowY + ROW_H + 16 + 94, sigNumB, sigDenB, '#10b981', true);
                    }
                }

                for (let bIdx = startB; bIdx < endB; bIdx++) {
                    const bx = PAD_LEFT + (bIdx - startB) * bw;
                    if (bIdx > startB) {
                        const isSolidBarlineA = activeMeasureBeats && (bIdx % activeMeasureBeats === 0);
                        const isSolidBarlineB = isCompare44_22 ? (bIdx % 2 === 0) : isSolidBarlineA;
                        if (isCompare44_22 && isSolidBarlineB && !isSolidBarlineA) {
                            // Pista A sigue dentro del mismo compás de 4/4 (punteada), Pista B inicia nuevo compás de 2/2 (barra sólida)
                            html += `<line x1="${bx}" y1="${rowY + 20}" x2="${bx}" y2="${rowY + ROW_H + 8}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" />`;
                            html += `<line x1="${bx}" y1="${rowY + ROW_H + 24}" x2="${bx}" y2="${rowY + DUAL_H - 18}" stroke="#10b981" stroke-width="2.4" />`;
                        } else if (isSolidBarlineA) {
                            html += `<line x1="${bx}" y1="${rowY + 20}" x2="${bx}" y2="${rowY + DUAL_H - 18}" stroke="${palette.noteColor}" stroke-width="2.2" />`;
                        } else {
                            html += `<line x1="${bx}" y1="${rowY + 20}" x2="${bx}" y2="${rowY + DUAL_H - 18}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" />`;
                        }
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
                    const endsMeasure = activeMeasureBeats && (endB % activeMeasureBeats === 0);
                    html += `<line x1="${barEndX}" y1="${rowY + 20}" x2="${barEndX}" y2="${rowY + DUAL_H - 18}" stroke="${endsMeasure ? palette.noteColor : palette.staffColor}" stroke-width="${endsMeasure ? 2.4 : 1.6}" />`;
                }
            }
        } else {
            // VISTA DE PISTA ÚNICA EN SISTEMAS DE 4 TIEMPOS POR FILA (APILADOS VERTICALMENTE)
            const trackKey = state.activeTrack;
            const trackData = state.tracks[trackKey];
            const solMap = trackKey === 'B' ? cachedSolkattuB : cachedSolkattuA;
            const numBeats = trackData.length;
            const totalRows = Math.ceil(numBeats / beatsPerRow);
            totalHeight = totalRows * ROW_H + 10;

            const curNum = trackKey === 'B' ? sigNumB : sigNumA;
            const curDen = trackKey === 'B' ? sigDenB : sigDenA;

            for (let r = 0; r < totalRows; r++) {
                const startB = r * beatsPerRow;
                const endB = Math.min(numBeats, startB + beatsPerRow);
                const countInRow = endB - startB;
                const slots = numBeats < beatsPerRow ? numBeats : beatsPerRow;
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
                    const hidePartitionSig = state.partitionMode && !state.partitionMeterBeats && trackKey === 'A';
                    if (hidePartitionSig) {
                        // Clave neutra de percusión (sin fraccionario de compás, igual que la hoja de particiones)
                        html += `<rect x="${sigX - 7}" y="${rowY + 80}" width="4.5" height="28" rx="1" fill="${palette.noteColor}" />`;
                        html += `<rect x="${sigX + 2.5}" y="${rowY + 80}" width="4.5" height="28" rx="1" fill="${palette.noteColor}" />`;
                    } else {
                        html += `<line x1="16" y1="${rowY + 64}" x2="16" y2="${rowY + 124}" stroke="${palette.noteColor}" stroke-width="2.5" />`;
                        html += drawTimeSignature(sigX, rowY + 94, curNum, curDen, isPolyTrackB ? '#10b981' : palette.noteColor, !isPolyTrackB, isPolyTrackB ? `${polyBpm.b}:${polyBpm.a}` : null);
                    }
                }

                for (let bIdx = startB; bIdx < endB; bIdx++) {
                    const bx = PAD_LEFT + (bIdx - startB) * bw;
                    if (bIdx > startB) {
                        const isSolidBarline = activeMeasureBeats && (bIdx % activeMeasureBeats === 0);
                        if (isSolidBarline) {
                            html += `<line x1="${bx}" y1="${rowY + 62}" x2="${bx}" y2="${rowY + 126}" stroke="${palette.noteColor}" stroke-width="2.2" />`;
                        } else {
                            html += `<line x1="${bx}" y1="${rowY + 22}" x2="${bx}" y2="${rowY + 148}" stroke="${palette.staffColor}" stroke-width="1" stroke-dasharray="4 4" />`;
                        }
                    }
                    html += drawBeatInRect(trackData[bIdx], bIdx, trackKey, bx, rowY, bw, solMap, palette, r, totalRows, true);
                }

                if (r === totalRows - 1) {
                    html += `<circle cx="${barEndX - 16}" cy="${rowY + 85}" r="2.6" fill="${palette.noteColor}" />`;
                    html += `<circle cx="${barEndX - 16}" cy="${rowY + 103}" r="2.6" fill="${palette.noteColor}" />`;
                    html += `<line x1="${barEndX - 8}" y1="${rowY + 64}" x2="${barEndX - 8}" y2="${rowY + 124}" stroke="${palette.staffColor}" stroke-width="2" />`;
                    html += `<line x1="${barEndX}" y1="${rowY + 64}" x2="${barEndX}" y2="${rowY + 124}" stroke="${palette.noteColor}" stroke-width="4.5" />`;
                } else {
                    const endsMeasure = activeMeasureBeats && (endB % activeMeasureBeats === 0);
                    html += `<line x1="${barEndX}" y1="${rowY + 64}" x2="${barEndX}" y2="${rowY + 124}" stroke="${endsMeasure ? palette.noteColor : palette.staffColor}" stroke-width="${endsMeasure ? 2.4 : 1.6}" />`;
                }
            }
        }

        // Cursores (playhead A y playhead B)
        html += `<line id="svg-playhead-A" class="svg-playhead" x1="0" y1="0" x2="0" y2="0" />`;
        html += `<line id="svg-playhead-B" class="svg-playhead" style="stroke:#10b981;" x1="0" y1="0" x2="0" y2="0" />`;

        dom.notationSvg.setAttribute('viewBox', `0 0 ${SVG_W} ${totalHeight}`);
        // Permite zoom real desde 50% (reducir) hasta 250% (ampliar), centrado si es < 100%
        const z = clamp(state.scoreZoom || 100, 50, 250);
        dom.notationSvg.style.width = `${z}%`;
        dom.notationSvg.style.minWidth = `${z}%`;
        dom.notationSvg.style.margin = z < 100 ? '0 auto' : '';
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

        // Seguimiento inteligente (celular y escritorio):
        // - Sin zoom (100%): fijo por sistema completo, cambia verticalmente al pasar de fila.
        // - Con zoom (>100%): desplaza horizontal y verticalmente manteniendo las figuras actuales y siguientes siempre visibles sin vibrar nota a nota.
        if (trackKey === 'A' || !(state.trackBEnabled && state.dualView)) {
            const wrapper = dom.svgWrapper;
            if (wrapper) {
                const svgW = dom.notationSvg.clientWidth || dom.notationSvg.getBoundingClientRect().width;
                const svgH = dom.notationSvg.clientHeight || dom.notationSvg.getBoundingClientRect().height;
                const vb = dom.notationSvg.viewBox.baseVal;
                const scaleX = svgW / (vb.width || 1);
                const scaleY = svgH / (vb.height || 1);

                const cursorPxX = coord.x * scaleX;
                const cursorTopPx = coord.yTop * scaleY;
                const cursorBotPx = coord.yBot * scaleY;

                let nextLeft = null;
                let nextTop = null;

                // Desplazamiento horizontal inteligente cuando hay zoom o desborde horizontal
                if (wrapper.scrollWidth > wrapper.clientWidth + 6) {
                    const visLeft = wrapper.scrollLeft;
                    const visRight = visLeft + wrapper.clientWidth;
                    const marginRight = Math.min(90, wrapper.clientWidth * 0.22);
                    const marginLeft = 28;
                    if (cursorPxX < visLeft + marginLeft || cursorPxX > visRight - marginRight) {
                        nextLeft = clamp(
                            cursorPxX - wrapper.clientWidth * 0.22,
                            0,
                            wrapper.scrollWidth - wrapper.clientWidth
                        );
                    }
                }

                // Desplazamiento vertical inteligente al cambiar de sistema o si la fila queda fuera de vista
                if (wrapper.scrollHeight > wrapper.clientHeight + 6) {
                    const outOfViewY =
                        cursorTopPx < wrapper.scrollTop + 4 ||
                        cursorBotPx > wrapper.scrollTop + wrapper.clientHeight - 4;
                    if (coord.row !== lastScrolledRow || outOfViewY) {
                        lastScrolledRow = coord.row;
                        nextTop = clamp(
                            cursorTopPx - 10,
                            0,
                            wrapper.scrollHeight - wrapper.clientHeight
                        );
                    }
                }

                if (nextLeft !== null || nextTop !== null) {
                    wrapper.scrollTo({
                        left: nextLeft !== null ? nextLeft : wrapper.scrollLeft,
                        top: nextTop !== null ? nextTop : wrapper.scrollTop,
                        behavior: 'smooth'
                    });
                }
            }

            if (coord.totalRows > 1) {
                dom.systemCuePill.classList.remove('hidden');
                dom.systemCuePill.textContent = isLastBeatOfBar
                    ? '↻ RETORNO A SAM (T1)'
                    : `SISTEMA ${coord.row + 1} / ${coord.totalRows}`;
            } else {
                dom.systemCuePill.classList.add('hidden');
            }
        }
    }

    function highlightSVGNote(trackKey, beatIdx, noteIdx, noteState, isTrackB, durMs, isLastBeatOfBar) {
        const coord = svgNoteCoords.get(`${trackKey}-${beatIdx}-${noteIdx}`);
        updatePlayheadAndVerticalScroll(trackKey, coord, isLastBeatOfBar);

        // Las ligaduras de prolongación (3) y silencios (0) solo mueven el cursor, no re-iluminan un ataque nuevo
        if (noteState === 3 || noteState === 0) return;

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
        if (dom.fsBpmVal) dom.fsBpmVal.textContent = `${bpm} BPM`;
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
            if (dom.fsBtnPlay) {
                dom.fsBtnPlay.classList.add('is-playing');
                dom.fsBtnPlay.textContent = '⏹ Detener';
            }
        } else {
            dom.btnPlay.classList.remove('is-playing');
            dom.btnPlay.innerHTML = `
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                <span>INICIAR</span>`;
            if (dom.fsBtnPlay) {
                dom.fsBtnPlay.classList.remove('is-playing');
                dom.fsBtnPlay.textContent = '▶ Iniciar';
            }
        }
    }

    function updateSilenceAlertUI(isMuted, barNum) {
        if (!state.silenceOn) {
            dom.trainerAlert.classList.add('hidden');
            if (dom.svgWrapper) dom.svgWrapper.style.opacity = '1';
            return;
        }
        dom.trainerAlert.classList.remove('hidden');
        if (!isPlaying) {
            const modeTxt = state.silenceRandomMode
                ? 'Compases mudos aleatorios'
                : `${state.silencePlayBars} comp. activos / ${state.silenceMuteBars} mudo(s)`;
            dom.trainerAlert.textContent = `🔇 ENTRENADOR DE SILENCIOS ACTIVO (${modeTxt}) — Pulsa INICIAR`;
            if (dom.svgWrapper) dom.svgWrapper.style.opacity = '1';
            return;
        }
        if (isMuted) {
            dom.trainerAlert.textContent = `🔇 COMPÁS ${barNum}: SILENCIO ACTIVO — MANTÉN TU PULSO INTERNO`;
            if (dom.svgWrapper) dom.svgWrapper.style.opacity = '0.45';
        } else {
            const modeTxt = state.silenceRandomMode
                ? 'Modo Aleatorio'
                : `${state.silencePlayBars} activos / ${state.silenceMuteBars} mudo`;
            dom.trainerAlert.textContent = `🔊 COMPÁS ${barNum}: AUDIO ACTIVO (${modeTxt})`;
            if (dom.svgWrapper) dom.svgWrapper.style.opacity = '1';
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
        // En celular inicia colapsado a 1 línea para dejar la partitura y herramientas visibles arriba
        if (window.innerWidth < 768) {
            dom.exerciseBanner.classList.add('is-collapsed');
            if (dom.btnToggleBannerBody) dom.btnToggleBannerBody.textContent = 'Ver guía';
        } else {
            dom.exerciseBanner.classList.remove('is-collapsed');
            if (dom.btnToggleBannerBody) dom.btnToggleBannerBody.textContent = 'Ocultar guía';
        }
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
            const compInfo = state.numMeasures > 1 ? `${state.numMeasures} comp. · ` : '';
            dom.monitorTrackLabel.textContent = `PISTA A · PRINCIPAL (${compInfo}${state.beatsPerBar}T · ${state.currentBPM} BPM)`;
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
        const mBeats = getActiveMeasureBeats();
        let html = '';
        trackData.forEach((beat, idx) => {
            const total = beat.states.length;
            const isActive = idx === state.selectedBeatIndex;
            const label = mBeats && state.activeTrack === 'A'
                ? `C${Math.floor(idx / mBeats) + 1}·T${(idx % mBeats) + 1}`
                : `T${idx + 1}`;
            html += `<button type="button" class="beat-tab ${isActive ? activeClass : ''}" data-beat-tab="${idx}">
                ${label}
                <span class="beat-tab-sub">${total}n</span>
            </button>`;
        });
        dom.beatTabsContainer.innerHTML = html;
        if (mBeats && state.activeTrack === 'A') {
            const cNum = Math.floor(state.selectedBeatIndex / mBeats) + 1;
            const bNum = (state.selectedBeatIndex % mBeats) + 1;
            dom.editingBeatTitle.textContent = `Editando Compás ${cNum}, Tiempo ${bNum} (Pista A)`;
        } else {
            dom.editingBeatTitle.textContent = `Editando Tiempo ${state.selectedBeatIndex + 1} (Pista ${state.activeTrack})`;
        }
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
        dom.beatsDisplay.textContent = state.numMeasures > 1 ? state.beatsPerMeasure : state.beatsPerBar;
        if (dom.measuresDisplay) dom.measuresDisplay.textContent = state.numMeasures || 1;
        if (dom.mprowDisplay) dom.mprowDisplay.textContent = state.measuresPerRow || 4;
        dom.beatsBDisplay.textContent = state.trackBBeats;
        if (dom.selectTrackBMode) {
            dom.selectTrackBMode.value = state.trackBAutoMode ? 'auto' : state.trackBMode;
        }

        dom.volASlider.value = state.volA;
        dom.volBSlider.value = state.volB;
        dom.volPulseSlider.value = state.volPulse;
        if (dom.panASlider) dom.panASlider.value = state.panA;
        if (dom.panBSlider) dom.panBSlider.value = state.panB;
        dom.selectTimbre.value = state.soundTimbre;
        if (dom.selectTimbreB) dom.selectTimbreB.value = state.soundTimbreB || 'woodblock';
        dom.toggleSolkattuVoice.checked = state.solkattuVoiceOn;
        dom.togglePitchDiff.checked = state.pitchDiff;
        if (dom.toggleDrone) dom.toggleDrone.checked = state.droneOn;
        if (dom.droneConfig) dom.droneConfig.classList.toggle('hidden', !state.droneOn);
        if (dom.selectDroneNote) dom.selectDroneNote.value = state.droneNote;
        if (dom.droneVolSlider) dom.droneVolSlider.value = state.droneVol;

        if (dom.selectCountIn) dom.selectCountIn.value = String(state.countInBars);
        if (dom.swingSlider) dom.swingSlider.value = state.swingPercent;
        if (dom.swingVal) dom.swingVal.textContent = `${state.swingPercent}%`;
        if (dom.toggleLoopAB) dom.toggleLoopAB.checked = state.loopEnabled;
        if (dom.loopABConfig) dom.loopABConfig.classList.toggle('hidden', !state.loopEnabled);
        if (dom.loopStartInput) {
            dom.loopStartInput.max = state.beatsPerBar;
            dom.loopStartInput.value = clamp(state.loopStartBeat, 1, state.beatsPerBar);
        }
        if (dom.loopEndInput) {
            dom.loopEndInput.max = state.beatsPerBar;
            dom.loopEndInput.value = clamp(state.loopEndBeat, 1, state.beatsPerBar);
        }

        dom.toggleFlash.checked = state.flashOn;
        dom.toggleVibrate.checked = state.vibrateOn;

        dom.toggleSilence.checked = state.silenceOn;
        dom.silenceConfig.classList.toggle('hidden', !state.silenceOn);
        dom.silencePlayInput.value = state.silencePlayBars;
        dom.silenceMuteInput.value = state.silenceMuteBars;
        dom.toggleSilenceRandom.checked = state.silenceRandomMode;
        if (!isPlaying) updateSilenceAlertUI(false, 0);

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
        isCompare44_22 = false;
        state.beatsPerBar = lesson.beatsPerBar;
        state.beatsPerMeasure = lesson.beatsPerBar;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = lesson.beatsPerBar;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        state.currentBPM = lesson.bpm;
        state.trackBEnabled = lesson.trackBEnabled;
        if (state.trackBAutoMode) {
            state.trackBMode = lesson.trackBMode;
        }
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

    function renderPartitionsExplorer() {
        if (!dom.partDivSelect || !dom.partSetsRow) return;
        const n = parseInt(dom.partDivSelect.value, 10) || 4;
        const all = getAllPartitions(n);
        const total = all.length;
        const pageSize = 16;
        const numSets = Math.ceil(total / pageSize);

        let html = '';
        for (let s = 0; s < numSets; s++) {
            const start = s * pageSize + 1;
            const end = Math.min(total, (s + 1) * pageSize);
            const label = numSets === 1 ? `Cargar todas (${total})` : `Set ${s + 1} (${start}–${end})`;
            html += `<button type="button" class="btn-primary load-part-set" data-div="${n}" data-set="${s}">${label}</button>`;
        }
        dom.partSetsRow.innerHTML = html;
    }

    function loadPartitionSet(n, setIdx, randomMode = false) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;
        const all = getAllPartitions(n);
        let slice = [];
        let title = '';

        if (randomMode) {
            const count = Math.min(8, all.length);
            const pool = [...all];
            for (let i = 0; i < count; i++) {
                const idx = Math.floor(Math.random() * pool.length);
                slice.push(pool.splice(idx, 1)[0]);
            }
            title = `Particiones Aleatorias en ${n} (${count} células)`;
        } else {
            const start = setIdx * 16;
            slice = all.slice(start, start + 16);
            title =
                all.length <= 16
                    ? `Todas las Particiones en ${n} (${all.length} de ${all.length})`
                    : `Particiones en ${n} — Set ${setIdx + 1} (${start + 1}–${start + slice.length} de ${all.length})`;
        }

        state.beatsPerBar = slice.length;
        state.beatsPerMeasure = slice.length;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = slice.length;
        state.timeSigDen = 4;
        state.partitionMode = true;
        state.partitionMeterBeats = null;
        state.currentBPM = n >= 7 ? 42 : n >= 5 ? 50 : 60;
        state.trackBEnabled = true;
        state.trackBMode = 'sync';
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = slice.map((groups) => partitionToBeat(n, groups));
        state.tracks.B = buildBeatUnitTrack(slice.length, null);

        const summary = slice.slice(0, 8).map((g) => g.join('+')).join(' | ') + (slice.length > 8 ? ' ...' : '');
        dynamicLesson = {
            id: '__random__',
            levelLabel: `Entrenamiento Básico · Particiones en ${n}`,
            title,
            source: `2^(${n}-1) = ${all.length} combinaciones posibles`,
            desc: `Agrupaciones en división de ${n} escritas en notación musical tradicional con puntillos: ${summary}`,
            method: `1) Mantén la rejilla mental de ${n} matras constante mientras lees cada figura tradicional (corchea con punto, negra con punto, etc.). 2) Practica con el cursor activo en Vilamba/Madhya Laya.`
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    const GATI_NAMES = { 3: 'Tisra (3)', 4: 'Chatusra (4)', 5: 'Khanda (5)', 6: 'Tisra 2ª Vel. (6)', 7: 'Misra (7)' };

    function loadSingleJathi(gati, jathi) {
        if (gati === jathi) {
            alert('Un Jathi siempre usa un número distinto al Gati (por ejemplo, Chatusra 4 con Jathi 3, 5 o 7).');
            return;
        }
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        state.beatsPerBar = jathi;
        state.beatsPerMeasure = jathi;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = jathi;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.currentBPM = gati >= 6 ? 42 : gati === 5 ? 46 : 52;
        state.trackBEnabled = true;
        state.trackBMode = 'poly';
        state.trackBBeats = gati;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = buildCycleBeats(jathi, gati, jathi);
        state.tracks.B = buildPulseTrack(gati);

        const gName = GATI_NAMES[gati] || `Gati ${gati}`;
        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Explorador de Jathis',
            title: `${gName} · Jathi ${jathi} (${gati} acentos en ${jathi} tiempos)`,
            source: `Regla Gati = ${gati} acentos · Jathi = ${jathi} tiempos (${gati * jathi} matras)`,
            desc: `${jathi} pulsos subdivididos en ${gati} matras acentuados sistemáticamente cada ${jathi} matras. Pista B marca el contrapulso polirrítmico ${gati}:${jathi}.`,
            method: `1) Canta siempre las sílabas del Jathi ${jathi} (nunca las del Gati). 2) Evita acentuar los pulsos intermedios; solo acentúa los ${gati} inicios de frase hasta resolver en el Tiempo 1.`
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function loadVerticalJathi(gatiA, jathiA, gatiB, jathiB) {
        if (gatiA === jathiA || gatiB === jathiB) {
            alert('Cada capa debe usar un Jathi distinto a su Gati.');
            return;
        }
        if (gatiA === gatiB && jathiA === jathiB) {
            alert('Elige combinaciones distintas entre Pista A y Pista B para practicar una superposición vertical.');
            return;
        }
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const sameJathi = jathiA === jathiB;
        const lcmBeats = (jathiA * jathiB) / gcd(jathiA, jathiB);
        const typeLabel =
            gatiA === gatiB
                ? 'Mismo Gati · Distintos Jathis'
                : sameJathi
                    ? 'Mismo Jathi · Distintos Gatis (Polipulso)'
                    : 'Distinto Gati · Distinto Jathi';

        state.beatsPerBar = jathiA;
        state.beatsPerMeasure = jathiA;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = jathiA;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.currentBPM = Math.max(gatiA, gatiB) >= 6 ? 42 : 46;
        state.trackBEnabled = true;
        state.trackBMode = sameJathi ? 'sync' : 'polymeter';
        state.trackBBeats = jathiB;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = buildCycleBeats(jathiA, gatiA, jathiA);
        state.tracks.B = buildCycleBeats(jathiB, gatiB, jathiB);

        const gNameA = GATI_NAMES[gatiA] || `Gati ${gatiA}`;
        const gNameB = GATI_NAMES[gatiB] || `Gati ${gatiB}`;
        dynamicLesson = {
            id: '__random__',
            levelLabel: `Vertical Jathis · ${typeLabel}`,
            title: `${gNameA} Jathi ${jathiA}  vs  ${gNameB} Jathi ${jathiB}`,
            source: `Resolución conjunta en ${lcmBeats} tiempos (${lcmBeats / jathiA}×A = ${lcmBeats / jathiB}×B)`,
            desc: `Pista A ejecuta ${gNameA} Jathi ${jathiA} (${jathiA}T) y Pista B ejecuta ${gNameB} Jathi ${jathiB} (${jathiB}T) al mismo pulso. Ambas capas se reencuentran exactamente en el Tiempo 1 cada ${lcmBeats} pulsos.`,
            method: '1) Usa el Paneo L/R (Separar L/R) con audífonos para escuchar Pista A a la izquierda y Pista B a la derecha. 2) Canta A escuchando B, y luego invierte los roles.'
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    // =========================================================================
    // 12A. LABORATORIO AVANZADO: 35 TALAS+KRIYA, MUKTHAYI/KORVAI, 6 YATIS, TRIKALA, ATITA/ANAGATA
    // =========================================================================
    const SULADI_FAMILIES = {
        dhruva:  { name: 'Dhruva',  pattern: ['L', 'D', 'L', 'L'] },
        matya:   { name: 'Matya',   pattern: ['L', 'D', 'L'] },
        rupaka:  { name: 'Rupaka',  pattern: ['D', 'L'] },
        jhampa:  { name: 'Jhampa',  pattern: ['L', 'U', 'D'] },
        triputa: { name: 'Triputa', pattern: ['L', 'D', 'D'] },
        ata:     { name: 'Ata',     pattern: ['L', 'L', 'D', 'D'] },
        eka:     { name: 'Eka',     pattern: ['L'] }
    };
    const TALA_JATHI_NAMES = { 3: 'Tisra', 4: 'Chatusra', 5: 'Khanda', 7: 'Misra', 9: 'Sankeerna' };

    function loadTala35(familyKey, laghuJathi, gati) {
        const fam = SULADI_FAMILIES[familyKey] || SULADI_FAMILIES.triputa;
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const kriyas = [];
        const angaSams = [];
        const formulaParts = [];

        fam.pattern.forEach((anga) => {
            angaSams.push(kriyas.length);
            if (anga === 'L') {
                formulaParts.push(`L${laghuJathi}`);
                kriyas.push('👏 Palma');
                for (let f = 1; f < laghuJathi; f++) {
                    kriyas.push(`👆 D${f}`);
                }
            } else if (anga === 'D') {
                formulaParts.push('D2');
                kriyas.push('👏 Palma');
                kriyas.push('🤚 Giro');
            } else {
                formulaParts.push('U1');
                kriyas.push('👏 Palma');
            }
        });

        const totalBeats = kriyas.length;
        const samSet = new Set(angaSams);

        state.beatsPerBar = totalBeats;
        state.beatsPerMeasure = totalBeats;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = totalBeats;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = kriyas;
        state.currentBPM = gati >= 7 ? 44 : 58;
        state.trackBEnabled = true;
        if (state.trackBAutoMode) state.trackBMode = 'sync';
        state.trackBBeats = totalBeats;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;

        state.tracks.A = Array.from({ length: totalBeats }, (_, i) => {
            const st = Array(gati).fill(1);
            if (samSet.has(i)) st[0] = 2;
            return createSimpleBeat(gati, st);
        });
        state.tracks.B = buildPulseTrack(totalBeats, angaSams);

        const jName = TALA_JATHI_NAMES[laghuJathi] || String(laghuJathi);
        const alias = familyKey === 'triputa' && laghuJathi === 4 ? ' (Adi Tala)' : '';
        dynamicLesson = {
            id: '__random__',
            levelLabel: '35 Suladi Sapta Talas + Kriya',
            title: `${jName} ${fam.name} Tala${alias} — ${totalBeats} tiempos`,
            source: `Estructura: ${formulaParts.join(' + ')} · Gati ${gati} · Anga Sams en T${angaSams.map((x) => x + 1).join(', T')}`,
            desc: `Ciclo completo de ${totalBeats} pulsos con guía visual de gestos Kriya (👏 Palma, 👆 Dedos, 🤚 Giro) sobre cada tiempo y Anga Sams marcados en Pista B.`,
            method: '1) Realiza el gesto de mano (Kriya) indicado en la esquina superior derecha de cada tiempo. 2) Mantén el ciclo firme mientras cantas el Solkattu de Pista A.'
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function loadMukthayiCalculator(beats, gati, phraseA, gapK) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const cycleMatras = beats * gati;
        const mukLen = 3 * phraseA + 2 * gapK;
        const totalCycles = Math.max(1, Math.ceil(mukLen / cycleMatras));
        const totalMatras = totalCycles * cycleMatras;
        const leadIn = totalMatras - mukLen;

        // Construir secuencia exacta que termina en la última matra para resolver en el Sam del siguiente compás
        const flat = [];
        for (let i = 0; i < leadIn; i++) flat.push(i % gati === 0 ? 1 : 0);
        for (let rep = 0; rep < 3; rep++) {
            for (let n = 0; n < phraseA; n++) flat.push(n === 0 ? 2 : 1);
            if (rep < 2) {
                for (let g = 0; g < gapK; g++) flat.push(0);
            }
        }

        const totalBeats = clamp(totalCycles * beats, 1, 29);
        const beatsA = [];
        for (let b = 0; b < totalBeats; b++) {
            const st = [];
            for (let s = 0; s < gati; s++) {
                const idx = b * gati + s;
                st.push(flat[idx] !== undefined ? flat[idx] : 0);
            }
            beatsA.push(createSimpleBeat(gati, st));
        }

        const startBeat = Math.floor(leadIn / gati) + 1;
        const startMatra = (leadIn % gati) + 1;

        state.beatsPerBar = totalBeats;
        state.beatsPerMeasure = totalBeats;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = beats;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        state.currentBPM = gati >= 5 ? 48 : 60;
        state.trackBEnabled = true;
        if (state.trackBAutoMode) state.trackBMode = 'sync';
        state.trackBBeats = totalBeats;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = beatsA;
        state.tracks.B = buildPulseTrack(totalBeats, Array.from({ length: totalCycles }, (_, c) => c * beats));

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Calculadora de Mukthayi / Korvai',
            title: `Mukthayi (${phraseA} · ${gapK} · ${phraseA} · ${gapK} · ${phraseA}) en ${beats}T × Gati ${gati}`,
            source: `3×${phraseA} + 2×${gapK} = ${mukLen} matras · Inicio exacto: Tiempo ${startBeat}, Matra ${startMatra}`,
            desc: `Cadencia triple calculada matemáticamente (${totalCycles} ciclo${totalCycles > 1 ? 's' : ''} = ${totalMatras} matras) para aterrizar con exactitud milimétrica en el Sam (Tiempo 1 del siguiente compás).`,
            method: `1) Entra exactamente en el Tiempo ${startBeat}, Matra ${startMatra}. 2) Canta la frase de ${phraseA} tres veces respetando la pausa (Karvai) de ${gapK} matras hasta caer en el Tiempo 1.`
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function loadYati(type) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const defs = {
            sama:      { name: 'Sama Yati (Constante)',          beats: 4, gati: 4, groups: [4, 4, 4, 4],           desc: 'Longitud constante (4+4+4+4 = 16 matras): estabilidad rítmica uniforme.' },
            srotovaha: { name: 'Srotovaha Yati (Creciente)',     beats: 5, gati: 3, groups: [3, 5, 7],              desc: 'Forma de "río que se ensancha" (3+5+7 = 15 matras en 5T Tisra).' },
            gopuchha:  { name: 'Gopuchha Yati (Decreciente)',    beats: 5, gati: 3, groups: [7, 5, 3],              desc: 'Forma de "cola de vaca" decreciente (7+5+3 = 15 matras en 5T Tisra).' },
            damara:    { name: 'Damara Yati (Reloj de Arena)',   beats: 6, gati: 3, groups: [5, 3, 2, 3, 5],        desc: 'Contracción hacia el centro y expansión simétrica (5+3+2+3+5 = 18 matras en 6T Tisra).' },
            mridanga:  { name: 'Mridanga Yati (Diamante)',       beats: 4, gati: 4, groups: [1, 2, 3, 4, 3, 2, 1],  desc: 'Expansión hacia el centro y contracción simétrica (1+2+3+4+3+2+1 = 16 matras en 4T Chatusra).' },
            vishama:   { name: 'Vishama Yati (Irregular)',       beats: 7, gati: 3, groups: [5, 2, 7, 3, 4],        desc: 'Secuencia orgánica irregular (5+2+7+3+4 = 21 matras en 7T Tisra) resolviendo en Sam.' }
        };
        const d = defs[type] || defs.srotovaha;

        state.beatsPerBar = d.beats;
        state.beatsPerMeasure = d.beats;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = d.beats;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        state.currentBPM = 56;
        state.trackBEnabled = true;
        if (state.trackBAutoMode) state.trackBMode = 'sync';
        state.trackBBeats = d.beats;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = buildGroupedBar(d.beats, d.gati, d.groups);
        state.tracks.B = buildPulseTrack(d.beats);

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Los 6 Yatis (Formas Geométricas)',
            title: d.name,
            source: `Agrupación: ${d.groups.join(' + ')} = ${d.beats * d.gati} matras`,
            desc: d.desc,
            method: '1) Recita el Solkattu de cada bloque observando la forma geométrica. 2) Mantén el pulso de Pista B firme hasta aterrizar en el Tiempo 1.'
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function loadTrikala() {
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        state.beatsPerBar = 6;
        state.beatsPerMeasure = 6;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = 6;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        state.currentBPM = 48;
        state.trackBEnabled = true;
        if (state.trackBAutoMode) state.trackBMode = 'sync';
        state.trackBBeats = 6;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = [
            createSimpleBeat(2, [2, 1]),
            createSimpleBeat(2, [2, 1]),
            createSimpleBeat(4, [2, 1, 1, 1]),
            createSimpleBeat(4, [2, 1, 1, 1]),
            createBeat(2, [4, 4], [2, 1, 1, 1, 2, 1, 1, 1]),
            createBeat(2, [4, 4], [2, 1, 1, 1, 2, 1, 1, 1])
        ];
        state.tracks.B = buildPulseTrack(6, [0, 2, 4]);

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Trikala (3 Velocidades)',
            title: 'Trikala en Chatusra: 1ª (×1) · 2ª (×2) · 3ª (×4)',
            source: 'T1–T2: Corcheas (2) · T3–T4: Semicorcheas (4) · T5–T6: Fusas (8)',
            desc: 'Desarrolla el control de las tres velocidades clásicas (doblando exactamente la densidad cada 2 tiempos) manteniendo el pulso de Pista B inamovible.',
            method: '1) Siente la transición limpia de ×1 a ×2 y a ×4 sin acelerar el pulso base. 2) Practica también con el Acelerador Progresivo.'
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    function loadSamDisplacement(mode) {
        if (isPlaying) stopMetronome();
        activeRoutine = null;

        const isAtita = mode === 'atita';
        state.beatsPerBar = 4;
        state.beatsPerMeasure = 4;
        state.numMeasures = 1;
        state.selectedMeter = '4/4';
        state.timeSigNum = 4;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        state.currentBPM = 58;
        state.trackBEnabled = true;
        if (state.trackBAutoMode) state.trackBMode = 'sync';
        state.trackBBeats = 4;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;

        if (isAtita) {
            // Atita: resuelve 1 matra ANTES del Sam (en la 4ª semicorchea del Tiempo 4)
            state.tracks.A = [
                createSimpleBeat(4, [2, 1, 1, 1]),
                createSimpleBeat(4, [1, 2, 1, 1]),
                createSimpleBeat(4, [1, 1, 2, 1]),
                createSimpleBeat(4, [1, 1, 1, 2])
            ];
        } else {
            // Anagata: empieza y resuelve 1 matra DESPUÉS del Sam (silencio en matra 1 del Tiempo 1)
            state.tracks.A = [
                createSimpleBeat(4, [0, 2, 1, 1]),
                createSimpleBeat(4, [1, 1, 2, 1]),
                createSimpleBeat(4, [1, 1, 1, 2]),
                createSimpleBeat(4, [1, 1, 1, 1])
            ];
        }
        state.tracks.B = buildPulseTrack(4, [0]);

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Desplazamiento de Sam',
            title: isAtita ? 'Atita (Resolución 1 matra ANTES del Tiempo 1)' : 'Anagata (Resolución 1 matra DESPUÉS del Tiempo 1)',
            source: isAtita ? 'Anticipación de Sam · 5+5+5+1 en 4/4' : 'Retardo de Sam · Silencio inicial + 5+5+5 en 4/4',
            desc: isAtita
                ? 'Tres frases de 5 semicorcheas (15 matras) que aterrizan con fuerza en la última semicorchea del compás (1 matra antes del Sam).'
                : 'Deja 1 semicorchea de silencio en el Tiempo 1 para que toda la frase de 5+5+5 aterrice desplazada 1 matra después del Sam.',
            method: '1) Escucha Pista B marcando el pulso real de 4/4 mientras Pista A resuelve desplazada. 2) Usa el Paneo L/R para sentir la tensión contra el Tiempo 1.'
        };
        state.activeLessonId = '__random__';

        syncAllUI();
        saveState();
        closeAllModals();
    }

    // =========================================================================
    // 12A-BIS. GUÍAS POR RECURSO (TÉRMINOS OCCIDENTALES + KARNÁTICO EN PARÉNTESIS)
    // =========================================================================
    const RESOURCE_GUIDES = {
        guided: {
            title: 'Guía · Plan de Práctica Guiada Progresiva (Nivel 1 al 7)',
            subtitle: 'Ruta ordenada desde subdivisiones básicas hasta ciclos complejos, con autoevaluación inteligente.',
            sections: [
                {
                    heading: 'Metodología de Estudio en 4 Fases',
                    cards: [
                        { term: '1. Tempo Lento (Vilamba Laya) + Solfeo Rítmico (Solkattu)', meaning: 'Comienza siempre en tempo lento (40–50 BPM) recitando las sílabas rítmicas en voz alta mientras marcas el pulso o el gesto manual (Kriya).', use: 'Si dudas en quintillos (Khanda) o septillos (Misra), usa la Voz Sintetizada como guía.' },
                        { term: '2. Reloj Interno con Silencios', meaning: 'Activa el Entrenador de Silencios (compases mudos) o pulsa «🎲 Silencios» en el monitor para practicar con silencios aleatorios en las notas del mismo ejercicio.', use: 'Comprueba que aterrizas exacto en el Tiempo 1 (Sam) al volver el sonido.' },
                        { term: '3. Progresión de Nivel 1 a Nivel 7', meaning: 'El plan te lleva paso a paso: Nivel 1 Subdivisiones (Gatis) → Nivel 2 Particiones → Nivel 3 Polirritmia (Jathis) → Nivel 4 Polipulsos → Nivel 5 Fraseo Asimétrico (Jathi Bhedam) → Nivel 6 Modulación Métrica (Anuloma/Nadai) → Nivel 7 Ciclos y Cadencias (Talas/Yatis/Mukthayi).', use: 'Completa cada nivel antes de pasar al siguiente para construir una base sólida.' },
                        { term: '4. Autoevaluación Inteligente', meaning: 'Al terminar, pulsa «✅ Autoevaluar» e indica si estás En proceso (baja −4 BPM), Estable (activa Silencios o sube BPM) o Dominado (registra logro, racha diaria y avanza al siguiente ejercicio).', use: 'Tu avance global y racha quedan guardados automáticamente.' }
                    ]
                }
            ]
        },
        partitions: {
            title: 'Guía · Entrenamiento Básico de Particiones',
            subtitle: 'Todas las agrupaciones internas posibles en figuras musicales tradicionales con puntillos.',
            sections: [
                {
                    heading: 'Cómo practicar las Particiones',
                    cards: [
                        { term: 'Células Aditivas con Notación Tradicional', meaning: 'Cada subdivisión (tresillo, semicorcheas, quintillo, seisillo, septillo y fusas) se agrupa mediante ligaduras convertidas automáticamente en figuras tradicionales (corchea con puntillo, negra con puntillo, barras parciales).', use: 'Empieza en 3 y 4 y avanza progresivamente a 5, 6, 7 y 8.' },
                        { term: 'Unidad de Tiempo Automática en Pista B', meaning: 'Pista B muestra la figura de unidad de tiempo del compás elegido (Negra en 4/4, Corchea en 3/8, Blanca en 4/2, Negra con puntillo en 6/8), alineada verticalmente con el primer ataque de Pista A.', use: 'Cambia de compás en «Estructura de Compás» para distribuir las particiones en compases reales sin borrarlas.' }
                    ]
                }
            ]
        },
        jathis: {
            title: 'Guía · Acentuaciones Cruzadas (Jathis) y Posibilidades Verticales',
            subtitle: 'Explicación en teoría musical occidental (con equivalencia Karnática en paréntesis).',
            sections: [
                {
                    heading: '1. Subdivisión (Gati) y Acento Cruzado (Jathi) en Teoría Occidental',
                    cards: [
                        { term: 'Subdivisión Regular del Pulso (Gati)', meaning: 'Es la división equitativa de cada tiempo: tresillo (Tisra 3), semicorcheas (Chatusra 4), quintillo (Khanda 5), seisillo (Tisra 2ª vel. 6), septillo (Misra 7) y novillo (Sankeerna 9).', use: 'El número de la subdivisión (Gati) indica cuántos acentos se necesitan para volver a coincidir con el pulso.' },
                        { term: 'Acentuación Cruzada / Hemiola (Jathi)', meaning: 'Consiste en agrupar sistemáticamente cada 3, 4, 5 o 7 notas dentro de una subdivisión distinta, creando una hemiola o polirritmo (ej. acentuar cada 3 semicorcheas = 4 acentos en 3 tiempos = 4:3, Chatusra Jathi 3).', use: 'Siempre se cantan las sílabas de la nueva agrupación (Jathi), nunca las de la subdivisión base (Gati). En agrupación de 7: tresillo usa 3+4, semicorcheas 4+3 y quintillo 5+2.' }
                    ]
                },
                {
                    heading: '2. Posibilidades Verticales (Pista A vs Pista B)',
                    cards: [
                        { term: 'A) Misma Subdivisión (Gati) · Distintas Agrupaciones (Jathis)', meaning: 'Ambas pistas comparten la misma subdivisión (ej. semicorcheas) pero acentúan en ciclos distintos (ej. cada 3 en A vs cada 5 en B = un 3/4 contra 5/4 que coincide cada 15 tiempos).', use: 'Produce Polimetría de ciclo largo (12, 15, 20, 21, 28 o 35 tiempos). Pista B se ajusta automáticamente en Polimetría.' },
                        { term: 'B) Misma Agrupación (Jathi) · Distintas Subdivisiones (Gatis)', meaning: 'Ambas pistas resuelven en los mismos 3, 4, 5 o 7 tiempos pero con subdivisiones distintas (ej. semicorcheas vs tresillos agrupados de a 5): crea un Polipulso (dos tempos simultáneos).', use: 'Pista B se ajusta automáticamente en Sincronizado.' },
                        { term: 'C) Distinta Subdivisión (Gati) · Distinta Agrupación (Jathi)', meaning: 'Combina dos tempos simultáneos y ciclos polimétricos largos hasta converger en el Tiempo 1 (Sam).', use: 'Usa el Paneo Estéreo (Separar L/R) con audífonos para distinguir cada capa.' }
                    ]
                }
            ]
        },
        lab: {
            title: 'Guía · Laboratorio Rítmico Avanzado',
            subtitle: 'Ciclos métricos con gestos manuales (Talas/Kriya), cadencias triples (Mukthayi), formas geométricas (Yatis), triple velocidad (Trikala) y desplazamiento del Tiempo 1.',
            sections: [
                {
                    heading: 'Herramientas del Laboratorio',
                    cards: [
                        { term: 'Ciclos Métricos Largos (35 Suladi Talas) + Gesto Manual (Kriya)', meaning: 'Compases compuestos por secciones internas (Angas: Laghu L, Drutam D=2, Anudrutam U=1). Sobre cada tiempo aparece el gesto de dirección manual (👏 Palma, 👆 Dedos, 🤚 Giro).', use: 'Pista B marca automáticamente los inicios de sección (Anga Sams).' },
                        { term: 'Calculadora de Cadencia Triple (Mukthayi / Korvai)', meaning: 'Calcula el punto exacto de entrada (tiempo y subdivisión) para que una frase repetida 3 veces con silencios medidos (Karvai) aterrice exactamente en el Tiempo 1 (Sam).', use: 'Ajusta Frase A y Pausa K para crear tus propias cadencias de cierre.' },
                        { term: 'Formas Geométricas de Fraseo (Los 6 Yatis)', meaning: 'Constante (Sama), creciente (Srotovaha), decreciente (Gopuchha), reloj de arena (Damara), diamante (Mridanga) e irregular (Vishama).', use: 'Úsalos para dar dirección y forma arquitectónica a tus frases.' },
                        { term: 'Triple Velocidad (Trikala) y Resolución Desplazada (Atita / Anagata)', meaning: 'Trikala duplica la densidad (×1, ×2, ×4) sobre un pulso fijo. Atita resuelve 1 subdivisión ANTES del Tiempo 1 y Anagata 1 subdivisión DESPUÉS del Tiempo 1.', use: 'Mantén Pista B firme para sentir la tensión de la resolución anticipada o retardada.' }
                    ]
                }
            ]
        },
        random: {
            title: 'Guía · Generador Aleatorio de Entrenamientos',
            subtitle: 'Lectura rítmica a primera vista para consolidar independencia real.',
            sections: [
                {
                    heading: 'Cómo practicar lectura a primera vista',
                    cards: [
                        { term: 'Ejercicios Infinitos sin Memorización', meaning: 'Genera patrones nuevos de cambios de subdivisión (Gati Bhedam), particiones, polirritmia, polipulsos, fraseo asimétrico (Jathi Bhedam) o modulación métrica (Nadai Bhedam).', use: 'Dedica 5 minutos al final de tu práctica a leer patrones nuevos a tempo lento.' },
                        { term: 'Silencios Aleatorios sobre cualquier ejercicio', meaning: 'Pulsa «🎲 Silencios» en el monitor (o tecla R) para convertir aleatoriamente notas del ejercicio actual en silencios reales y entrenar la lectura espontánea.', use: 'Pulsa «↩ Notas» para restaurar el patrón original cuando quieras.' }
                    ]
                }
            ]
        },
        groove: {
            title: 'Guía · Laboratorio de Groove y Clave (16 Pasos)',
            subtitle: 'Sistema visual de 2 compases para analizar, crear y mejorar grooves sobre Clave 2-3 y 3-2.',
            sections: [
                {
                    heading: '1. Matriz Binaria, Descansos y Anticipaciones',
                    cards: [
                        { term: 'Matriz de 16 Posiciones (2 compases)', meaning: 'Divide 2 compases en 16 casillas iguales (corcheas en 4/4 o negras en 2/2). Las casillas impares (1, 3, 5, 7) son tiempos téticos y las pares (2, 4, 6, 8) son contratiempos.', use: 'Haz clic en cualquier casilla para activar o desactivar ataques y ver el cambio en vivo en la partitura.' },
                        { term: 'Descansos (Puntos de Reposo)', meaning: 'Un descanso es cualquier nota a la que NO le sigue inmediatamente otra nota en la casilla siguiente. El oído percibe el groove principalmente por dónde aterrizan estos descansos.', use: 'Las casillas en verde indican descansos bien ubicados; en rojo indican descansos sobre una zona ×.' },
                        { term: 'Anticipaciones (Corchea A♪ y Negra A♩)', meaning: 'Un descanso en contratiempo anticipa una corchea el pulso siguiente (síncopa). Un descanso en la casilla 7 (tiempo 4) sin ataque en el tiempo 1 siguiente crea la anticipación fuerte de negra.', use: 'Combina tiempos téticos con anticipaciones para evitar ritmos planos o mecánicos.' }
                    ]
                },
                {
                    heading: '2. Mapa de Clave (| · ╵ · ×) y Uniformidad Máxima',
                    cards: [
                        { term: 'Los 3 Estados del Mapa de Clave', meaning: 'Línea larga (|) = zonas fuertes donde mejor suenan los descansos; línea corta (╵) = zonas ocasionales; equis (×) = zonas poco frecuentes que suelen sentirse cruzadas con la clave.', use: 'Activa «🥁 Clave en B» y prueba voltear «Clave 2-3 ↔ 3-2» para escuchar la orientación exacta.' },
                        { term: 'Mejorar Groove (4 Pasos) y Uniformidad Máxima', meaning: 'Los 4 pasos transforman un ritmo plano en un groove con clave aplicando anticipaciones y eliminando descansos en ×. Uniformidad Máxima distribuye k golpes en n pasos lo más equidistantes posible (Tresillo 3/8, Cinquillo 5/8, Bossa 5/16).', use: 'Usa los botones Pos 2 / 4 / 6 / 8 junto al Pad de Precisión 0 ms para dominar cada contratiempo.' }
                    ]
                }
            ]
        }
    };

    function openResourceHelp(topicKey) {
        const guide = RESOURCE_GUIDES[topicKey];
        if (!guide || !dom.resourceHelpModal) return;
        dom.resourceHelpTitle.textContent = guide.title;
        dom.resourceHelpSubtitle.textContent = guide.subtitle;
        dom.resourceHelpBody.innerHTML = guide.sections
            .map(
                (sec) => `
            <div class="help-section">
                <h3 class="help-section-title">${escapeHtml(sec.heading)}</h3>
                <div class="glossary-grid">
                    ${sec.cards
                        .map(
                            (c) => `
                        <div class="glossary-card">
                            <div class="glossary-term">${escapeHtml(c.term)}</div>
                            <div class="glossary-meaning">${escapeHtml(c.meaning)}</div>
                            <div class="glossary-use">Uso: ${escapeHtml(c.use)}</div>
                        </div>`
                        )
                        .join('')}
                </div>
            </div>`
            )
            .join('');
        // Abre la guía ENCIMA del currículo sin cerrar el modal de Entrenamiento
        dom.resourceHelpModal.classList.add('open');
    }

    function closeResourceHelpOnly() {
        if (dom.resourceHelpModal) dom.resourceHelpModal.classList.remove('open');
    }

    function applyRandomRestsToCurrentExercise() {
        if (!preRestSnapshotA || preRestSnapshotA.length !== state.tracks.A.length) {
            preRestSnapshotA = state.tracks.A.map((b) => cloneBeat(b));
        }
        // Parte del patrón original y convierte ~30% de notas en silencios reales (conservando T1 nota 1 como ancla)
        state.tracks.A = preRestSnapshotA.map((origBeat, bIdx) => {
            const copy = cloneBeat(origBeat);
            for (let i = 0; i < copy.states.length; i++) {
                if (bIdx === 0 && i === 0) continue;
                if ((copy.states[i] === 1 || copy.states[i] === 2) && Math.random() < 0.32) {
                    copy.states[i] = 0;
                    // Si había ligaduras pegadas después, también se convierten en silencio para mantener la figura limpia
                    let k = i + 1;
                    while (k < copy.states.length && copy.states[k] === 3) {
                        copy.states[k] = 0;
                        k++;
                    }
                }
            }
            return copy;
        });
        if (dom.btnQuickRests) dom.btnQuickRests.classList.add('is-active');
        if (dom.btnQuickRestore) dom.btnQuickRestore.classList.remove('hidden');
        if (dom.fsBtnRests) dom.fsBtnRests.classList.add('is-active');
        if (dom.fsBtnRestore) dom.fsBtnRestore.classList.remove('hidden');
        syncAllUI();
        saveState();
    }

    function restoreNotesBeforeRandomRests() {
        if (!preRestSnapshotA) return;
        state.tracks.A = preRestSnapshotA.map((b) => cloneBeat(b));
        preRestSnapshotA = null;
        if (dom.btnQuickRests) dom.btnQuickRests.classList.remove('is-active');
        if (dom.btnQuickRestore) dom.btnQuickRestore.classList.add('hidden');
        if (dom.fsBtnRests) dom.fsBtnRests.classList.remove('is-active');
        if (dom.fsBtnRestore) dom.fsBtnRestore.classList.add('hidden');
        syncAllUI();
        saveState();
    }

    function updateStudyStreak() {
        const today = new Date().toISOString().slice(0, 10);
        if (progress.lastStudyDate === today) return;
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        if (progress.lastStudyDate === yesterday) {
            progress.streakDays = (progress.streakDays || 0) + 1;
        } else {
            progress.streakDays = 1;
        }
        progress.lastStudyDate = today;
        saveProgress();
    }

    function getGuidedPlanStatus() {
        let totalItems = 0;
        let doneItems = 0;
        let currentStage = GUIDED_STAGES[0];
        let nextLessonId = GUIDED_STAGES[0].items[0];
        let foundNext = false;

        const stageSummaries = GUIDED_STAGES.map((st) => {
            const done = st.items.filter((id) => !!progress.mastered[id]).length;
            totalItems += st.items.length;
            doneItems += done;
            const pct = Math.round((done / st.items.length) * 100);
            if (!foundNext && done < st.items.length) {
                foundNext = true;
                currentStage = st;
                nextLessonId = st.items.find((id) => !progress.mastered[id]) || st.items[0];
            }
            return { ...st, done, total: st.items.length, pct };
        });

        const overallPct = totalItems ? Math.round((doneItems / totalItems) * 100) : 0;
        return { stageSummaries, overallPct, currentStage, nextLessonId, allDone: !foundNext };
    }

    const GAMIF_RANKS = [
        { minXp: 0,    icon: '🎵', title: 'Iniciado Rítmico' },
        { minXp: 250,  icon: '🥁', title: 'Aprendiz de Pulso' },
        { minXp: 650,  icon: '🎼', title: 'Lector de Particiones' },
        { minXp: 1200, icon: '⚡', title: 'Intérprete Polirrítmico' },
        { minXp: 2000, icon: '🧭', title: 'Estratega Métrico' },
        { minXp: 3200, icon: '🏆', title: 'Virtuoso del Ritmo' },
        { minXp: 4800, icon: '👑', title: 'Maestro del Tiempo' }
    ];

    function computeGamification(status) {
        let xp = Math.floor((progress.totalMinutes || 0) * 5) + (progress.streakDays || 0) * 25;
        let evalCount = 0;
        let silencePassed = 0;
        const countedIds = new Set();

        Object.entries(progress.evals || {}).forEach(([id, ev]) => {
            if (!ev) return;
            evalCount++;
            countedIds.add(id);
            if (ev.rating === 'high') xp += 100;
            else if (ev.rating === 'mid') xp += 45;
            else xp += 20;
            if (ev.solkattu) xp += 15;
            if (ev.pulse) xp += 15;
            if (ev.silence) { xp += 15; silencePassed++; }
        });

        Object.entries(progress.mastered || {}).forEach(([id, ok]) => {
            if (ok && !countedIds.has(id)) xp += 80;
        });

        status.stageSummaries.forEach((st) => {
            if (st.pct === 100) xp += 200;
        });

        let curRankIdx = 0;
        for (let i = 0; i < GAMIF_RANKS.length; i++) {
            if (xp >= GAMIF_RANKS[i].minXp) curRankIdx = i;
        }
        const rank = GAMIF_RANKS[curRankIdx];
        const nextRank = GAMIF_RANKS[curRankIdx + 1] || null;
        const xpPct = nextRank
            ? clamp(Math.round(((xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100), 0, 100)
            : 100;

        const masteredTotal = Object.values(progress.mastered || {}).filter(Boolean).length;
        const stagePct = (id) => (status.stageSummaries.find((s) => s.id === id) || {}).pct || 0;

        const badges = [
            { icon: '🎯', name: 'Primer Dominio',       desc: 'Domina 1 ejercicio',                 unlocked: masteredTotal >= 1 },
            { icon: '🔥', name: 'Constancia 3 Días',    desc: 'Racha de 3 días seguidos',           unlocked: (progress.streakDays || 0) >= 3 },
            { icon: '🗓️', name: 'Disciplina Semanal',   desc: 'Racha de 7 días seguidos',           unlocked: (progress.streakDays || 0) >= 7 },
            { icon: '🧭', name: 'Guardián del Pulso',   desc: 'Supera 1 evaluación con silencio',   unlocked: silencePassed >= 1 },
            { icon: '🥉', name: 'Nivel 1 Completo',     desc: 'Completa Nivel 1 (Subdivisiones)',   unlocked: stagePct(1) === 100 },
            { icon: '🥈', name: 'Polirritmia Dominada', desc: 'Completa Nivel 3 (Jathis)',          unlocked: stagePct(3) === 100 },
            { icon: '🥇', name: 'Fraseo y Velocidades', desc: 'Completa Nivel 5 o Nivel 6',         unlocked: stagePct(5) === 100 || stagePct(6) === 100 },
            { icon: '👑', name: 'Plan Maestro 100%',    desc: 'Completa los 7 niveles guiados',     unlocked: status.allDone }
        ];
        const unlockedCount = badges.filter((b) => b.unlocked).length;
        return { xp, rank, nextRank, xpPct, badges, unlockedCount, evalCount };
    }

    function renderGuidedEvalReport(status, gamif) {
        if (!dom.guidedEvalReport) return;
        const ratingMap = {
            high: { cls: 'high', text: '🟢 Dominado' },
            mid:  { cls: 'mid',  text: '🟡 Estable' },
            low:  { cls: 'low',  text: '🔴 En proceso' }
        };

        const badgesHtml = `
            <div>
                <div style="font-size:11px; font-weight:900; text-transform:uppercase; letter-spacing:0.08em; color:var(--accent-amber); margin-bottom:6px;">
                    🏅 Medallas y Logros (${gamif.unlockedCount} / ${gamif.badges.length})
                </div>
                <div class="badges-grid">
                    ${gamif.badges
                        .map(
                            (b) => `
                        <div class="badge-chip ${b.unlocked ? 'unlocked' : ''}">
                            <span style="font-size:18px;">${b.icon}</span>
                            <div>
                                <div style="font-weight:800; color:var(--text-main);">${escapeHtml(b.name)}</div>
                                <div style="font-size:10px; color:var(--text-muted);">${escapeHtml(b.desc)}</div>
                            </div>
                        </div>`
                        )
                        .join('')}
                </div>
            </div>`;

        const rowsHtml = status.stageSummaries
            .map((st) => {
                const itemsHtml = st.items
                    .map((id) => {
                        const lesson = TRAINING_CURRICULUM.find((l) => l.id === id);
                        const ev = progress.evals[id];
                        const isMastered = !!progress.mastered[id];
                        const rInfo = ev && ratingMap[ev.rating]
                            ? ratingMap[ev.rating]
                            : isMastered
                                ? ratingMap.high
                                : { cls: 'none', text: '⚪ Pendiente' };
                        const bpmVal = (ev && ev.bpm) || progress.maxBpm[id] || null;
                        const checks = ev
                            ? [
                                  ev.solkattu ? '✓ Solkattu' : '',
                                  ev.pulse ? '✓ Pulso' : '',
                                  ev.silence ? '✓ Silencio' : ''
                              ]
                                  .filter(Boolean)
                                  .join(' · ')
                            : '';
                        return `
                        <div class="eval-report-row">
                            <div style="flex:1; min-width:170px;">
                                <div style="font-weight:800; color:var(--text-main);">${lesson ? escapeHtml(lesson.title) : escapeHtml(id)}</div>
                                <div style="font-size:10px; color:var(--text-muted);">
                                    ${bpmVal ? `Máx: ${bpmVal} BPM` : 'Aún sin registro'}${checks ? ` · ${checks}` : ''}${ev && ev.date ? ` · ${ev.date}` : ''}
                                </div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <span class="eval-pill ${rInfo.cls}">${rInfo.text}</span>
                                <button type="button" class="mini-btn eval-practice-btn" data-practice-lesson="${id}" style="padding:3px 7px;">▶</button>
                            </div>
                        </div>`;
                    })
                    .join('');
                return `
                <div style="display:flex; flex-direction:column; gap:5px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:900; color:var(--accent-blue); padding-top:4px;">
                        <span>${escapeHtml(st.name)} (${st.pct}%)</span>
                        <button type="button" class="stage-reset-btn" data-reset-stage="${st.id}" title="Reiniciar solo este nivel">↺ Reiniciar nivel</button>
                    </div>
                    ${itemsHtml}
                </div>`;
            })
            .join('');

        dom.guidedEvalReport.innerHTML = `
            ${badgesHtml}
            <div style="display:flex; flex-direction:column; gap:8px;">
                <div style="font-size:11px; font-weight:900; text-transform:uppercase; letter-spacing:0.08em; color:var(--accent-blue);">
                    📋 Evaluaciones Registradas por Nivel
                </div>
                ${rowsHtml}
            </div>`;
    }

    function resetGuidedStage(stageId) {
        const st = GUIDED_STAGES.find((s) => s.id === stageId);
        if (!st) return;
        if (!confirm(`¿Reiniciar el progreso y las evaluaciones de «${st.name}»?`)) return;
        st.items.forEach((id) => {
            delete progress.mastered[id];
            delete progress.evals[id];
            delete progress.maxBpm[id];
        });
        saveProgress();
        renderCurriculumModal();
        renderGuidedBanner();
    }

    function resetAllGuidedProgress() {
        if (!confirm('¿Reiniciar TODO el progreso del Plan Guiado (niveles, evaluaciones, récords de BPM, puntos XP y racha)?')) return;
        progress.mastered = {};
        progress.evals = {};
        progress.maxBpm = {};
        progress.totalMinutes = 0;
        progress.todayMinutes = 0;
        progress.streakDays = 0;
        progress.lastStudyDate = '';
        guidedSessionActive = false;
        saveProgress();
        renderCurriculumModal();
        renderGuidedBanner();
    }

    function renderGuidedPlanBox() {
        if (!dom.guidedStagesGrid || !dom.guidedNextSummary) return;
        const status = getGuidedPlanStatus();
        const gamif = computeGamification(status);
        const nextLesson = TRAINING_CURRICULUM.find((l) => l.id === status.nextLessonId);

        if (dom.gamificationBar) {
            const nextTxt = gamif.nextRank
                ? `Siguiente rango: ${gamif.nextRank.icon} ${gamif.nextRank.title} (${gamif.nextRank.minXp} XP)`
                : '¡Rango máximo alcanzado!';
            dom.gamificationBar.innerHTML = `
                <div class="gamif-top">
                    <span class="gamif-rank">${gamif.rank.icon} ${escapeHtml(gamif.rank.title)} · <strong>${gamif.xp} XP</strong></span>
                    <span class="gamif-stats">
                        <span>🔥 Racha: <strong>${progress.streakDays || 0}d</strong></span>
                        <span>🏅 Medallas: <strong>${gamif.unlockedCount}/${gamif.badges.length}</strong></span>
                        <span>📝 Eval.: <strong>${gamif.evalCount}</strong></span>
                    </span>
                </div>
                <div class="xp-track"><div class="xp-fill" style="width:${gamif.xpPct}%;"></div></div>
                <div style="font-size:10.5px; color:var(--text-muted); display:flex; justify-content:space-between;">
                    <span>${escapeHtml(nextTxt)}</span>
                    <span>${gamif.xpPct}%</span>
                </div>`;
        }

        if (status.allDone) {
            dom.guidedNextSummary.innerHTML = `<strong>¡Plan Completado al 100%!</strong> Puedes repasar cualquier etapa, reiniciar un nivel o usar el Generador Aleatorio.`;
            dom.btnStartGuided.textContent = '▶ Repasar Plan';
        } else {
            dom.guidedNextSummary.innerHTML = `<strong>Siguiente paso recomendado:</strong> ${escapeHtml(status.currentStage.name)} → <em>${nextLesson ? escapeHtml(nextLesson.title) : ''}</em> (Meta: ${status.currentStage.targetBpm} BPM)`;
            dom.btnStartGuided.textContent = '▶ Iniciar Sesión Guiada';
        }

        dom.guidedStagesGrid.innerHTML = status.stageSummaries
            .map((st) => {
                const isCur = !status.allDone && st.id === status.currentStage.id;
                const isDone = st.pct === 100;
                let cntHigh = 0, cntMid = 0, cntLow = 0;
                st.items.forEach((id) => {
                    const ev = progress.evals[id];
                    if (ev && ev.rating === 'high') cntHigh++;
                    else if (ev && ev.rating === 'mid') cntMid++;
                    else if (ev && ev.rating === 'low') cntLow++;
                    else if (progress.mastered[id]) cntHigh++;
                });
                const evalSummary = (cntHigh + cntMid + cntLow) > 0
                    ? `${cntHigh ? `🟢${cntHigh} ` : ''}${cntMid ? `🟡${cntMid} ` : ''}${cntLow ? `🔴${cntLow}` : ''}`.trim()
                    : 'Sin evaluar';
                return `
                <div class="stage-pill ${isCur ? 'is-current' : ''} ${isDone ? 'is-done' : ''}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-weight:800;">
                        <span>${escapeHtml(st.name)}</span>
                        <span style="display:inline-flex; align-items:center; gap:5px;">
                            <span>${st.pct}%</span>
                            <button type="button" class="stage-reset-btn" data-reset-stage="${st.id}" title="Reiniciar solo este nivel">↺</button>
                        </span>
                    </div>
                    <div class="stage-mini-bar"><div class="stage-mini-fill" style="width:${st.pct}%;"></div></div>
                    <div style="font-size:10px; color:var(--text-muted); font-weight:700;">Evaluación: ${evalSummary}</div>
                </div>`;
            })
            .join('');

        renderGuidedEvalReport(status, gamif);
    }

    function renderGuidedBanner() {
        if (!dom.guidedBanner) return;
        if (!guidedSessionActive || !state.activeLessonId) {
            dom.guidedBanner.classList.add('hidden');
            return;
        }
        const status = getGuidedPlanStatus();
        const curLesson = TRAINING_CURRICULUM.find((l) => l.id === state.activeLessonId);
        dom.guidedBannerText.innerHTML = `<strong>🧭 PRÁCTICA GUIADA (${status.overallPct}%):</strong> ${escapeHtml(status.currentStage.name)} · <em>${curLesson ? escapeHtml(curLesson.title) : ''}</em> · Meta: ${status.currentStage.targetBpm} BPM`;
        dom.guidedBanner.classList.remove('hidden');
    }

    function startGuidedSession() {
        const status = getGuidedPlanStatus();
        const lessonId = status.nextLessonId;
        if (isPlaying) stopMetronome();
        activeRoutine = null;
        guidedSessionActive = true;
        state.trackBAutoMode = true;
        applyLessonSilent(lessonId);
        // Si ya hubo una evaluación previa 'mid', arrancar ligeramente más cerca de la meta
        const prevEval = progress.evals[lessonId];
        if (prevEval && prevEval.rating === 'mid') {
            state.currentBPM = clamp(state.currentBPM + 4, 20, 400);
        } else if (prevEval && prevEval.rating === 'low') {
            state.currentBPM = clamp(state.currentBPM - 4, 20, 400);
        }
        updateStudyStreak();
        syncAllUI();
        renderGuidedBanner();
        saveState();
        closeAllModals();
    }

    function openEvalModal() {
        if (!dom.evalModal) return;
        if (isPlaying) stopMetronome();
        selectedEvalRating = null;
        const curLesson = TRAINING_CURRICULUM.find((l) => l.id === state.activeLessonId);
        dom.evalExerciseName.textContent = curLesson
            ? `${curLesson.title} · Practicado a ${state.currentBPM} BPM`
            : `Sesión actual · ${state.currentBPM} BPM`;
        dom.evalRatingGroup.querySelectorAll('.eval-rating-btn').forEach((b) =>
            b.classList.remove('selected-low', 'selected-mid', 'selected-high')
        );
        dom.evalChkSolkattu.checked = false;
        dom.evalChkPulse.checked = false;
        dom.evalChkSilence.checked = false;
        dom.evalAdviceBox.classList.add('hidden');
        openModal(dom.evalModal);
    }

    function updateEvalAdvicePreview() {
        if (!selectedEvalRating || !dom.evalAdviceBox) return;
        let msg = '';
        if (selectedEvalRating === 'low') {
            msg = 'Recomendación automática: bajaremos −4 BPM y activaremos la Voz Solkattu para afianzar el patrón en Vilamba Laya antes de avanzar.';
        } else if (selectedEvalRating === 'mid') {
            msg = dom.evalChkSilence.checked
                ? 'Recomendación automática: excelente control. Subiremos +4 BPM para consolidar la fluidez hacia la meta.'
                : 'Recomendación automática: activaremos el Entrenador de Silencios (3 activos / 1 mudo) y +2 BPM para probar tu reloj interno.';
        } else {
            msg = 'Recomendación automática: marcaremos este ejercicio como Dominado ✓, guardaremos tu récord de BPM y avanzaremos al siguiente paso del Plan Guiado.';
        }
        dom.evalAdviceBox.textContent = msg;
        dom.evalAdviceBox.classList.remove('hidden');
    }

    function submitSelfEvaluation() {
        if (!selectedEvalRating) {
            alert('Selecciona cómo sentiste tu dominio (En proceso, Estable o Dominado).');
            return;
        }
        updateStudyStreak();
        const lessonId = state.activeLessonId;
        if (lessonId && lessonId !== '__random__') {
            progress.evals[lessonId] = {
                rating: selectedEvalRating,
                bpm: state.currentBPM,
                solkattu: dom.evalChkSolkattu.checked,
                pulse: dom.evalChkPulse.checked,
                silence: dom.evalChkSilence.checked,
                date: new Date().toISOString().slice(0, 10)
            };
            const prevMax = progress.maxBpm[lessonId] || 0;
            if (state.currentBPM > prevMax) progress.maxBpm[lessonId] = state.currentBPM;

            if (selectedEvalRating === 'high') {
                progress.mastered[lessonId] = true;
            }
            saveProgress();
        }

        closeAllModals();

        if (selectedEvalRating === 'low') {
            state.currentBPM = clamp(state.currentBPM - 4, 20, 400);
            state.solkattuVoiceOn = true;
            syncAllUI();
            renderGuidedBanner();
            saveState();
        } else if (selectedEvalRating === 'mid') {
            if (!dom.evalChkSilence.checked) {
                state.silenceOn = true;
                state.silencePlayBars = 3;
                state.silenceMuteBars = 1;
                state.currentBPM = clamp(state.currentBPM + 2, 20, 400);
            } else {
                state.currentBPM = clamp(state.currentBPM + 4, 20, 400);
            }
            syncAllUI();
            renderGuidedBanner();
            saveState();
        } else {
            // Dominado -> avanzar automáticamente al siguiente ejercicio del Plan Guiado
            startGuidedSession();
        }
    }

    function renderCurriculumModal() {
        renderPartitionsExplorer();
        renderGuidedPlanBox();
        const totalCount = TRAINING_CURRICULUM.length;
        const masteredCount = TRAINING_CURRICULUM.filter((l) => progress.mastered[l.id]).length;
        const pct = Math.round((masteredCount / totalCount) * 100);

        dom.progressText.textContent = `Avance global: ${pct}%`;
        dom.progressTimeText.textContent = `Estudio hoy: ${Math.floor(progress.todayMinutes)} min · Total: ${Math.floor(progress.totalMinutes)} min · 🔥 Racha: ${progress.streakDays || 0} d`;
        dom.progressBarFill.style.width = `${pct}%`;

        const levels = [
            { id: 'all', label: 'Todos' },
            { id: '1', label: '1 · Gatis' },
            { id: '2', label: '2 · Particiones' },
            { id: '3', label: '3 · Jathis' },
            { id: '4', label: '4 · Polipulsos' },
            { id: '5', label: '5 · Jathi Bhedam' },
            { id: '6', label: '6 · Nadai / Ciclos' },
            { id: '7', label: '7 · Talas & Cadencias' }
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
        state.beatsPerMeasure = state.beatsPerBar;
        state.numMeasures = 1;
        state.selectedMeter = 'custom';
        state.timeSigNum = state.beatsPerBar;
        state.timeSigDen = 4;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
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

    // =========================================================================
    // 12B. EVALUADOR DE PRECISIÓN (PAD + MIC), EXPORTAR MIDI Y COMPARTIR URL
    // =========================================================================
    function evaluatePrecisionHit() {
        if (!isPlaying || !audioCtx || scheduledHitTimes.length === 0) {
            if (dom.precisionMs) dom.precisionMs.textContent = 'Inicia el metrónomo para medir tu precisión';
            return;
        }
        const now = audioCtx.currentTime;
        let closestDelta = Infinity;
        for (let i = 0; i < scheduledHitTimes.length; i++) {
            const d = now - scheduledHitTimes[i];
            if (Math.abs(d) < Math.abs(closestDelta)) closestDelta = d;
        }
        const ms = Math.round(closestDelta * 1000);
        if (Math.abs(ms) > 260) return;

        precisionHits++;
        const isExact = Math.abs(ms) <= 28;
        if (isExact) precisionExact++;
        const acc = Math.round((precisionExact / precisionHits) * 100);

        const clampedPct = clamp(50 + (ms / 100) * 50, 4, 96);
        if (dom.precisionNeedle) {
            dom.precisionNeedle.style.left = `${clampedPct}%`;
            dom.precisionNeedle.style.backgroundColor = isExact ? '#10b981' : '#ef4444';
        }
        if (dom.precisionMs) {
            if (isExact) dom.precisionMs.textContent = `✓ EXACTO (${ms >= 0 ? '+' : ''}${ms} ms)`;
            else if (ms < 0) dom.precisionMs.textContent = `← ADELANTADO (${ms} ms)`;
            else dom.precisionMs.textContent = `→ ATRASADO (+${ms} ms)`;
        }
        if (dom.precisionAcc) dom.precisionAcc.textContent = `${acc}% (${precisionHits})`;
    }

    function encodeVarLen(val) {
        let buffer = val & 0x7f;
        const out = [];
        while ((val >>= 7)) {
            buffer <<= 8;
            buffer |= (val & 0x7f) | 0x80;
        }
        while (true) {
            out.push(buffer & 0xff);
            if (buffer & 0x80) buffer >>= 8;
            else break;
        }
        return out;
    }

    function exportCurrentToMidi() {
        const PPQ = 480;
        const events = [];
        const numBars = 4;

        // Tempo meta event
        const mpqn = Math.round(60000000 / state.currentBPM);
        events.push({ tick: 0, bytes: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff] });

        const barTicks = state.beatsPerBar * PPQ;
        for (let bar = 0; bar < numBars; bar++) {
            const barStart = bar * barTicks;
            // Track A notes (Channel 10 = 0x99 / 0x89; 76 Hi Woodblock, 77 Low Woodblock)
            state.tracks.A.forEach((beat, bIdx) => {
                const beatStart = barStart + bIdx * PPQ;
                const baseTicks = PPQ / beat.base;
                let g = 0;
                for (let b = 0; b < beat.base; b++) {
                    const sub = beat.subDivs[b];
                    const subTicks = baseTicks / sub;
                    for (let s = 0; s < sub; s++) {
                        const st = beat.states[g++];
                        if (st === 1 || st === 2) {
                            const t = Math.round(beatStart + b * baseTicks + s * subTicks);
                            const note = st === 2 ? 76 : 77;
                            const vel = st === 2 ? 115 : 80;
                            events.push({ tick: t, bytes: [0x99, note, vel] });
                            events.push({ tick: t + Math.max(20, Math.round(subTicks * 0.5)), bytes: [0x89, note, 0] });
                        }
                    }
                }
            });

            // Track B notes if enabled (75 Claves)
            if (state.trackBEnabled) {
                const bBeats = state.trackBMode === 'poly' ? state.trackBBeats : state.beatsPerBar;
                const bStep = state.trackBMode === 'poly' ? barTicks / bBeats : PPQ;
                for (let bIdx = 0; bIdx < bBeats; bIdx++) {
                    const beat = state.tracks.B[bIdx % state.tracks.B.length];
                    if (!beat) continue;
                    const beatStart = barStart + bIdx * bStep;
                    const baseTicks = bStep / beat.base;
                    let g = 0;
                    for (let b = 0; b < beat.base; b++) {
                        const sub = beat.subDivs[b];
                        const subTicks = baseTicks / sub;
                        for (let s = 0; s < sub; s++) {
                            const st = beat.states[g++];
                            if (st === 1 || st === 2) {
                                const t = Math.round(beatStart + b * baseTicks + s * subTicks);
                                events.push({ tick: t, bytes: [0x99, 75, st === 2 ? 105 : 72] });
                                events.push({ tick: t + Math.max(20, Math.round(subTicks * 0.5)), bytes: [0x89, 75, 0] });
                            }
                        }
                    }
                }
            }
        }

        events.sort((a, b) => a.tick - b.tick);
        const trackBytes = [];
        let lastTick = 0;
        events.forEach((ev) => {
            const delta = Math.max(0, ev.tick - lastTick);
            lastTick = ev.tick;
            trackBytes.push(...encodeVarLen(delta), ...ev.bytes);
        });
        trackBytes.push(0x00, 0xff, 0x2f, 0x00); // End of track

        const len = trackBytes.length;
        const header = [
            0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
            0x00, 0x00, 0x00, 0x01, (PPQ >> 8) & 0xff, PPQ & 0xff,
            0x4d, 0x54, 0x72, 0x6b,
            (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff
        ];

        const blob = new Blob([new Uint8Array([...header, ...trackBytes])], { type: 'audio/midi' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `metronomo_pro_${state.currentBPM}bpm.mid`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function sharePatternUrl() {
        try {
            const payload = {
                beatsPerBar: state.beatsPerBar,
                beatsPerMeasure: state.beatsPerMeasure,
                numMeasures: state.numMeasures,
                currentBPM: state.currentBPM,
                selectedMeter: state.selectedMeter,
                timeSigNum: state.timeSigNum,
                timeSigDen: state.timeSigDen,
                trackBEnabled: state.trackBEnabled,
                trackBMode: state.trackBMode,
                trackBBeats: state.trackBBeats,
                dualView: state.dualView,
                partitionMode: state.partitionMode,
                partitionMeterBeats: state.partitionMeterBeats,
                tracks: state.tracks
            };
            const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
            const fullUrl = `${location.origin}${location.pathname}#p=${encodeURIComponent(b64)}`;
            history.replaceState(null, '', `#p=${encodeURIComponent(b64)}`);
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(fullUrl).then(() => {
                    dom.btnShareUrl.textContent = '¡Enlace copiado!';
                    setTimeout(() => (dom.btnShareUrl.textContent = 'Compartir'), 1600);
                });
            } else {
                prompt('Copia este enlace para compartir el ejercicio:', fullUrl);
            }
        } catch {
            alert('No se pudo generar el enlace compartido.');
        }
    }

    // =========================================================================
    // 12C. DESCARGA DIRECTA EN PDF REAL (100% CLIENTE / GITHUB PAGES / OFFLINE)
    // =========================================================================
    function buildPdfFromJpeg(jpegBytes, imgW, imgH) {
        // Página A4 horizontal o vertical según relación de aspecto de la partitura
        const landscape = imgW > imgH * 1.15;
        const pageW = landscape ? 842 : 595; // pt (A4)
        const pageH = landscape ? 595 : 842;
        const margin = 28;
        const maxW = pageW - margin * 2;
        const maxH = pageH - margin * 2;
        const scale = Math.min(maxW / imgW, maxH / imgH);
        const drawW = imgW * scale;
        const drawH = imgH * scale;
        const drawX = (pageW - drawW) / 2;
        const drawY = pageH - margin - drawH;

        const enc = new TextEncoder();
        const chunks = [];
        let offset = 0;
        const offsets = [0];

        const pushStr = (s) => {
            const b = enc.encode(s);
            chunks.push(b);
            offset += b.length;
        };
        const pushBytes = (b) => {
            chunks.push(b);
            offset += b.length;
        };

        pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

        // Obj 1: Catalog
        offsets.push(offset);
        pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

        // Obj 2: Pages
        offsets.push(offset);
        pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

        // Obj 3: Page
        offsets.push(offset);
        pushStr(
            `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
        );

        // Obj 4: JPEG Image XObject
        offsets.push(offset);
        pushStr(
            `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
        );
        pushBytes(jpegBytes);
        pushStr('\nendstream\nendobj\n');

        // Obj 5: Content stream placing image
        const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
        const contentBytes = enc.encode(contentStream);
        offsets.push(offset);
        pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
        pushBytes(contentBytes);
        pushStr('endstream\nendobj\n');

        // Cross-reference table
        const xrefPos = offset;
        pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
        for (let i = 1; i < offsets.length; i++) {
            pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
        }
        pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

        return new Blob(chunks, { type: 'application/pdf' });
    }

    function exportDirectPdf() {
        const prevBtnText = dom.btnPrint.textContent;
        dom.btnPrint.textContent = 'Generando...';

        // Re-render temporal en modo claro para hoja limpia blanco/negro si estaba en modo oscuro
        const wasDark = state.isDarkMode;
        if (wasDark) {
            state.isDarkMode = false;
            renderNotationSVG();
        }

        const svgEl = dom.notationSvg;
        const vb = svgEl.viewBox.baseVal;
        const svgW = vb && vb.width ? vb.width : 1000;
        const svgH = vb && vb.height ? vb.height : 180;

        const clone = svgEl.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('width', String(svgW));
        clone.setAttribute('height', String(svgH));
        clone.setAttribute('font-family', 'system-ui, -apple-system, Segoe UI, Arial, sans-serif');
        // Eliminar cursores, recuadros de selección y hitboxes (que sin CSS externo SVG pinta en negro)
        clone.querySelectorAll('.svg-playhead, .beat-hitbox, .interactive-note').forEach((el) => el.remove());
        // Insertar fondo blanco explícito dentro del SVG
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('x', '0');
        bgRect.setAttribute('y', '0');
        bgRect.setAttribute('width', String(svgW));
        bgRect.setAttribute('height', String(svgH));
        bgRect.setAttribute('fill', '#ffffff');
        clone.insertBefore(bgRect, clone.firstChild);

        const svgStr = new XMLSerializer().serializeToString(clone);
        const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);

        if (wasDark) {
            state.isDarkMode = true;
            renderNotationSVG();
        }

        const img = new Image();
        img.onload = () => {
            try {
                const canvasW = 1600;
                const scale = (canvasW - 96) / svgW;
                const drawnSvgH = Math.round(svgH * scale);
                const headerH = 148;
                const footerH = 60;
                const canvasH = Math.max(900, headerH + drawnSvgH + footerH + 40);

                const canvas = document.createElement('canvas');
                canvas.width = canvasW;
                canvas.height = canvasH;
                const ctx = canvas.getContext('2d');

                // Fondo blanco nítido
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvasW, canvasH);

                // Encabezado editorial
                ctx.fillStyle = '#0f172a';
                ctx.font = '900 38px system-ui, -apple-system, Segoe UI, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('METRÓNOMO PRO — Hoja de Estudio', canvasW / 2, 58);

                const activeLesson =
                    state.activeLessonId === '__random__'
                        ? dynamicLesson
                        : TRAINING_CURRICULUM.find((l) => l.id === state.activeLessonId);
                const subTitle = activeLesson
                    ? `${activeLesson.title}  ·  ${state.currentBPM} BPM (${getItalianTempoLabel(state.currentBPM)})`
                    : `${state.currentBPM} BPM · ${getItalianTempoLabel(state.currentBPM)} · ${getLayaLabel(state.currentBPM)}`;

                ctx.fillStyle = '#475569';
                ctx.font = '600 22px system-ui, -apple-system, Segoe UI, sans-serif';
                ctx.fillText(subTitle, canvasW / 2, 98);

                ctx.strokeStyle = '#cbd5e1';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(48, 120);
                ctx.lineTo(canvasW - 48, 120);
                ctx.stroke();

                // Partitura SVG a alta resolución
                ctx.drawImage(img, 48, headerH, canvasW - 96, drawnSvgH);

                // Pie de página con créditos
                ctx.fillStyle = '#64748b';
                ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
                ctx.fillText('Juan Miguel Ríos Redondo · METRÓNOMO PRO — Explora, construye y domina el ritmo.', canvasW / 2, canvasH - 28);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
                const binStr = atob(dataUrl.split(',')[1]);
                const jpegBytes = new Uint8Array(binStr.length);
                for (let i = 0; i < binStr.length; i++) jpegBytes[i] = binStr.charCodeAt(i);

                const pdfBlob = buildPdfFromJpeg(jpegBytes, canvasW, canvasH);
                const pdfUrl = URL.createObjectURL(pdfBlob);
                const a = document.createElement('a');
                a.href = pdfUrl;
                a.download = `metronomo_pro_${state.currentBPM}bpm.pdf`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(pdfUrl), 1500);
            } finally {
                URL.revokeObjectURL(svgUrl);
                dom.btnPrint.textContent = prevBtnText;
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(svgUrl);
            dom.btnPrint.textContent = prevBtnText;
            window.print();
        };
        img.src = svgUrl;
    }

    // =========================================================================
    // 12D. NAVEGACIÓN MÓVIL POR PESTAÑAS + TUTORIAL INTERACTIVO (12 PASOS)
    // =========================================================================
    let currentMobileTab = 'tempo';

    function setMobileTab(tabName) {
        currentMobileTab = tabName;
        if (dom.mobileNavTabs) {
            dom.mobileNavTabs.querySelectorAll('.mobile-tab-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.mtab === tabName);
            });
        }
        document.querySelectorAll('[data-mobile-group]').forEach((el) => {
            const matches = el.dataset.mobileGroup === tabName;
            el.classList.toggle('mobile-section-hidden', !matches);
        });
    }

    const TOUR_STEPS = [
        {
            selector: null,
            mobileTab: 'tempo',
            title: 'Bienvenido a METRÓNOMO PRO',
            desc: 'Este recorrido interactivo de 14 pasos te mostrará cómo aprovechar cada herramienta para explorar, construir y dominar el ritmo en escritorio, tablet o celular.',
            tip: 'Puedes avanzar, retroceder o cerrar el tutorial en cualquier momento.'
        },
        {
            selector: '#monitor-section',
            mobileTab: 'tempo',
            title: 'Partitura Multi-Sistema, Fraccionario y Cursor',
            desc: 'Visualiza la partitura en sistemas completos con notación musical tradicional: puntillos, silencios vectoriales, ligaduras y sílabas rítmicas (Solkattu). Haz clic en cualquier nota para cambiar su estado o en el fraccionario para abreviar 4/4 (C) y 2/2 (Alla Breve).',
            tip: 'Activa «Cursor: ON» (tecla C) para seguir cada figura con desplazamiento inteligente.'
        },
        {
            selector: '.track-tabs',
            mobileTab: 'tempo',
            title: 'Pista A, Pista B Automática y Vista Dual',
            desc: 'Trabaja con dos capas rítmicas simultáneas: Pista A (principal) y Pista B (acompañamiento, unidad de tiempo, polimetría o polirritmia). Con «Modo Pista B: Automático», cada entrenamiento configura Pista B por ti y «Vista Dual» (tecla D) apila ambas partituras.',
            tip: 'En escritorio usa las teclas A y B para alternar rápidamente entre pistas.'
        },
        {
            selector: '#btn-quick-rests',
            mobileTab: 'tempo',
            title: 'Silencios Aleatorios, Zoom, PDF, MIDI y Compartir',
            desc: 'Directamente en la barra superior del monitor tienes Zoom (🔍−/🔍+), «🎲 Silencios» (tecla R) para convertir aleatoriamente notas del ejercicio actual en silencios reales, «↩ Notas» para restaurarlas, descarga directa en PDF blanco/negro, exportación MIDI (.mid) y Compartir enlace.',
            tip: 'Usa «🎲 Silencios» sobre cualquier ejercicio para entrenar lectura espontánea y pulso interno.'
        },
        {
            selector: '#btn-fullscreen-score',
            mobileTab: 'tempo',
            title: 'Pantalla Completa de Partitura y Controles Ocultables',
            desc: 'Pulsa «⛶ Pantalla» (o la tecla M) para expandir la partitura a toda la pantalla. En este modo aparece una barra minimalista con solo lo esencial (Iniciar/Detener, BPM, Zoom, Silencios Aleatorios, Pad y Salir).',
            tip: 'Pulsa «👁 Ocultar» (o tecla H) para ver el 100 % de la pantalla limpia; toca «⚙ Controles» para mostrarla de nuevo.'
        },
        {
            selector: '#btn-toggle-pad',
            mobileTab: 'tempo',
            title: 'Evaluador de Precisión (Pad Táctil 0 ms)',
            desc: 'Pulsa «🎯 Pad» para abrir el Pad de Precisión justo debajo de la partitura (también disponible en Pantalla Completa). Al golpearlo con el dedo o la tecla P mide tu desviación exacta en milisegundos sin quitar la vista de las figuras.',
            tip: 'Responde al instante exacto del contacto (pointerdown) sin retardo.'
        },
        {
            selector: '#card-tempo',
            mobileTab: 'tempo',
            title: 'Tempo (20–400 BPM), Italiano, Velocidad (Laya) y Tap Tempo',
            desc: 'Ajusta el pulso desde 20 hasta 400 BPM viendo a la vez el término clásico en italiano (Largo, Andante, Allegro, Prestissimo...) y el rango de velocidad carnática (Laya).',
            tip: 'Usa «Tap Tempo» (tecla T) o las flechas ↑/↓ (+Shift = ±5 BPM) para fijar el pulso.'
        },
        {
            selector: '#card-meter',
            mobileTab: 'tempo',
            title: 'Compases, Cantidad de Compases y Polimetría / Polirritmia',
            desc: 'Elige compases simples, compuestos o de amalgama, y usa «Cantidad de Compases (− / +)» para agregar los compases que necesites sin cambiar el compás (con barras divisorias sólidas y numeración Comp. 1, Comp. 2...). Con Pista B activa puedes usar Polimetría o Polirritmia a:b.',
            tip: 'Al agregar compases, cada nuevo compás copia el patrón anterior y puedes editarlo de forma independiente.'
        },
        {
            selector: '#editor-section',
            mobileTab: 'editor',
            title: 'Editor de Tiempos, Bases Anidadas y Articulaciones',
            desc: 'Selecciona cualquier tiempo (o Compás y Tiempo como C1·T1, C2·T1 cuando tienes varios compases), elige su base (Simple, Binaria, Ternaria, Cuaternaria), ajusta subdivisiones anidadas y cicla cada nota entre Acento (>), Normal (•), Ligadura (⌒) y Silencio (—).',
            tip: 'Usa «Copiar T», «Pegar T» y «Aplicar a todos» para construir varios compases en segundos.'
        },
        {
            selector: '#card-mixer',
            mobileTab: 'audio',
            title: 'Mezclador, Voz Silábica (Solkattu), Paneo L/R y Dron',
            desc: 'Regula el volumen de Pista A, Pista B y Pulso guía, elige entre 6 timbres percusivos o la Voz Silábica sintetizada (Solkattu), separa Pista A/B en izquierda/derecha con audífonos y activa el Dron armónico de referencia (Do a Si).',
            tip: 'La síntesis vocal funciona 100 % offline sin depender de internet.'
        },
        {
            selector: '#card-trainers',
            mobileTab: 'trainers',
            title: 'Entrenadores Avanzados de Estudio',
            desc: 'Combina Cuenta Previa (1 o 2 compases), Swing / Feel (50 %–75 %), Bucle de Sección (Loop A–B), Entrenador de Silencios por compases (fijos o aleatorios), Acelerador Progresivo (Accelerando), Flash visual y Vibración móvil.',
            tip: 'En varios compases, tanto la Cuenta Previa como el Entrenador de Silencios respetan el compás real.'
        },
        {
            selector: '#btn-training',
            mobileTab: 'tempo',
            title: 'Plan de Práctica Guiada Progresiva (Nivel 1 al 7)',
            desc: 'Abre «Entrenamiento» para seguir el Plan Guiado paso a paso desde el Nivel 1 (Subdivisiones) hasta el Nivel 7 (Ciclos y Cadencias), con barra de avance, racha diaria y Autoevaluación que ajusta el tempo o avanza de nivel automáticamente.',
            tip: 'Cada sección incluye un botón «? Guía» con teoría occidental (y términos carnáticos) que se abre encima sin cerrar el currículo.'
        },
        {
            selector: '#btn-training',
            mobileTab: 'tempo',
            title: 'Particiones, Acentuaciones Cruzadas (Jathis) y Laboratorio',
            desc: 'Dentro de «Entrenamiento» también dispones de todas las Particiones (3 a 8), el Explorador de Acentuaciones Cruzadas (15 Jathis y 66 combinaciones verticales), 35 ciclos métricos (Talas) con gestos manuales (Kriya), Calculadora de Cadencias Triples (Mukthayi), Formas Geométricas (Yatis), Triple Velocidad (Trikala), Resoluciones Desplazadas (Atita/Anagata) y Generador Aleatorio.',
            tip: 'En Particiones puedes cambiar el compás después de cargarlas para distribuirlas sin perder ninguna célula.'
        },
        {
            selector: '#btn-routines',
            mobileTab: 'tempo',
            title: 'Rutinas de Estudio, Presets JSON y Atajos',
            desc: 'Encadena ejercicios en «Rutinas» con cambio automático cada N compases, guarda o exporta tus propios patrones en «Presets» y consulta todos los atajos de teclado en «Ayuda».',
            tip: '¡Listo! Ya dominas todas las herramientas de METRÓNOMO PRO.'
        }
    ];

    let tourIndex = -1;
    let currentHighlightedEl = null;

    function clearTourHighlight() {
        if (currentHighlightedEl) {
            currentHighlightedEl.classList.remove('tour-highlight');
            currentHighlightedEl = null;
        }
    }

    function showTourStep(idx) {
        if (idx < 0 || idx >= TOUR_STEPS.length) {
            endTutorial();
            return;
        }
        tourIndex = idx;
        const step = TOUR_STEPS[idx];
        clearTourHighlight();

        if (step.mobileTab) setMobileTab(step.mobileTab);

        if (step.selector) {
            const el = document.querySelector(step.selector);
            if (el) {
                currentHighlightedEl = el;
                el.classList.add('tour-highlight');
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }

        dom.tourStepBadge.textContent = `Paso ${idx + 1} / ${TOUR_STEPS.length}`;
        dom.tourTitle.textContent = step.title;
        dom.tourDesc.textContent = step.desc;
        dom.tourTip.textContent = `Consejo: ${step.tip}`;
        dom.btnTourPrev.style.visibility = idx === 0 ? 'hidden' : 'visible';
        dom.btnTourNext.textContent = idx === TOUR_STEPS.length - 1 ? 'Finalizar ✓' : 'Siguiente →';

        dom.tourDots.innerHTML = TOUR_STEPS.map(
            (_, i) => `<span class="tour-dot ${i === idx ? 'active' : ''}"></span>`
        ).join('');

        dom.tourOverlay.classList.add('open');
    }

    function startTutorial() {
        closeAllModals();
        showTourStep(0);
    }

    function endTutorial() {
        clearTourHighlight();
        tourIndex = -1;
        if (dom.tourOverlay) dom.tourOverlay.classList.remove('open');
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
        if (dom.resourceHelpModal) dom.resourceHelpModal.classList.remove('open');
        if (dom.evalModal) dom.evalModal.classList.remove('open');
        if (dom.installModal) dom.installModal.classList.remove('open');
    }

    function mergeBeats44To22(beatsArr) {
        const out = [];
        for (let i = 0; i < beatsArr.length; i += 2) {
            const b1 = beatsArr[i] || createBeat(1);
            const b2 = beatsArr[i + 1] || createBeat(1);
            const s1 = b1.states.length;
            const s2 = b2.states.length;
            if (b1.base === 1 && b2.base === 1 && s1 === s2 && s1 + s2 <= 9) {
                out.push(createSimpleBeat(s1 + s2, [...b1.states, ...b2.states]));
            } else {
                const sub1 = clamp(s1, 1, 9);
                const sub2 = clamp(s2, 1, 9);
                out.push(createBeat(2, [sub1, sub2], [...b1.states.slice(0, sub1), ...b2.states.slice(0, sub2)]));
            }
        }
        return out;
    }

    function splitBeats22To44(beatsArr) {
        const out = [];
        beatsArr.forEach((b) => {
            if (b.base === 2) {
                const n1 = b.subDivs[0] || 1;
                const n2 = b.subDivs[1] || 1;
                out.push(createSimpleBeat(n1, b.states.slice(0, n1)));
                out.push(createSimpleBeat(n2, b.states.slice(n1, n1 + n2)));
            } else if (b.states.length === 1) {
                const st0 = b.states[0];
                out.push(createSimpleBeat(1, [st0]));
                out.push(createSimpleBeat(1, [st0 === 0 ? 0 : 3]));
            } else if (b.states.length % 2 === 0) {
                const half = b.states.length / 2;
                out.push(createSimpleBeat(half, b.states.slice(0, half)));
                out.push(createSimpleBeat(half, b.states.slice(half)));
            } else {
                const h1 = Math.ceil(b.states.length / 2);
                const h2 = Math.max(1, b.states.length - h1);
                out.push(createSimpleBeat(h1, b.states.slice(0, h1)));
                out.push(createSimpleBeat(h2, b.states.slice(h1)));
            }
        });
        return out;
    }

    function buildDefaultLatinClave44() {
        // Clave de Son 3-2 en 2 compases de 4/4 (8 tiempos en corcheas)
        return [
            createSimpleBeat(2, [2, 0]),
            createSimpleBeat(2, [0, 2]),
            createSimpleBeat(2, [0, 0]),
            createSimpleBeat(2, [2, 0]),
            createSimpleBeat(2, [0, 0]),
            createSimpleBeat(2, [2, 0]),
            createSimpleBeat(2, [2, 0]),
            createSimpleBeat(2, [0, 0])
        ];
    }

    function convertMeter44And22() {
        isCompare44_22 = false;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;
        const mBeats = state.numMeasures > 1 ? state.beatsPerMeasure : state.beatsPerBar;
        const nMeas = state.numMeasures || 1;

        if (mBeats === 4) {
            // 1 compás de 4/4 (4 negras) = 2 compases de 2/2 (2 + 2 blancas) al MISMO pulso (♩ = 𝅗𝅥)
            // Las figuras pasan al DOBLE de su valor escrito: negra -> blanca, corcheas -> negras, semicorcheas -> corcheas
            const nextMeasures = Math.min(16, nMeas * 2);
            state.selectedMeter = '2/2';
            state.timeSigNum = 2;
            state.timeSigDen = 2;
            state.abbrTimeSig = true;
            state.beatsPerMeasure = 2;
            state.numMeasures = nextMeasures;
            state.beatsPerBar = state.tracks.A.length;
            state.selectedBeatIndex = 0;
            dynamicLesson = {
                id: '__random__',
                levelLabel: 'Equivalencia Real 4/4 ↔ 2/2',
                title: `Convertido a 2/2 Compás Partido (${nextMeasures} compases · 𝅗𝅥 = ${state.currentBPM} BPM)`,
                source: `1 compás de 4/4 (4 negras) = 2 compases de 2/2 (2 + 2 blancas) · Figuras al doble`,
                desc: 'Cada negra de 4/4 pasa a blanca (𝅗𝅥), cada par de corcheas pasa a negras (♩ ♩) y las semicorcheas pasan a corcheas (♫♫) manteniendo exactamente el mismo pulso.',
                method: 'Pulsa nuevamente «⇄ Convertir 4/4 ↔ 2/2» para volver a 4/4 (figuras a la mitad).'
            };
            state.activeLessonId = '__random__';
        } else if (mBeats === 2) {
            // 2 compases de 2/2 (4 blancas) = 1 compás de 4/4 (4 negras) al MISMO pulso (𝅗𝅥 = ♩)
            // Si había un número impar de compases de 2/2 (ej. 1 compás = 2 blancas), se repite el último compás para completar el compás de 4/4
            if (nMeas % 2 === 1) {
                const tailA = state.tracks.A.slice(-2).map(cloneBeat);
                state.tracks.A.push(...tailA);
                if (state.trackBMode === 'sync') {
                    const tailB = state.tracks.B.slice(-2).map(cloneBeat);
                    state.tracks.B.push(...tailB);
                }
            }
            const nextMeasures = Math.max(1, Math.ceil(nMeas / 2));
            state.selectedMeter = '4/4';
            state.timeSigNum = 4;
            state.timeSigDen = 4;
            state.beatsPerMeasure = 4;
            state.numMeasures = nextMeasures;
            state.beatsPerBar = state.tracks.A.length;
            state.selectedBeatIndex = 0;
            dynamicLesson = {
                id: '__random__',
                levelLabel: 'Equivalencia Real 4/4 ↔ 2/2',
                title: `Convertido a 4/4 (${nextMeasures} compás${nextMeasures > 1 ? 'es' : ''} · ♩ = ${state.currentBPM} BPM)`,
                source: `2 compases de 2/2 (2 + 2 blancas) = 1 compás de 4/4 (4 negras) · Figuras a la mitad`,
                desc: 'Cada blanca (𝅗𝅥) de 2/2 pasa a negra (♩), las negras pasan a corcheas (♫) y las corcheas pasan a semicorcheas (♬♬) manteniendo exactamente el mismo pulso.',
                method: 'Pulsa «⇄ Convertir 4/4 ↔ 2/2» para volver a escribirlo en 2/2 (¢).'
            };
            state.activeLessonId = '__random__';
        } else {
            // Si estaba en otro compás, carga ejemplo musical en 4/4 (negra, 2 corcheas, 4 semicorcheas, negra) listo para convertir
            state.tracks.A = [
                createSimpleBeat(1, [2]),
                createSimpleBeat(2, [1, 1]),
                createSimpleBeat(4, [2, 1, 1, 1]),
                createSimpleBeat(1, [1])
            ];
            state.selectedMeter = '4/4';
            state.timeSigNum = 4;
            state.timeSigDen = 4;
            state.beatsPerMeasure = 4;
            state.numMeasures = 1;
            state.beatsPerBar = 4;
            state.currentBPM = 84;
            state.selectedBeatIndex = 0;
            dynamicLesson = {
                id: '__random__',
                levelLabel: 'Equivalencia Real 4/4 ↔ 2/2',
                title: 'Ejemplo cargado en 4/4 (♩ · ♫ · ♬♬ · ♩)',
                source: 'Pulsa «⇄ Convertir 4/4 ↔ 2/2» para verlo en 2 compases de 2/2 (𝅗𝅥 · ♩♩ | ♫♫ · 𝅗𝅥)',
                desc: 'Se cargó 1 compás de 4/4 con negras, corcheas y semicorcheas para observar la duplicación exacta de figuras al pasar a 2/2.',
                method: 'Alterna entre 4/4 y 2/2 o pulsa «👁 Comparar 4/4 y 2/2» para ver ambos pentagramas a la vez.'
            };
            state.activeLessonId = '__random__';
        }

        ensureTrackLengths();
        if (currentBeatA >= state.beatsPerBar) currentBeatA = currentBeatA % state.beatsPerBar;
        if (currentBeatB >= state.tracks.B.length) currentBeatB = currentBeatB % Math.max(1, state.tracks.B.length);
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);
        syncAllUI();
        saveState();
    }

    function compareMeter44And22() {
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;

        const mBeats = state.numMeasures > 1 ? state.beatsPerMeasure : state.beatsPerBar;
        let beatsSrc = null;
        let nMeas44 = 1;

        if (mBeats === 4) {
            beatsSrc = state.tracks.A.map((b) => cloneBeat(b));
            nMeas44 = state.numMeasures || 1;
        } else if (mBeats === 2) {
            beatsSrc = state.tracks.A.map((b) => cloneBeat(b));
            if (beatsSrc.length % 4 !== 0) {
                const tail = beatsSrc.slice(-2).map(cloneBeat);
                beatsSrc.push(...tail);
            }
            nMeas44 = Math.max(1, Math.round(beatsSrc.length / 4));
        } else {
            beatsSrc = [
                createSimpleBeat(1, [2]),
                createSimpleBeat(2, [1, 1]),
                createSimpleBeat(4, [2, 1, 1, 1]),
                createSimpleBeat(1, [1])
            ];
            nMeas44 = 1;
        }

        isCompare44_22 = true;
        state.selectedMeter = '4/4';
        state.timeSigNum = 4;
        state.timeSigDen = 4;
        state.abbrTimeSig = true;
        state.beatsPerMeasure = 4;
        state.numMeasures = nMeas44;
        state.beatsPerBar = beatsSrc.length;
        state.trackBEnabled = true;
        state.trackBAutoMode = false;
        state.trackBMode = 'sync';
        state.trackBBeats = beatsSrc.length;
        state.dualView = true;
        state.activeTrack = 'A';
        state.selectedBeatIndex = 0;
        state.tracks.A = beatsSrc.map((b) => cloneBeat(b));
        state.tracks.B = beatsSrc.map((b) => cloneBeat(b));

        dynamicLesson = {
            id: '__random__',
            levelLabel: 'Comparador Real 4/4 vs 2/2',
            title: `${nMeas44} compás${nMeas44 > 1 ? 'es' : ''} de 4/4 (♩ = ${state.currentBPM}) = ${nMeas44 * 2} compases de 2/2 (𝅗𝅥 = ${state.currentBPM})`,
            source: 'Pista A (4/4): ♩ / ♫ / ♬♬  ≡  Pista B (2/2 ¢): 𝅗𝅥 / ♩♩ / ♫♫ (figuras al doble)',
            desc: 'Cada compás de 4/4 (4 tiempos de negra) equivale exactamente a 2 compases de 2/2 (2 + 2 tiempos de blanca), con todas las figuras escritas al doble de su valor.',
            method: 'Reproduce ambas pistas sincronizadas para verificar que el sonido es 100 % idéntico mientras comparas la escritura en 4/4 (arriba) y 2/2 (abajo).'
        };
        state.activeLessonId = '__random__';

        ensureTrackLengths();
        if (currentBeatA >= state.beatsPerBar) currentBeatA = currentBeatA % state.beatsPerBar;
        currentBeatB = currentBeatA % Math.max(1, state.tracks.B.length);
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);
        syncAllUI();
        saveState();
    }

    // =========================================================================
    // 12E. LABORATORIO DE GROOVE Y CLAVE (16 PASOS EN VIVO)
    // =========================================================================
    const GROOVE_SIDE_2_MAP   = ['s', 's', 'L', 'X', 'L', 's', 's', 'L'];
    const GROOVE_SIDE_3_MAP   = ['s', 's', 'X', 'L', 's', 's', 'L', 's'];
    const GROOVE_SIDE_2_CLAVE = [0, 0, 1, 0, 1, 0, 0, 0];
    const GROOVE_SIDE_3_CLAVE = [1, 0, 0, 1, 0, 0, 1, 0];

    function getGrooveMapAndClave(dir) {
        if (dir === '3-2') {
            return {
                map: [...GROOVE_SIDE_3_MAP, ...GROOVE_SIDE_2_MAP],
                clave: [...GROOVE_SIDE_3_CLAVE, ...GROOVE_SIDE_2_CLAVE],
                bar1Lbl: 'Compás 1 · Lado «3»',
                bar2Lbl: 'Compás 2 · Lado «2»'
            };
        }
        return {
            map: [...GROOVE_SIDE_2_MAP, ...GROOVE_SIDE_3_MAP],
            clave: [...GROOVE_SIDE_2_CLAVE, ...GROOVE_SIDE_3_CLAVE],
            bar1Lbl: 'Compás 1 · Lado «2»',
            bar2Lbl: 'Compás 2 · Lado «3»'
        };
    }

    function scoreGrooveForDir(steps, dir) {
        const { map } = getGrooveMapAndClave(dir);
        let totalDesc = 0;
        let strong = 0;
        let weak = 0;
        for (let i = 0; i < 16; i++) {
            if (steps[i] === 1 && steps[(i + 1) % 16] === 0) {
                totalDesc++;
                if (map[i] === 'L') strong++;
                else if (map[i] === 'X') weak++;
            }
        }
        const pct = totalDesc ? clamp(Math.round(((strong * 1.0 + (totalDesc - strong - weak) * 0.55 - weak * 0.5) / totalDesc) * 100), 0, 100) : 0;
        return { totalDesc, strong, weak, pct };
    }

    function analyzeGroove(steps, dir) {
        const cur = scoreGrooveForDir(steps, dir);
        const altDir = dir === '2-3' ? '3-2' : '2-3';
        const alt = scoreGrooveForDir(steps, altDir);
        const info = [];
        let antEighth = 0;
        let antQuarter = 0;

        for (let i = 0; i < 16; i++) {
            const isOn = steps[i] === 1;
            const isDescanso = isOn && steps[(i + 1) % 16] === 0;
            const isAntQuarter = isOn && (i === 6 || i === 14) && steps[(i + 1) % 16] === 0 && steps[(i + 2) % 16] === 0;
            const isAntEighth = isDescanso && !isAntQuarter && i % 2 === 1;
            if (isAntQuarter) antQuarter++;
            else if (isAntEighth) antEighth++;
            info.push({ isOn, isDescanso, isAntEighth, isAntQuarter });
        }
        return { info, cur, alt, altDir, antEighth, antQuarter };
    }

    function steps16ToBeats(steps, accentMask = null) {
        const beats = [];
        for (let b = 0; b < 8; b++) {
            const s0 = steps[b * 2] ? (accentMask && accentMask[b * 2] ? 2 : 1) : 0;
            const s1 = steps[b * 2 + 1] ? (accentMask && accentMask[b * 2 + 1] ? 2 : 1) : 0;
            beats.push(createSimpleBeat(2, [s0, s1]));
        }
        return beats;
    }

    function syncGrooveToScore() {
        isCompare44_22 = false;
        state.partitionMode = false;
        state.partitionMeterBeats = null;
        state.kriyaLabels = null;

        const { clave } = getGrooveMapAndClave(grooveClaveDir);
        const aData = analyzeGroove(grooveSteps, grooveClaveDir);
        const accentMask = aData.info.map((x) => x.isDescanso);

        const isHalfMeter = state.timeSigDen === 2;
        state.tracks.A = steps16ToBeats(grooveSteps, accentMask);
        state.beatsPerBar = 8;
        if (isHalfMeter) {
            state.selectedMeter = '2/2';
            state.timeSigNum = 2;
            state.timeSigDen = 2;
            state.beatsPerMeasure = 2;
            state.numMeasures = 4;
        } else {
            state.selectedMeter = '4/4';
            state.timeSigNum = 4;
            state.timeSigDen = 4;
            state.beatsPerMeasure = 4;
            state.numMeasures = 2;
        }

        if (grooveClaveB) {
            state.trackBEnabled = true;
            state.trackBAutoMode = false;
            state.trackBMode = 'sync';
            state.trackBBeats = 8;
            state.dualView = true;
            state.soundTimbreB = 'clave';
            state.tracks.B = steps16ToBeats(clave, clave);
        }

        if (currentBeatA >= state.beatsPerBar) currentBeatA = currentBeatA % state.beatsPerBar;
        if (currentBeatB >= state.tracks.B.length) currentBeatB = currentBeatB % Math.max(1, state.tracks.B.length);
        cachedSolkattuA = computeBarSolkattu(state.tracks.A);
        cachedSolkattuB = computeBarSolkattu(state.tracks.B);
        ensureTrackLengths();
        syncAllUI();
        renderGrooveLab();
        saveState();
    }

    function renderGrooveLab() {
        if (!dom.grooveGrid || !dom.grooveAnalysis) return;
        const { map, clave, bar1Lbl, bar2Lbl } = getGrooveMapAndClave(grooveClaveDir);
        const res = analyzeGroove(grooveSteps, grooveClaveDir);

        if (dom.btnGrooveClaveDir) dom.btnGrooveClaveDir.textContent = `Clave: ${grooveClaveDir}`;
        if (dom.btnGrooveClaveB) dom.btnGrooveClaveB.classList.toggle('is-active', grooveClaveB);

        const renderBar = (startIdx, title) => {
            let cells = '';
            for (let i = startIdx; i < startIdx + 8; i++) {
                const m = map[i];
                const sym = m === 'L' ? '|' : m === 'X' ? '×' : '╵';
                const symCls = m === 'L' ? 'is-strong' : m === 'X' ? 'is-weak' : 'is-short';
                const st = res.info[i];
                const isTetic = i % 2 === 0;
                const btnCls = [
                    'groove-cell-btn',
                    isTetic ? 'is-tetic' : '',
                    clave[i] ? 'is-clave-hit' : '',
                    st.isOn ? 'is-on' : '',
                    st.isDescanso ? 'is-descanso' : '',
                    st.isDescanso && m === 'X' ? 'is-in-x' : ''
                ]
                    .filter(Boolean)
                    .join(' ');
                const tag = st.isAntQuarter
                    ? '<span class="groove-cell-tag is-ant">A♩</span>'
                    : st.isAntEighth
                        ? '<span class="groove-cell-tag is-ant">A♪</span>'
                        : st.isDescanso && m === 'X'
                            ? '<span class="groove-cell-tag is-bad">×</span>'
                            : st.isDescanso
                                ? '<span class="groove-cell-tag">D</span>'
                                : `<span class="groove-cell-tag">${(i % 8) + 1}</span>`;
                cells += `
                <div class="groove-cell-col">
                    <span class="groove-map-sym ${symCls}" title="${m === 'L' ? 'Posición fuerte (|)' : m === 'X' ? 'Posición débil (×)' : 'Posición ocasional (╵)'}">${sym}</span>
                    <button type="button" class="${btnCls}" data-gcell="${i}">${st.isOn ? '●' : ''}</button>
                    ${tag}
                </div>`;
            }
            return `
            <div class="groove-bar-group">
                <div class="groove-bar-lbl">
                    <span>${title}</span>
                    <span style="color:#f59e0b;">▬ Clave</span>
                </div>
                <div class="groove-cells">${cells}</div>
            </div>`;
        };

        dom.grooveGrid.innerHTML = renderBar(0, bar1Lbl) + renderBar(8, bar2Lbl);

        const suggestFlip = res.cur.totalDesc > 0 && res.alt.pct > res.cur.pct + 10
            ? `<span style="color:#fcd34d;">💡 Encaja mejor en Clave ${res.altDir} (${res.alt.pct}%)</span>`
            : `<span style="color:#34d399;">✓ Buena afinidad con Clave ${grooveClaveDir} (${res.cur.pct}%)</span>`;

        dom.grooveAnalysis.innerHTML = `
            <span>Descansos: <strong>${res.cur.strong}/${res.cur.totalDesc}</strong> fuertes (|) · <strong style="color:${res.cur.weak ? '#f87171' : '#34d399'};">${res.cur.weak}</strong> en × · Anticipaciones: <strong>${res.antEighth}♪ / ${res.antQuarter}♩</strong></span>
            ${suggestFlip}`;
    }

    function applyGrooveTransformStep(stepNum) {
        const s2Off = grooveClaveDir === '2-3' ? 0 : 8;
        const s3Off = grooveClaveDir === '2-3' ? 8 : 0;

        if (stepNum === 0) {
            // Ritmo plano puramente tético (tiempos 1, 2, 3, 4 en ambos compases)
            grooveSteps = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
        } else if (stepNum === 1) {
            // Paso 1: Anticipación fuerte de negra (tiempo 1 del lado 2 movido al tiempo 4 del lado 3)
            grooveSteps[s2Off] = 0;
            grooveSteps[s3Off + 6] = 1;
            grooveSteps[s3Off + 7] = 0;
        } else if (stepNum === 2) {
            // Paso 2: Anticipación de corchea al tiempo 1 del lado 3 (casilla 8 del lado 2)
            grooveSteps[s3Off] = 0;
            grooveSteps[s2Off + 7] = 1;
        } else if (stepNum === 3) {
            // Paso 3: Eliminar descansos en zonas × desplazándolos 1 corchea hacia atrás
            const { map } = getGrooveMapAndClave(grooveClaveDir);
            for (let i = 0; i < 16; i++) {
                if (map[i] === 'X' && grooveSteps[i] === 1 && grooveSteps[(i + 1) % 16] === 0) {
                    grooveSteps[i] = 0;
                    grooveSteps[(i + 15) % 16] = 1;
                }
            }
        } else if (stepNum === 4) {
            // Paso 4: Anticipar el tiempo 3 del lado 3 (casilla 4 = contratiempo del tresillo)
            grooveSteps[s3Off + 4] = 0;
            grooveSteps[s3Off + 3] = 1;
        }
        syncGrooveToScore();
    }

    function applyEuclideanGroove(k, n) {
        const pat = [];
        for (let i = 0; i < n; i++) {
            pat.push(Math.floor(((i + 1) * k) / n) > Math.floor((i * k) / n) ? 1 : 0);
        }
        // Rotar para que el primer ataque caiga en la casilla 0 (Tiempo 1)
        const firstOne = pat.indexOf(1);
        const rotated = firstOne > 0 ? [...pat.slice(firstOne), ...pat.slice(0, firstOne)] : pat;
        grooveSteps = n === 8 ? [...rotated, ...rotated] : rotated.slice(0, 16);
        syncGrooveToScore();
    }

    function applySingleOffbeatPractice(posIdx) {
        grooveSteps = Array(16).fill(0);
        grooveSteps[posIdx] = 1;
        grooveSteps[posIdx + 8] = 1;
        syncGrooveToScore();
    }

    function toggleGrooveLab() {
        if (!dom.cardGroove) return;
        const isHidden = dom.cardGroove.classList.toggle('hidden');
        if (dom.btnToggleGroove) dom.btnToggleGroove.classList.toggle('is-active', !isHidden);
        if (!isHidden) {
            renderGrooveLab();
        }
    }

    function setNumMeasures(targetCount) {
        const mBeats = Math.max(1, state.beatsPerMeasure || state.beatsPerBar || 4);
        const maxMeasures = Math.max(1, Math.min(16, Math.floor(64 / mBeats)));
        const nextCount = clamp(targetCount, 1, maxMeasures);
        if (nextCount === state.numMeasures) return;

        // Conserva el compás actual (selectedMeter, timeSigNum, timeSigDen) intacto
        const prevCount = state.numMeasures || 1;
        state.beatsPerMeasure = mBeats;
        state.numMeasures = nextCount;
        state.beatsPerBar = nextCount * mBeats;
        preRestSnapshotA = null;
        if (dom.btnQuickRests) dom.btnQuickRests.classList.remove('is-active');
        if (dom.btnQuickRestore) dom.btnQuickRestore.classList.add('hidden');
        if (dom.fsBtnRests) dom.fsBtnRests.classList.remove('is-active');
        if (dom.fsBtnRestore) dom.fsBtnRestore.classList.add('hidden');

        if (nextCount > prevCount) {
            const templateA = state.tracks.A.slice(-mBeats);
            const templateB = state.trackBMode === 'sync' ? state.tracks.B.slice(-mBeats) : null;
            for (let m = prevCount; m < nextCount; m++) {
                for (let b = 0; b < mBeats; b++) {
                    state.tracks.A.push(templateA[b] ? cloneBeat(templateA[b]) : createBeat(1));
                    if (templateB) {
                        state.tracks.B.push(templateB[b] ? cloneBeat(templateB[b]) : createBeat(1));
                    }
                }
            }
        } else {
            state.tracks.A.length = state.beatsPerBar;
            if (state.trackBMode === 'sync') {
                state.tracks.B.length = state.beatsPerBar;
            }
        }

        if (state.loopEndBeat > state.beatsPerBar) state.loopEndBeat = state.beatsPerBar;
        if (state.loopStartBeat > state.loopEndBeat) state.loopStartBeat = 1;
        ensureTrackLengths();
        syncAllUI();
        saveState();
    }

    function setFsToolsHidden(hidden) {
        fsToolsHidden = !!hidden;
        if (dom.monitorSection) {
            dom.monitorSection.classList.toggle('fs-tools-hidden', isScoreFullscreen && fsToolsHidden);
        }
        if (dom.fsToolbar) {
            dom.fsToolbar.classList.toggle('hidden', !isScoreFullscreen || fsToolsHidden);
        }
        if (dom.fsBtnShowTools) {
            dom.fsBtnShowTools.classList.toggle('hidden', !isScoreFullscreen || !fsToolsHidden);
        }
    }

    function enterScoreFullscreen() {
        if (isScoreFullscreen) return;
        isScoreFullscreen = true;
        fsToolsHidden = false;
        document.body.classList.add('score-fullscreen');
        if (dom.btnFullscreenScore) dom.btnFullscreenScore.classList.add('is-active');
        setFsToolsHidden(false);
        updatePlayButtonUI();
        if (dom.fsBpmVal) dom.fsBpmVal.textContent = `${state.currentBPM} BPM`;
        if (dom.fsBtnPad && dom.cardPrecision) {
            dom.fsBtnPad.classList.toggle('is-active', !dom.cardPrecision.classList.contains('hidden'));
        }
        // Intentar Fullscreen nativo del navegador (con respaldo CSS 100% funcional en iOS/PWA)
        try {
            const el = document.documentElement;
            if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        } catch {}
        setTimeout(() => renderNotationSVG(), 80);
    }

    function exitScoreFullscreen() {
        if (!isScoreFullscreen) return;
        isScoreFullscreen = false;
        fsToolsHidden = false;
        document.body.classList.remove('score-fullscreen');
        if (dom.monitorSection) dom.monitorSection.classList.remove('fs-tools-hidden');
        if (dom.btnFullscreenScore) dom.btnFullscreenScore.classList.remove('is-active');
        if (dom.fsToolbar) dom.fsToolbar.classList.add('hidden');
        if (dom.fsBtnShowTools) dom.fsBtnShowTools.classList.add('hidden');
        try {
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        } catch {}
        setTimeout(() => renderNotationSVG(), 80);
    }

    function toggleScoreFullscreen() {
        if (isScoreFullscreen) exitScoreFullscreen();
        else enterScoreFullscreen();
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
            isCompare44_22 = false;
            state.beatsPerBar = 4;
            state.beatsPerMeasure = 4;
            state.numMeasures = 1;
            state.selectedMeter = '4/4';
            state.timeSigNum = 4;
            state.timeSigDen = 4;
            state.partitionMode = false;
            state.partitionMeterBeats = null;
            state.kriyaLabels = null;
            state.trackBEnabled = false;
            state.trackBAutoMode = true;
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
            state.soundTimbre = 'solkattu';
            state.soundTimbreB = 'woodblock';
            state.activeLessonId = null;
            state.silenceOn = false;
            state.speedTrainerOn = false;
            syncAllUI();
            saveState();
        });
        dom.btnTutorial.addEventListener('click', startTutorial);
        dom.btnHelp.addEventListener('click', () => openModal(dom.helpModal));

        // Instalación automática PWA (solo modal Instalar / No instalar; si ya está instalada, abre directo la app)
        const PWA_INSTALLED_KEY = 'jmrr_pwa_installed_v1';
        let deferredInstallPrompt = null;
        const isStandaloneApp =
            window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true;

        if (isStandaloneApp) {
            try { localStorage.setItem(PWA_INSTALLED_KEY, '1'); } catch {}
        }

        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            // Si el navegador ofrece instalar, significa que actualmente NO está instalada
            try { localStorage.removeItem(PWA_INSTALLED_KEY); } catch {}
        });

        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            try { localStorage.setItem(PWA_INSTALLED_KEY, '1'); } catch {}
            closeAllModals();
        });

        if (dom.btnTriggerNativeInstall) {
            dom.btnTriggerNativeInstall.addEventListener('click', async () => {
                if (deferredInstallPrompt) {
                    deferredInstallPrompt.prompt();
                    try {
                        const res = await deferredInstallPrompt.userChoice;
                        if (res && res.outcome === 'accepted') {
                            try { localStorage.setItem(PWA_INSTALLED_KEY, '1'); } catch {}
                        }
                    } catch {}
                    deferredInstallPrompt = null;
                    closeAllModals();
                    return;
                }
                // En iPhone/iPad (Safari) o navegadores sin prompt nativo, muestra la indicación exacta al tocar "Instalar"
                const ua = navigator.userAgent || '';
                const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
                if (dom.installManualHint) {
                    dom.installManualHint.innerHTML = isIos
                        ? 'En <strong>Safari</strong> toca el botón <strong>Compartir (↑)</strong> en la barra inferior y selecciona <strong>«Agregar a inicio»</strong>.'
                        : 'En tu navegador toca el menú <strong>⋮</strong> (arriba a la derecha) y selecciona <strong>«Instalar aplicación»</strong> o <strong>«Agregar a la pantalla principal»</strong>.';
                    dom.installManualHint.classList.remove('hidden');
                }
            });
        }
        if (dom.btnInstallDismiss) {
            dom.btnInstallDismiss.addEventListener('click', closeAllModals);
        }
        if (dom.installModal) {
            dom.installModal.addEventListener('click', (e) => {
                if (e.target === dom.installModal) closeAllModals();
            });
        }

        // Mostrar el modal de instalación automáticamente solo si NO está instalada
        if (!isStandaloneApp && (location.protocol === 'https:' || location.hostname === 'localhost')) {
            setTimeout(async () => {
                if (isStandaloneApp) return;
                let alreadyInstalled = false;
                try {
                    if (localStorage.getItem(PWA_INSTALLED_KEY) === '1' && !deferredInstallPrompt) {
                        alreadyInstalled = true;
                    }
                } catch {}
                if (!alreadyInstalled && 'getInstalledRelatedApps' in navigator) {
                    try {
                        const related = await navigator.getInstalledRelatedApps();
                        if (Array.isArray(related) && related.length > 0) alreadyInstalled = true;
                    } catch {}
                }
                // Si ya está instalada, NO mostrar modal y dejar la app abierta directamente
                if (alreadyInstalled) return;
                if (dom.installManualHint) dom.installManualHint.classList.add('hidden');
                if (dom.installModal) openModal(dom.installModal);
            }, 5100);
        }

        // Mobile tabs navigation
        if (dom.mobileNavTabs) {
            dom.mobileNavTabs.addEventListener('click', (e) => {
                const btn = e.target.closest('.mobile-tab-btn');
                if (!btn) return;
                setMobileTab(btn.dataset.mtab);
            });
        }

        // Tutorial controls
        if (dom.btnTourClose) dom.btnTourClose.addEventListener('click', endTutorial);
        if (dom.btnTourPrev) dom.btnTourPrev.addEventListener('click', () => showTourStep(tourIndex - 1));
        if (dom.btnTourNext) dom.btnTourNext.addEventListener('click', () => showTourStep(tourIndex + 1));
        dom.btnCloseBanner.addEventListener('click', () => {
            state.activeLessonId = null;
            renderExerciseBanner();
            saveState();
        });
        if (dom.btnToggleBannerBody) {
            dom.btnToggleBannerBody.addEventListener('click', () => {
                const collapsed = dom.exerciseBanner.classList.toggle('is-collapsed');
                dom.btnToggleBannerBody.textContent = collapsed ? 'Ver guía' : 'Ocultar guía';
            });
        }
        const updateZoomButtons = () => {
            const z = clamp(state.scoreZoom || 100, 50, 250);
            if (dom.btnZoomIn) dom.btnZoomIn.textContent = z > 100 ? `🔍+ ${z}%` : '🔍+';
            if (dom.btnZoomOut) dom.btnZoomOut.textContent = z < 100 ? `🔍− ${z}%` : '🔍−';
        };
        if (dom.btnZoomIn) {
            dom.btnZoomIn.addEventListener('click', () => {
                state.scoreZoom = clamp((state.scoreZoom || 100) + 25, 50, 250);
                lastScrolledRow = -1;
                updateZoomButtons();
                renderNotationSVG();
            });
        }
        if (dom.btnZoomOut) {
            dom.btnZoomOut.addEventListener('click', () => {
                state.scoreZoom = clamp((state.scoreZoom || 100) - 25, 50, 250);
                lastScrolledRow = -1;
                updateZoomButtons();
                if (state.scoreZoom <= 100 && dom.svgWrapper) dom.svgWrapper.scrollTo({ left: 0, behavior: 'smooth' });
                renderNotationSVG();
            });
        }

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
        if (dom.btnCloseResourceHelp) dom.btnCloseResourceHelp.addEventListener('click', closeResourceHelpOnly);
        if (dom.btnCloseEval) dom.btnCloseEval.addEventListener('click', closeAllModals);
        if (dom.btnEvalCancel) dom.btnEvalCancel.addEventListener('click', closeAllModals);

        // Botones de ayuda (? Guía) en cada recurso dentro de Entrenamiento
        document.querySelectorAll('.resource-help-btn').forEach((btn) => {
            btn.addEventListener('click', () => openResourceHelp(btn.dataset.helpTopic));
        });

        // Plan de Práctica Guiada, Gamificación, Evaluaciones y Reinicios
        if (dom.btnStartGuided) dom.btnStartGuided.addEventListener('click', startGuidedSession);
        if (dom.btnToggleEvalReport && dom.guidedEvalReport) {
            dom.btnToggleEvalReport.addEventListener('click', () => {
                const hidden = dom.guidedEvalReport.classList.toggle('hidden');
                dom.btnToggleEvalReport.textContent = hidden ? '📊 Ver Evaluaciones y Logros' : '📊 Ocultar Evaluaciones';
            });
        }
        if (dom.btnResetGuidedAll) {
            dom.btnResetGuidedAll.addEventListener('click', resetAllGuidedProgress);
        }
        if (dom.guidedStagesGrid) {
            dom.guidedStagesGrid.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-reset-stage]');
                if (!btn) return;
                resetGuidedStage(parseInt(btn.dataset.resetStage, 10));
            });
        }
        if (dom.guidedEvalReport) {
            dom.guidedEvalReport.addEventListener('click', (e) => {
                const resetBtn = e.target.closest('[data-reset-stage]');
                if (resetBtn) {
                    resetGuidedStage(parseInt(resetBtn.dataset.resetStage, 10));
                    return;
                }
                const pracBtn = e.target.closest('[data-practice-lesson]');
                if (pracBtn) {
                    guidedSessionActive = true;
                    loadCurriculumLesson(pracBtn.dataset.practiceLesson);
                    renderGuidedBanner();
                }
            });
        }
        if (dom.btnOpenEval) dom.btnOpenEval.addEventListener('click', openEvalModal);
        if (dom.btnGuidedStop) {
            dom.btnGuidedStop.addEventListener('click', () => {
                guidedSessionActive = false;
                renderGuidedBanner();
            });
        }
        if (dom.evalRatingGroup) {
            dom.evalRatingGroup.addEventListener('click', (e) => {
                const btn = e.target.closest('.eval-rating-btn');
                if (!btn) return;
                selectedEvalRating = btn.dataset.rating;
                dom.evalRatingGroup.querySelectorAll('.eval-rating-btn').forEach((b) =>
                    b.classList.remove('selected-low', 'selected-mid', 'selected-high')
                );
                btn.classList.add(`selected-${selectedEvalRating}`);
                updateEvalAdvicePreview();
            });
        }
        [dom.evalChkSolkattu, dom.evalChkPulse, dom.evalChkSilence].filter(Boolean).forEach((chk) => {
            chk.addEventListener('change', updateEvalAdvicePreview);
        });
        if (dom.btnEvalSubmit) dom.btnEvalSubmit.addEventListener('click', submitSelfEvaluation);

        [dom.helpModal, dom.trainingModal, dom.routinesModal, dom.presetsModal, dom.evalModal].filter(Boolean).forEach((m) => {
            m.addEventListener('click', (e) => {
                if (e.target === m) closeAllModals();
            });
        });
        if (dom.resourceHelpModal) {
            dom.resourceHelpModal.addEventListener('click', (e) => {
                if (e.target === dom.resourceHelpModal) closeResourceHelpOnly();
            });
        }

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
        if (dom.btnFullscreenScore) {
            dom.btnFullscreenScore.addEventListener('click', toggleScoreFullscreen);
        }
        if (dom.fsBtnExit) dom.fsBtnExit.addEventListener('click', exitScoreFullscreen);
        if (dom.fsBtnHideTools) dom.fsBtnHideTools.addEventListener('click', () => setFsToolsHidden(true));
        if (dom.fsBtnShowTools) dom.fsBtnShowTools.addEventListener('click', () => setFsToolsHidden(false));
        if (dom.fsBtnPlay) dom.fsBtnPlay.addEventListener('click', togglePlay);
        if (dom.fsBpmMinus) dom.fsBpmMinus.addEventListener('click', () => updateBPM(state.currentBPM - 1, true));
        if (dom.fsBpmPlus) dom.fsBpmPlus.addEventListener('click', () => updateBPM(state.currentBPM + 1, true));
        if (dom.fsZoomIn) dom.fsZoomIn.addEventListener('click', () => dom.btnZoomIn && dom.btnZoomIn.click());
        if (dom.fsZoomOut) dom.fsZoomOut.addEventListener('click', () => dom.btnZoomOut && dom.btnZoomOut.click());
        if (dom.fsBtnRests) dom.fsBtnRests.addEventListener('click', applyRandomRestsToCurrentExercise);
        if (dom.fsBtnRestore) dom.fsBtnRestore.addEventListener('click', restoreNotesBeforeRandomRests);
        if (dom.fsBtnPad) {
            dom.fsBtnPad.addEventListener('click', () => {
                if (!dom.cardPrecision) return;
                const isHidden = dom.cardPrecision.classList.toggle('hidden');
                if (dom.btnTogglePad) dom.btnTogglePad.classList.toggle('is-active', !isHidden);
                dom.fsBtnPad.classList.toggle('is-active', !isHidden);
            });
        }
        const handleNativeFsChange = () => {
            const nativeActive = !!(document.fullscreenElement || document.webkitFullscreenElement);
            if (!nativeActive && isScoreFullscreen) {
                exitScoreFullscreen();
            }
        };
        document.addEventListener('fullscreenchange', handleNativeFsChange);
        document.addEventListener('webkitfullscreenchange', handleNativeFsChange);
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
        dom.btnPrint.addEventListener('click', exportDirectPdf);
        dom.btnExportMidi.addEventListener('click', exportCurrentToMidi);
        dom.btnShareUrl.addEventListener('click', sharePatternUrl);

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
            isCompare44_22 = false;
            const key = e.target.value;
            const preset = METER_PRESETS[key];
            if (!preset) {
                state.selectedMeter = 'custom';
                if (state.partitionMode) {
                    state.partitionMeterBeats = null;
                    state.tracks.B = buildBeatUnitTrack(state.tracks.A.length, null);
                    syncAllUI();
                }
                saveState();
                return;
            }
            state.selectedMeter = key;
            state.timeSigNum = preset.num;
            state.timeSigDen = preset.den;

            // Si estamos en Modo Particiones, CONSERVA todas las particiones, las distribuye en compases
            // y actualiza Pista B con la Unidad de Tiempo exacta del compás (♩, ♪, 𝅗𝅥, ♩., 𝅗𝅥.)
            if (state.partitionMode) {
                state.partitionMeterBeats = preset.beats;
                state.tracks.B = buildBeatUnitTrack(state.tracks.A.length, preset.beats);
                syncAllUI();
                saveState();
                return;
            }

            const maxMeasuresForPreset = Math.max(1, Math.min(16, Math.floor(64 / preset.beats)));
            state.numMeasures = clamp(state.numMeasures || 1, 1, maxMeasuresForPreset);
            state.beatsPerMeasure = preset.beats;
            state.beatsPerBar = preset.beats * state.numMeasures;
            const built = [];
            for (let m = 0; m < state.numMeasures; m++) {
                built.push(...preset.build());
            }
            state.tracks.A = built;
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
            const curMeasureBeats = state.numMeasures > 1 ? state.beatsPerMeasure : state.beatsPerBar;
            if (curMeasureBeats <= 1) return;
            const nextMeasureBeats = curMeasureBeats - 1;
            const nMeas = state.numMeasures || 1;
            if (nMeas > 1) {
                const nextA = [];
                const nextB = [];
                for (let m = 0; m < nMeas; m++) {
                    const start = m * curMeasureBeats;
                    for (let b = 0; b < nextMeasureBeats; b++) {
                        nextA.push(state.tracks.A[start + b] ? cloneBeat(state.tracks.A[start + b]) : createBeat(1));
                        if (state.trackBMode === 'sync') {
                            nextB.push(state.tracks.B[start + b] ? cloneBeat(state.tracks.B[start + b]) : createBeat(1));
                        }
                    }
                }
                state.tracks.A = nextA;
                if (state.trackBMode === 'sync') state.tracks.B = nextB;
            }
            state.beatsPerMeasure = nextMeasureBeats;
            state.beatsPerBar = nextMeasureBeats * nMeas;
            state.selectedMeter = 'custom';
            state.timeSigNum = nextMeasureBeats;
            state.timeSigDen = 4;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        dom.beatsPlus.addEventListener('click', () => {
            const curMeasureBeats = state.numMeasures > 1 ? state.beatsPerMeasure : state.beatsPerBar;
            const nMeas = state.numMeasures || 1;
            if (curMeasureBeats >= 29 || (curMeasureBeats + 1) * nMeas > 64) return;
            const nextMeasureBeats = curMeasureBeats + 1;
            if (nMeas > 1) {
                const nextA = [];
                const nextB = [];
                for (let m = 0; m < nMeas; m++) {
                    const start = m * curMeasureBeats;
                    for (let b = 0; b < curMeasureBeats; b++) {
                        nextA.push(state.tracks.A[start + b] ? cloneBeat(state.tracks.A[start + b]) : createBeat(1));
                        if (state.trackBMode === 'sync') {
                            nextB.push(state.tracks.B[start + b] ? cloneBeat(state.tracks.B[start + b]) : createBeat(1));
                        }
                    }
                    nextA.push(createBeat(1));
                    if (state.trackBMode === 'sync') nextB.push(createBeat(1));
                }
                state.tracks.A = nextA;
                if (state.trackBMode === 'sync') state.tracks.B = nextB;
            }
            state.beatsPerMeasure = nextMeasureBeats;
            state.beatsPerBar = nextMeasureBeats * nMeas;
            state.selectedMeter = 'custom';
            state.timeSigNum = nextMeasureBeats;
            state.timeSigDen = 4;
            state.kriyaLabels = null;
            ensureTrackLengths();
            syncAllUI();
            saveState();
        });
        if (dom.measuresMinus) {
            dom.measuresMinus.addEventListener('click', () => { isCompare44_22 = false; setNumMeasures((state.numMeasures || 1) - 1); });
        }
        if (dom.measuresPlus) {
            dom.measuresPlus.addEventListener('click', () => { isCompare44_22 = false; setNumMeasures((state.numMeasures || 1) + 1); });
        }
        if (dom.mprowMinus) {
            dom.mprowMinus.addEventListener('click', () => {
                state.measuresPerRow = clamp((state.measuresPerRow || 4) - 1, 1, 8);
                syncAllUI();
                saveState();
            });
        }
        if (dom.mprowPlus) {
            dom.mprowPlus.addEventListener('click', () => {
                state.measuresPerRow = clamp((state.measuresPerRow || 4) + 1, 1, 8);
                syncAllUI();
                saveState();
            });
        }
        if (dom.btnConvert4422) {
            dom.btnConvert4422.addEventListener('click', convertMeter44And22);
        }
        if (dom.btnCompare4422) {
            dom.btnCompare4422.addEventListener('click', compareMeter44And22);
        }
        dom.selectTrackBMode.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'auto') {
                state.trackBAutoMode = true;
            } else {
                state.trackBAutoMode = false;
                state.trackBMode = val;
            }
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
            if (state.trackBBeats >= 29) return;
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
        if (dom.selectTimbreB) {
            dom.selectTimbreB.addEventListener('change', (e) => { state.soundTimbreB = e.target.value; saveState(); });
        }
        dom.toggleSolkattuVoice.addEventListener('change', (e) => { state.solkattuVoiceOn = e.target.checked; saveState(); });
        dom.togglePitchDiff.addEventListener('change', (e) => { state.pitchDiff = e.target.checked; saveState(); });

        // Paneo L/R
        dom.panASlider.addEventListener('input', (e) => {
            state.panA = parseFloat(e.target.value);
            if (pannerA && pannerA.pan && audioCtx) pannerA.pan.setTargetAtTime(state.panA, audioCtx.currentTime, 0.02);
            saveState();
        });
        dom.panBSlider.addEventListener('input', (e) => {
            state.panB = parseFloat(e.target.value);
            if (pannerB && pannerB.pan && audioCtx) pannerB.pan.setTargetAtTime(state.panB, audioCtx.currentTime, 0.02);
            saveState();
        });
        dom.btnPanSplit.addEventListener('click', () => {
            const isSplit = state.panA < -0.2 && state.panB > 0.2;
            state.panA = isSplit ? 0 : -0.85;
            state.panB = isSplit ? 0 : 0.85;
            if (pannerA && pannerA.pan && audioCtx) pannerA.pan.setTargetAtTime(state.panA, audioCtx.currentTime, 0.02);
            if (pannerB && pannerB.pan && audioCtx) pannerB.pan.setTargetAtTime(state.panB, audioCtx.currentTime, 0.02);
            dom.panASlider.value = state.panA;
            dom.panBSlider.value = state.panB;
            dom.btnPanSplit.textContent = isSplit ? 'Separar L/R' : 'Centrar L/R';
            saveState();
        });

        // Dron / Pedal de Referencia
        dom.toggleDrone.addEventListener('change', (e) => {
            state.droneOn = e.target.checked;
            dom.droneConfig.classList.toggle('hidden', !state.droneOn);
            updateDroneLive();
            saveState();
        });
        dom.selectDroneNote.addEventListener('change', (e) => {
            state.droneNote = e.target.value;
            updateDroneLive();
            saveState();
        });
        dom.droneVolSlider.addEventListener('input', (e) => {
            state.droneVol = parseFloat(e.target.value);
            updateDroneLive();
            saveState();
        });

        // Cuenta Previa, Swing y Bucle A-B
        dom.selectCountIn.addEventListener('change', (e) => {
            state.countInBars = clamp(parseInt(e.target.value, 10) || 0, 0, 2);
            saveState();
        });
        dom.swingSlider.addEventListener('input', (e) => {
            state.swingPercent = clamp(parseInt(e.target.value, 10) || 50, 50, 75);
            dom.swingVal.textContent = `${state.swingPercent}%`;
            saveState();
        });
        dom.toggleLoopAB.addEventListener('change', (e) => {
            state.loopEnabled = e.target.checked;
            dom.loopABConfig.classList.toggle('hidden', !state.loopEnabled);
            renderNotationSVG();
            saveState();
        });
        dom.loopStartInput.addEventListener('change', (e) => {
            state.loopStartBeat = clamp(parseInt(e.target.value, 10) || 1, 1, state.beatsPerBar);
            if (state.loopEndBeat < state.loopStartBeat) state.loopEndBeat = state.loopStartBeat;
            syncAllUI();
            saveState();
        });
        dom.loopEndInput.addEventListener('change', (e) => {
            state.loopEndBeat = clamp(parseInt(e.target.value, 10) || state.beatsPerBar, state.loopStartBeat, state.beatsPerBar);
            syncAllUI();
            saveState();
        });

        // Evaluador de Precisión (Pad Táctil de latencia cero: pointerdown en celular y mouse)
        if (dom.btnTogglePad && dom.cardPrecision) {
            dom.btnTogglePad.addEventListener('click', () => {
                const isHidden = dom.cardPrecision.classList.toggle('hidden');
                dom.btnTogglePad.classList.toggle('is-active', !isHidden);
            });
        }
        if (dom.btnToggleGroove) dom.btnToggleGroove.addEventListener('click', toggleGrooveLab);
        if (dom.btnCloseGroove) dom.btnCloseGroove.addEventListener('click', toggleGrooveLab);
        if (dom.btnGrooveClaveDir) {
            dom.btnGrooveClaveDir.addEventListener('click', () => {
                grooveClaveDir = grooveClaveDir === '2-3' ? '3-2' : '2-3';
                syncGrooveToScore();
            });
        }
        if (dom.btnGrooveClaveB) {
            dom.btnGrooveClaveB.addEventListener('click', () => {
                grooveClaveB = !grooveClaveB;
                if (!grooveClaveB) {
                    state.trackBEnabled = false;
                    state.dualView = false;
                    syncAllUI();
                    renderGrooveLab();
                    saveState();
                } else {
                    syncGrooveToScore();
                }
            });
        }
        if (dom.grooveGrid) {
            dom.grooveGrid.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-gcell]');
                if (!btn) return;
                const idx = parseInt(btn.dataset.gcell, 10);
                grooveSteps[idx] = grooveSteps[idx] ? 0 : 1;
                syncGrooveToScore();
            });
        }
        if (dom.cardGroove) {
            dom.cardGroove.addEventListener('click', (e) => {
                const gstep = e.target.closest('[data-gstep]');
                if (gstep) {
                    applyGrooveTransformStep(parseInt(gstep.dataset.gstep, 10));
                    return;
                }
                const euc = e.target.closest('[data-euclid]');
                if (euc) {
                    const [k, n] = euc.dataset.euclid.split(',').map((v) => parseInt(v, 10));
                    applyEuclideanGroove(k, n);
                    return;
                }
                const posBtn = e.target.closest('[data-pos]');
                if (posBtn) {
                    applySingleOffbeatPractice(parseInt(posBtn.dataset.pos, 10));
                }
            });
        }
        dom.btnPrecisionPad.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            dom.btnPrecisionPad.classList.add('pad-hit');
            setTimeout(() => dom.btnPrecisionPad.classList.remove('pad-hit'), 90);
            evaluatePrecisionHit();
        });
        dom.btnPrecisionReset.addEventListener('click', () => {
            precisionHits = 0;
            precisionExact = 0;
            if (dom.precisionNeedle) {
                dom.precisionNeedle.style.left = '50%';
                dom.precisionNeedle.style.backgroundColor = '#f59e0b';
            }
            if (dom.precisionMs) dom.precisionMs.textContent = 'Toca al pulso mientras ves la partitura';
            if (dom.precisionAcc) dom.precisionAcc.textContent = '--%';
        });

        // Trainers
        dom.toggleFlash.addEventListener('change', (e) => { state.flashOn = e.target.checked; saveState(); });
        dom.toggleVibrate.addEventListener('change', (e) => { state.vibrateOn = e.target.checked; saveState(); });
        dom.toggleSilence.addEventListener('change', (e) => {
            state.silenceOn = e.target.checked;
            dom.silenceConfig.classList.toggle('hidden', !state.silenceOn);
            if (!state.silenceOn) {
                currentBarMuted = false;
            }
            updateSilenceAlertUI(currentBarMuted, barCounter);
            saveState();
        });
        if (dom.btnRandomNoteRests) {
            dom.btnRandomNoteRests.addEventListener('click', applyRandomRestsToCurrentExercise);
        }
        if (dom.btnRestoreNoteRests) {
            dom.btnRestoreNoteRests.addEventListener('click', restoreNotesBeforeRandomRests);
        }
        if (dom.btnQuickRests) {
            dom.btnQuickRests.addEventListener('click', applyRandomRestsToCurrentExercise);
        }
        if (dom.btnQuickRestore) {
            dom.btnQuickRestore.addEventListener('click', restoreNotesBeforeRandomRests);
        }
        const updatePlayBars = (e) => {
            const v = parseInt(e.target.value, 10);
            if (isNaN(v)) return;
            state.silencePlayBars = clamp(v, 1, 16);
            if (!isPlaying) updateSilenceAlertUI(false, 0);
            saveState();
        };
        const updateMuteBars = (e) => {
            const v = parseInt(e.target.value, 10);
            if (isNaN(v)) return;
            state.silenceMuteBars = clamp(v, 1, 8);
            if (!isPlaying) updateSilenceAlertUI(false, 0);
            saveState();
        };
        dom.silencePlayInput.addEventListener('input', updatePlayBars);
        dom.silencePlayInput.addEventListener('change', (e) => { updatePlayBars(e); e.target.value = state.silencePlayBars; });
        dom.silenceMuteInput.addEventListener('input', updateMuteBars);
        dom.silenceMuteInput.addEventListener('change', (e) => { updateMuteBars(e); e.target.value = state.silenceMuteBars; });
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

        // Explorador de Particiones Completas (3-8)
        if (dom.partDivSelect) {
            dom.partDivSelect.addEventListener('change', renderPartitionsExplorer);
        }
        if (dom.partSetsRow) {
            dom.partSetsRow.addEventListener('click', (e) => {
                const btn = e.target.closest('.load-part-set');
                if (!btn) return;
                loadPartitionSet(parseInt(btn.dataset.div, 10), parseInt(btn.dataset.set, 10), false);
            });
        }
        if (dom.btnPartRandom) {
            dom.btnPartRandom.addEventListener('click', () => {
                const n = parseInt(dom.partDivSelect.value, 10) || 4;
                loadPartitionSet(n, 0, true);
            });
        }

        // Explorador Completo de Jathis (15 simples + 66 combinaciones verticales)
        if (dom.btnLoadSingleJathi) {
            dom.btnLoadSingleJathi.addEventListener('click', () => {
                loadSingleJathi(
                    parseInt(dom.jathiGatiA.value, 10),
                    parseInt(dom.jathiValA.value, 10)
                );
            });
        }
        if (dom.btnLoadVerticalJathi) {
            dom.btnLoadVerticalJathi.addEventListener('click', () => {
                loadVerticalJathi(
                    parseInt(dom.jathiGatiA.value, 10),
                    parseInt(dom.jathiValA.value, 10),
                    parseInt(dom.jathiGatiB.value, 10),
                    parseInt(dom.jathiValB.value, 10)
                );
            });
        }

        // Laboratorio Avanzado: 35 Talas+Kriya, Mukthayi/Korvai, 6 Yatis, Trikala, Atita/Anagata
        if (dom.btnLoadTala35) {
            dom.btnLoadTala35.addEventListener('click', () => {
                loadTala35(
                    dom.talaFamily.value,
                    parseInt(dom.talaJathi.value, 10),
                    parseInt(dom.talaGati.value, 10)
                );
            });
        }
        if (dom.btnCalcMukthayi) {
            dom.btnCalcMukthayi.addEventListener('click', () => {
                loadMukthayiCalculator(
                    parseInt(dom.mukBeats.value, 10),
                    parseInt(dom.mukGati.value, 10),
                    clamp(parseInt(dom.mukPhrase.value, 10) || 5, 3, 11),
                    clamp(parseInt(dom.mukGap.value, 10) || 0, 0, 4)
                );
            });
        }
        if (dom.btnLoadYati) {
            dom.btnLoadYati.addEventListener('click', () => loadYati(dom.yatiType.value));
        }
        if (dom.btnLoadTrikala) {
            dom.btnLoadTrikala.addEventListener('click', loadTrikala);
        }
        if (dom.btnLoadAtita) {
            dom.btnLoadAtita.addEventListener('click', () => loadSamDisplacement('atita'));
        }
        if (dom.btnLoadAnagata) {
            dom.btnLoadAnagata.addEventListener('click', () => loadSamDisplacement('anagata'));
        }

        // Re-render responsivo del pentagrama al cambiar tamaño/orientación de pantalla
        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => renderNotationSVG(), 140);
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
            if (e.key === 'Escape') {
                if (isScoreFullscreen) {
                    exitScoreFullscreen();
                    return;
                }
                if (dom.resourceHelpModal && dom.resourceHelpModal.classList.contains('open')) {
                    closeResourceHelpOnly();
                    return;
                }
                closeAllModals();
                endTutorial();
                return;
            }
            const tag = document.activeElement && document.activeElement.tagName;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

            if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
            else if (e.key === 't' || e.key === 'T') { e.preventDefault(); handleTap(); }
            else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); evaluatePrecisionHit(); }
            else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); toggleGrooveLab(); }
            else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); applyRandomRestsToCurrentExercise(); }
            else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleScoreFullscreen(); }
            else if (e.key === 'h' || e.key === 'H') { if (isScoreFullscreen) { e.preventDefault(); setFsToolsHidden(!fsToolsHidden); } }
            else if (e.key === 'ArrowUp') { e.preventDefault(); updateBPM(state.currentBPM + (e.shiftKey ? 5 : 1), true); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); updateBPM(state.currentBPM - (e.shiftKey ? 5 : 1), true); }
            else if (e.key === 'c' || e.key === 'C') { state.cursorEnabled = !state.cursorEnabled; syncAllUI(); saveState(); }
            else if (e.key === 'd' || e.key === 'D') { if (state.trackBEnabled) { state.dualView = !state.dualView; syncAllUI(); saveState(); } }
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
    setMobileTab('tempo');
    syncAllUI();
    initSplashIntro();
    registerPWA();
})();
