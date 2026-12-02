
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
        tickDuration: 1000,
        yearLength: 30,
        startingAge: 18,
        maximumAge: 85,
        birthChance: 0.35,
        startingFoodPerPerson: 1
    },

    inhabitants: {
        hungerRate: 0.45,
        thirstRate: 0.45,
        energyLoss: 0.25,
        energyRecovery: 8,
        foodValue: 65,
        waterValue: 85,
        woodPerTree: 3,
        foodPerBush: 3,
        stonePerRock: 3,
        houseCost: 15,
        housePopulation: 4,
        movementSpeed: 0.22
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
