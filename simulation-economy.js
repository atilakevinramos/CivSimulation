import { CONFIG } from "./data.js";

const RESOURCE_TYPES = ["food", "wood", "stone"];

function findIndependentFaction(simulation, factionId) {
    if (factionId === null || factionId === undefined) {
        return null;
    }

    const faction = simulation.factions.find(
        item => item.id === factionId
    );

    if (!faction || faction.type !== "Facção") {
        return null;
    }

    return faction;
}

export function ensureFactionEconomy(faction) {
    if (!faction.economy) {
        faction.economy = {
            food: 0,
            wood: 0,
            stone: 0,
            initialized: false
        };
    }

    for (const type of RESOURCE_TYPES) {
        if (!Number.isFinite(faction.economy[type])) {
            faction.economy[type] = 0;
        }
    }

    if (typeof faction.economy.initialized !== "boolean") {
        faction.economy.initialized = false;
    }

    return faction.economy;
}

/*
 * Inicializa a economia somente quando a organização
 * realmente se torna uma facção.
 */
export function initializeFactionEconomy(simulation, faction) {
    const economy = ensureFactionEconomy(faction);

    if (faction.type !== "Facção") {
        return economy;
    }

    if (economy.initialized) {
        return economy;
    }

    const livingPopulation = Math.max(
        1,
        simulation.population.filter(person => person.alive).length
    );

    const factionPopulation = Math.max(
        0,
        faction.members.length
    );

    const share = Math.min(
        0.5,
        factionPopulation / livingPopulation
    );

    for (const resourceType of RESOURCE_TYPES) {
        const communalAmount = Math.max(
            0,
            simulation[resourceType] || 0
        );

        const transferredAmount = Math.floor(
            communalAmount * share
        );

        simulation[resourceType] -= transferredAmount;
        economy[resourceType] += transferredAmount;
    }

    economy.initialized = true;

    simulation.addEvent(
        `💰 A facção ${faction.name} estabeleceu sua economia independente.`
    );

    return economy;
}

/*
 * Consulta a conta econômica.
 *
 * Grupos e habitantes sem facção usam o estoque comunitário.
 * Facções usam exclusivamente a própria conta.
 */
export function getEconomy(simulation, factionId = null) {
    const faction = findIndependentFaction(simulation, factionId);

    if (!faction) {
        return {
            food: simulation.food,
            wood: simulation.wood,
            stone: simulation.stone
        };
    }

    const economy = ensureFactionEconomy(faction);

    if (!economy.initialized) {
        initializeFactionEconomy(simulation, faction);
    }

    return economy;
}

export function getResourceBalance(
    simulation,
    factionId,
    resourceType
) {
    if (!RESOURCE_TYPES.includes(resourceType)) {
        return 0;
    }

    const faction = findIndependentFaction(simulation, factionId);

    if (!faction) {
        return Math.max(0, simulation[resourceType] || 0);
    }

    const economy = getEconomy(simulation, factionId);

    return Math.max(0, economy[resourceType] || 0);
}

export function addResources(
    simulation,
    factionId,
    resourceType,
    amount
) {
    if (
        !RESOURCE_TYPES.includes(resourceType) ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        return 0;
    }

    const faction = findIndependentFaction(simulation, factionId);

    if (!faction) {
        simulation[resourceType] += amount;
        return amount;
    }

    const economy = getEconomy(simulation, factionId);
    economy[resourceType] += amount;

    return amount;
}

export function removeResources(
    simulation,
    factionId,
    resourceType,
    amount
) {
    if (
        !RESOURCE_TYPES.includes(resourceType) ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        return 0;
    }

    const balance = getResourceBalance(
        simulation,
        factionId,
        resourceType
    );

    if (balance < amount) {
        return 0;
    }

    const faction = findIndependentFaction(simulation, factionId);

    if (!faction) {
        simulation[resourceType] -= amount;
        return amount;
    }

    const economy = getEconomy(simulation, factionId);
    economy[resourceType] -= amount;

    return amount;
}

