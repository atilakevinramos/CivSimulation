
export const WORLD_SIZES = [
    {
        id: "small",
        label: "Pequeno — 60 × 40",
        width: 60,
        height: 40
    },
    {
        id: "medium",
        label: "Médio — 100 × 80",
        width: 100,
        height: 80
    },
    {
        id: "large",
        label: "Grande — 150 × 130",
        width: 150,
        height: 130
    }
];

export const CONFIG = {
    world: {
        width: 60,
        height: 40,
        initialPopulation: 12,
        maximumPopulation: 100,
        initialFood: 60,
        initialWood: 30,
        initialTrees: 190,
        initialBushes: 100,
        initialStones: 100,
        initialWaterSources: 8
    },

    simulation: {
        // Atualizações mais frequentes para a movimentação ficar suave.
        tickDuration: 100,
        yearLength: 300,
        startingAge: 18,
        maximumAge: 85,
        birthChance: 0.35,
        startingFoodPerPerson: 1
    },

    inhabitants: {
        // Valores ajustados para o novo intervalo de atualização.
        hungerRate: 0.045,
        thirstRate: 0.045,
        energyLoss: 0.025,
        energyRecovery: 0.8,
        foodValue: 65,
        waterValue: 85,
        woodPerTree: 3,
        foodPerBush: 3,
        stonePerRock: 3,
        houseCost: 15,
        housePopulation: 4,

        // Movimento proporcional ao novo intervalo de atualização.
        movementSpeed: 0.022
    },

    factions: {
        updateInterval: 3,
        groupMinimum: 3,
        factionMinimum: 4,
        formationDistance: 5.5,
        joiningDistance: 7,
        colors: [
            "#e5a84b",
            "#65a9d1",
            "#c77bc8",
            "#75bd78",
            "#dc7777",
            "#d2c56a",
            "#8c91d9",
            "#55b9a8",
            "#d68b5e",
            "#a5b6c8"
        ],

        names: [
            "Os Pioneiros",
            "Clã da Floresta",
            "Povo do Rio",
            "Guardiões da Colina",
            "Aliança Verde",
            "Filhos da Terra",
            "Clã do Vale",
            "Povo das Pedras",
            "União do Sol",
            "Companheiros da Planície",
            "Tribo da Aurora",
            "Povo das Águas"
        ]
    },

    graphics: {
        grassColors: [
            "#527c43",
            "#587f47",
            "#4e7541",
            "#60864c",
            "#557943"
        ],
        treeColor: "#285735",
        treeTrunk: "#765039",
        bushColor: "#8caa4e",
        waterColor: "#477f91",
        houseColor: "#b69a68",
        stoneColor: "#999b9b"
    }
};

export const PERSONALITIES = [
    "Trabalhador",
    "Explorador",
    "Cooperativo",
    "Reservado",
    "Ambicioso"
];

export const NAMES = [
    "Aren", "Bela", "Cael", "Dara", "Eron",
    "Fira", "Galen", "Hana", "Ilan", "Jora",
    "Kael", "Lina", "Mira", "Nilo", "Orin",
    "Pela", "Ravi", "Sora", "Taren", "Vera",
    "Yuri", "Zara", "Ayla", "Breno", "Ciro",
    "Dina", "Elio", "Freya", "Gael", "Iris"
];
