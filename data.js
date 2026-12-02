
export const CONFIG = {
    world: {
        width: 60,
        height: 40,
        initialPopulation: 12,
        initialFood: 35,
        initialWood: 20,
        initialTrees: 190,
        initialBushes: 75,
        initialStones: 100,
        initialWaterSources: 5
    },

    simulation: {
        tickDuration: 1000,
        yearLength: 30,
        startingAge: 18,
        maximumAge: 85,
        birthChance: 0.025,
        startingFoodPerPerson: 1
    },

    inhabitants: {
        hungerRate: 1.5,
        thirstRate: 2,
        energyLoss: 1,
        energyRecovery: 5,
        foodValue: 45,
        waterValue: 75,
        woodPerTree: 3,
        foodPerBush: 3,
        stonePerRock: 3,
        houseCost: 20,
        housePopulation: 4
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