/*
 * Capacidade de armazenamento de comida.
 *
 * Cada facção possui capacidade própria.
 * Os armazéns comunitários pertencem somente à comunidade.
 */
export function getFoodStorageCapacity(
    simulation,
    factionId = null
) {
    const faction = findIndependentFaction(simulation, factionId);
    const effectiveFactionId = faction ? faction.id : null;

    const startingCapacity = Math.max(
        60,
        CONFIG.world.initialFood * simulation.getResourceMultiplier()
    );

    const warehouses = simulation.warehouses.filter(warehouse =>
        (warehouse.factionId ?? null) === effectiveFactionId
    );

    const warehouseCapacity = warehouses.reduce(
        (total, warehouse) => {
            const capacity = Number(warehouse.capacity) || 0;
            return total + Math.max(0, capacity);
        },
        0
    );

    return startingCapacity + warehouseCapacity;
}

/*
 * Devolve os recursos de uma facção ao estoque comunitário
 * caso ela deixe de existir.
 *
 * Seus armazéns também passam a pertencer à comunidade.
 * Isso impede que a capacidade fique presa a uma facção
 * que já desapareceu.
 */
export function returnFactionEconomyToCommunity(
    simulation,
    faction
) {
    // Transfere os armazéns para a comunidade.
    for (const warehouse of simulation.warehouses) {
        if (warehouse.factionId === faction.id) {
            warehouse.factionId = null;
        }
    }

    if (!faction.economy || !faction.economy.initialized) {
        return;
    }

    for (const resourceType of RESOURCE_TYPES) {
        const amount = Math.max(
            0,
            faction.economy[resourceType] || 0
        );

        simulation[resourceType] += amount;
        faction.economy[resourceType] = 0;
    }

    faction.economy.initialized = false;
}

/*
 * Retira uma unidade de comida para o habitante.
 */
export function withdrawFoodForPerson(simulation, person) {
    const removed = removeResources(
        simulation,
        person.factionId,
        "food",
        1
    );

    if (removed > 0 && simulation.foodStats) {
        simulation.foodStats.totalFoodWithdrawnFromStorage += removed;
    }

    return removed;
}

/*
 * Deposita o inventário na economia correta.
 */
export function depositPersonResources(simulation, person) {
    const faction = findIndependentFaction(
        simulation,
        person.factionId
    );

    const factionId = faction ? faction.id : null;

    const foodCapacity = getFoodStorageCapacity(
        simulation,
        factionId
    );

    const currentFood = getResourceBalance(
        simulation,
        factionId,
        "food"
    );

    const availableFoodSpace = Math.max(
        0,
        foodCapacity - currentFood
    );

    const foodToStore = Math.min(
        person.inventory.food,
        availableFoodSpace
    );

    if (foodToStore > 0) {
        addResources(
            simulation,
            factionId,
            "food",
            foodToStore
        );

        person.inventory.food -= foodToStore;

        if (simulation.foodStats) {
            simulation.foodStats.totalFoodDeposited += foodToStore;
        }
    }

    if (person.inventory.wood > 0) {
        addResources(
            simulation,
            factionId,
            "wood",
            person.inventory.wood
        );

        person.inventory.wood = 0;
    }

    if (person.inventory.stone > 0) {
        addResources(
            simulation,
            factionId,
            "stone",
            person.inventory.stone
        );

        person.inventory.stone = 0;
    }

    person.action = person.inventory.food > 0
        ? "Armazém cheio"
        : "Armazenando recursos";

    person.actionTimer = 1;
}

/*
 * Resumo dos estoques das facções.
 */
export function getFactionEconomySummary(simulation) {
    return simulation.factions
        .filter(faction => faction.type === "Facção")
        .map(faction => {
            const economy = getEconomy(simulation, faction.id);

            return {
                id: faction.id,
                name: faction.name,
                type: faction.type,
                food: Math.floor(economy.food),
                wood: Math.floor(economy.wood),
                stone: Math.floor(economy.stone),
                total: Math.floor(
                    economy.food + economy.wood + economy.stone
                )
            };
        });
}