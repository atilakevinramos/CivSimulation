
import { CONFIG } from "./data.js";

import {
    getResourceBalance,
    removeResources
} from "./simulation-economy.js";

const CITY_MIN_DISTANCE = 20;
const CITY_UPDATE_INTERVAL = 45;

const CITY_GROWTH_LEVELS = [
    { population: 0, radius: 5 },
    { population: 12, radius: 8 },
    { population: 25, radius: 10 },
    { population: 40, radius: 12 }
];

function getFactionMembers(simulation, faction) {
    return simulation.population.filter(person =>
        person.alive && faction.members.includes(person.id)
    );
}

function isInsideWater(simulation, x, y, margin = 0) {
    return simulation.waterSources.some(source => {
        const radiusX = source.radius * 1.3 + margin;
        const radiusY = source.radius * 0.9 + margin;

        const dx = (x - source.x) / radiusX;
        const dy = (y - source.y) / radiusY;

        return dx * dx + dy * dy <= 1;
    });
}

function isNearAnotherCity(simulation, x, y) {
    return simulation.cities.some(city =>
        !city.destroyed &&
        Math.hypot(
            x - city.centerX,
            y - city.centerY
        ) < CITY_MIN_DISTANCE
    );
}

function isCityCenterValid(simulation, x, y) {
    if (
        x < 8 ||
        y < 8 ||
        x > simulation.width - 8 ||
        y > simulation.height - 8
    ) {
        return false;
    }

    if (isInsideWater(simulation, x, y, 5)) return false;
    if (isNearAnotherCity(simulation, x, y)) return false;

    return true;
}

function findCityCenter(simulation, preferredX, preferredY) {
    const baseX = Math.round(preferredX);
    const baseY = Math.round(preferredY);

    if (isCityCenterValid(simulation, baseX, baseY)) {
        return { x: baseX, y: baseY };
    }

    for (let radius = 2; radius <= 12; radius += 2) {
        for (
            let angle = 0;
            angle < Math.PI * 2;
            angle += Math.PI / 12
        ) {
            const x = Math.round(
                baseX + Math.cos(angle) * radius
            );

            const y = Math.round(
                baseY + Math.sin(angle) * radius
            );

            if (isCityCenterValid(simulation, x, y)) {
                return { x, y };
            }
        }
    }

    return null;
}

// -----------------------------------------------------
// FERRAMENTAS PARA CRIAR RUAS
// -----------------------------------------------------

function addRoad(city, x, y, width = 0.76, type = "normal") {
    const simulation = city.simulation;

    if (
        x < 1 ||
        y < 1 ||
        x >= simulation.width - 1 ||
        y >= simulation.height - 1
    ) {
        return;
    }

    if (isInsideWater(simulation, x, y)) return;

    const key = `${x},${y}`;

    if (city.roadKeys.has(key)) return;

    city.roadKeys.add(key);

    city.roads.push({
        x,
        y,
        width,
        type
    });
}

function addHorizontal(city, x1, x2, y, width = 0.76, type = "normal") {
    const start = Math.min(x1, x2);
    const end = Math.max(x1, x2);

    for (let x = start; x <= end; x++) {
        addRoad(city, x, y, width, type);
    }
}

function addVertical(city, y1, y2, x, width = 0.76, type = "normal") {
    const start = Math.min(y1, y2);
    const end = Math.max(y1, y2);

    for (let y = start; y <= end; y++) {
        addRoad(city, x, y, width, type);
    }
}

function addDiagonal(city, x1, y1, x2, y2, width = 0.76) {
    const steps = Math.max(
        Math.abs(x2 - x1),
        Math.abs(y2 - y1)
    );

    for (let i = 0; i <= steps; i++) {
        const progress = steps === 0 ? 0 : i / steps;

        const x = Math.round(x1 + (x2 - x1) * progress);
        const y = Math.round(y1 + (y2 - y1) * progress);

        addRoad(city, x, y, width, "diagonal");
    }
}

// -----------------------------------------------------
// QUATRO ESTILOS DE CIDADE
// -----------------------------------------------------

function createGridLayout(city, radius) {
    const cx = city.centerX;
    const cy = city.centerY;
    const spacing = 4;

    addHorizontal(city, cx - radius, cx + radius, cy, 1.0, "main");
    addVertical(city, cy - radius, cy + radius, cx, 1.0, "main");

    for (let offset = -radius; offset <= radius; offset += spacing) {
        if (offset === 0) continue;

        addHorizontal(city, cx - radius, cx + radius, cy + offset);
        addVertical(city, cy - radius, cy + radius, cx + offset);
    }
}

function createDiagonalLayout(city, radius) {
    const cx = city.centerX;
    const cy = city.centerY;

    addDiagonal(
        city,
        cx - radius,
        cy - radius,
        cx + radius,
        cy + radius,
        1.0
    );

    addDiagonal(
        city,
        cx - radius,
        cy + radius,
        cx + radius,
        cy - radius,
        1.0
    );

    addHorizontal(city, cx - radius, cx + radius, cy, 0.95, "main");
    addVertical(city, cy - radius, cy + radius, cx, 0.95, "main");

    addDiagonal(city, cx - radius, cy, cx, cy - radius);
    addDiagonal(city, cx, cy + radius, cx + radius, cy);
}

function createOrganicLayout(city, radius) {
    const cx = city.centerX;
    const cy = city.centerY;

    for (let x = -radius; x <= radius; x++) {
        const y = Math.round(Math.sin(x * 0.45) * 2);

        addRoad(city, cx + x, cy + y, 1.05, "main");
    }

    for (let y = -radius; y <= radius; y++) {
        const x = Math.round(Math.sin(y * 0.35) * 3);

        addRoad(city, cx + x, cy + y, 0.76, "organic");
    }

    for (const direction of [-1, 1]) {
        for (let branch = 3; branch <= radius; branch += 4) {
            for (let step = 0; step <= 3; step++) {
                addRoad(
                    city,
                    cx + direction * branch,
                    cy + step * direction,
                    0.72,
                    "organic"
                );
            }
        }
    }
}

function createBranchLayout(city, radius) {
    const cx = city.centerX;
    const cy = city.centerY;

    addHorizontal(
        city,
        cx - radius,
        cx + radius,
        cy,
        1.15,
        "main"
    );

    for (const direction of [-1, 1]) {
        for (let offset = -radius + 2; offset <= radius - 2; offset += 4) {
            const branchLength = Math.max(
                2,
                radius - Math.abs(offset) - 1
            );

            addVertical(
                city,
                cy,
                cy + direction * branchLength,
                cx + offset,
                0.76,
                "branch"
            );
        }
    }

    addVertical(
        city,
        cy - radius,
        cy + radius,
        cx + 2,
        0.72,
        "normal"
    );
}

function createLayout(city, radius) {
    switch (city.layoutType) {
        case "diagonal":
            createDiagonalLayout(city, radius);
            break;

        case "organic":
            createOrganicLayout(city, radius);
            break;

        case "branch":
            createBranchLayout(city, radius);
            break;

        default:
            createGridLayout(city, radius);
            break;
    }
}

// -----------------------------------------------------
// POSIÇÕES DE CONSTRUÇÃO
// -----------------------------------------------------

function isNearRoad(city, x, y) {
    for (const road of city.roads) {
        if (
            Math.hypot(
                x - road.x,
                y - road.y
            ) < 1.25
        ) {
            return true;
        }
    }

    return false;
}

function addBuildingSlots(city, radius) {
    const simulation = city.simulation;

    for (let x = -radius; x <= radius; x += 2) {
        for (let y = -radius; y <= radius; y += 2) {
            if (x === 0 && y === 0) continue;

            const worldX = city.centerX + x;
            const worldY = city.centerY + y;

            if (
                worldX < 2 ||
                worldY < 2 ||
                worldX >= simulation.width - 2 ||
                worldY >= simulation.height - 2
            ) {
                continue;
            }

            if (isNearRoad(city, worldX, worldY)) continue;

            const key = `${worldX},${worldY}`;

            if (!city.houseSlotKeys.has(key)) {
                city.houseSlotKeys.add(key);

                city.houseSlots.push({
                    x: worldX,
                    y: worldY
                });
            }

            if (
                Math.abs(x) >= 3 &&
                Math.abs(y) >= 3 &&
                x % 4 === 0 &&
                y % 4 === 0 &&
                !city.warehouseSlotKeys.has(key)
            ) {
                city.warehouseSlotKeys.add(key);

                city.warehouseSlots.push({
                    x: worldX,
                    y: worldY
                });
            }
        }
    }
}

// -----------------------------------------------------
// POSTES DE ILUMINAÇÃO
// -----------------------------------------------------

function createLampPositions(city) {
    const lamps = [];

    for (let i = 0; i < city.roads.length; i++) {
        const road = city.roads[i];

        if (road.type === "main" && i % 4 === 0) {
            lamps.push({
                x: road.x,
                y: road.y
            });
        }
    }

    return lamps;
}

// -----------------------------------------------------
// LIMPEZA DAS RUAS
// -----------------------------------------------------

function clearRoadResources(simulation, roads) {
    const resourceGroups = [
        simulation.trees,
        simulation.bushes,
        simulation.stones,
        simulation.fruitPlants
    ];

    for (const road of roads) {
        for (const group of resourceGroups) {
            for (const resource of group) {
                if (resource.alive === false) continue;

                const distance = Math.hypot(
                    road.x - resource.x,
                    road.y - resource.y
                );

                if (distance < 0.75) {
                    resource.alive = false;
                }
            }
        }
    }
}

// -----------------------------------------------------
// FUNDAÇÃO DA CIDADE
// -----------------------------------------------------

function createCity(simulation, faction) {
    const members = getFactionMembers(simulation, faction);

    if (members.length < CONFIG.factions.factionMinimum) {
        return null;
    }

    const centerX = members.reduce(
        (sum, person) => sum + person.x,
        0
    ) / members.length;

    const centerY = members.reduce(
        (sum, person) => sum + person.y,
        0
    ) / members.length;

    const center = findCityCenter(
        simulation,
        centerX,
        centerY
    );

    if (!center) return null;

    const id = simulation.nextCityId++;

    const layouts = [
        "grid",
        "diagonal",
        "organic",
        "branch"
    ];

    const city = {
        id,
        simulation,

        factionId: faction.id,
        name: `Cidade de ${faction.name}`,

        centerX: center.x,
        centerY: center.y,

        foundedYear: simulation.year,

        layoutType: layouts[(id - 1) % layouts.length],

        developmentLevel: 0,

        roads: [],
        roadKeys: new Set(),

        lampPosts: [],

        houseSlots: [],
        warehouseSlots: [],

        houseSlotKeys: new Set(),
        warehouseSlotKeys: new Set(),

        nextBuildTick: simulation.tick + 1
    };

    createLayout(city, 5);
    addBuildingSlots(city, 5);

    city.lampPosts = createLampPositions(city);

    clearRoadResources(simulation, city.roads);

    simulation.cities.push(city);

    simulation.addEvent(
        `🏘️ A facção ${faction.name} fundou uma cidade com estilo ${city.layoutType}!`
    );

    return city;
}

// -----------------------------------------------------
// EXPANSÃO DA CIDADE
// -----------------------------------------------------

function expandCity(simulation, city, population) {
    let targetLevel = 0;

    for (let i = 0; i < CITY_GROWTH_LEVELS.length; i++) {
        if (population >= CITY_GROWTH_LEVELS[i].population) {
            targetLevel = i;
        }
    }

    if (targetLevel <= city.developmentLevel) {
        return false;
    }

    const previousLevel = city.developmentLevel;

    city.developmentLevel = targetLevel;

    const radius = CITY_GROWTH_LEVELS[targetLevel].radius;

    createLayout(city, radius);
    addBuildingSlots(city, radius);

    city.lampPosts = createLampPositions(city);

    const newRoads = city.roads.filter(road => {
        const distance = Math.hypot(
            road.x - city.centerX,
            road.y - city.centerY
        );

        return distance > CITY_GROWTH_LEVELS[previousLevel].radius;
    });

    clearRoadResources(simulation, newRoads);

    simulation.addEvent(
        `🏙️ A cidade de ${city.name} está crescendo! Novo nível de desenvolvimento: ${targetLevel + 1}.`
    );

    return true;
}

// -----------------------------------------------------
// CONSULTA DAS CONSTRUÇÕES
// -----------------------------------------------------

function getCityHouses(simulation, city) {
    return simulation.houses.filter(house =>
        house.cityId === city.id
    );
}

function getCityWarehouses(simulation, city) {
    return simulation.warehouses.filter(warehouse =>
        warehouse.cityId === city.id
    );
}

// -----------------------------------------------------
// CONSTRUIR CASA
// -----------------------------------------------------

function buildHouse(simulation, city, faction) {
    const houseCost = CONFIG.inhabitants.houseCost;

    const availableWood = getResourceBalance(
        simulation,
        faction.id,
        "wood"
    );

    if (availableWood < houseCost) {
        return false;
    }

    const occupiedSlots = new Set(
        simulation.houses
            .filter(house => house.cityId === city.id)
            .map(house => `${house.x},${house.y}`)
    );

    for (const slot of city.houseSlots) {
        const key = `${slot.x},${slot.y}`;

        if (occupiedSlots.has(key)) continue;

        if (!simulation.isPositionAvailable(
            slot.x,
            slot.y,
            0.90
        )) {
            continue;
        }

        const payment = removeResources(
            simulation,
            faction.id,
            "wood",
            houseCost
        );

        if (payment === 0) return false;

        simulation.houses.push({
            x: slot.x,
            y: slot.y,
            factionId: faction.id,
            cityId: city.id,
            createdYear: simulation.year
        });

        simulation.addEvent(
            `🏠 A cidade de ${faction.name} construiu uma nova casa.`
        );

        return true;
    }

    return false;
}

// -----------------------------------------------------
// CONSTRUIR ARMAZÉM
// -----------------------------------------------------

function buildWarehouse(simulation, city, faction) {
    const availableWood = getResourceBalance(
        simulation,
        faction.id,
        "wood"
    );

    const availableStone = getResourceBalance(
        simulation,
        faction.id,
        "stone"
    );

    if (availableWood < 30 || availableStone < 10) {
        return false;
    }

    const occupiedSlots = new Set(
        simulation.warehouses
            .filter(warehouse => warehouse.cityId === city.id)
            .map(warehouse => `${warehouse.x},${warehouse.y}`)
    );

    for (const slot of city.warehouseSlots) {
        const key = `${slot.x},${slot.y}`;

        if (occupiedSlots.has(key)) continue;

        if (!simulation.isPositionAvailable(
            slot.x,
            slot.y,
            1.05
        )) {
            continue;
        }

        const woodPayment = removeResources(
            simulation,
            faction.id,
            "wood",
            30
        );

        if (woodPayment === 0) return false;

        const stonePayment = removeResources(
            simulation,
            faction.id,
            "stone",
            10
        );

        if (stonePayment === 0) {
            // Devolve a madeira se não for possível pagar a pedra.
            const economy = faction.economy;
            economy.wood += 30;
            return false;
        }

        simulation.warehouses.push({
            x: slot.x,
            y: slot.y,
            capacity: 150,
            createdYear: simulation.year,
            factionId: faction.id,
            cityId: city.id
        });

        simulation.addEvent(
            `🏚️ A cidade de ${faction.name} construiu um armazém.`
        );

        return true;
    }

    return false;
}

// -----------------------------------------------------
// DESENVOLVIMENTO
// -----------------------------------------------------

function developCity(simulation, city, faction) {
    const members = getFactionMembers(simulation, faction);
    const population = members.length;

    if (population === 0) return;

    expandCity(simulation, city, population);

    const houses = getCityHouses(simulation, city);
    const warehouses = getCityWarehouses(simulation, city);

    const housingCapacity =
        8 + houses.length * CONFIG.inhabitants.housePopulation;

    const maximumHouses = Math.min(
        city.houseSlots.length,
        4 + population
    );

    const needsInitialHomes = houses.length < 2;

    if (
        (needsInitialHomes || population > housingCapacity) &&
        houses.length < maximumHouses
    ) {
        if (buildHouse(simulation, city, faction)) {
            return;
        }
    }

    const maximumWarehouses = Math.min(
        city.warehouseSlots.length,
        Math.floor(population / 8)
    );

    if (
        population >= 8 &&
        warehouses.length < maximumWarehouses
    ) {
        buildWarehouse(simulation, city, faction);
    }
}

// -----------------------------------------------------
// POSIÇÃO DAS RUAS
// -----------------------------------------------------

export function isRoadPosition(simulation, x, y) {
    for (const city of simulation.cities || []) {
        if (city.destroyed) continue;

        for (const road of city.roads) {
            if (
                Math.hypot(
                    x - road.x,
                    y - road.y
                ) < 0.72
            ) {
                return true;
            }
        }
    }

    return false;
}

// -----------------------------------------------------
// ATUALIZAÇÃO DAS CIDADES
// -----------------------------------------------------

export function updateCities(simulation) {
    if (!simulation.cities) {
        simulation.cities = [];
    }

    for (const faction of simulation.factions) {
        if (faction.type !== "Facção") continue;

        if (
            faction.members.length <
            CONFIG.factions.factionMinimum
        ) {
            continue;
        }

        // Cidades destruídas não impedem uma nova fundação.
        const existingCity = simulation.cities.some(city =>
            !city.destroyed &&
            city.factionId === faction.id
        );

        if (!existingCity) {
            createCity(simulation, faction);
        }
    }

    for (const city of simulation.cities) {
        // Cidades destruídas permanecem no histórico,
        // mas não participam mais do desenvolvimento.
        if (city.destroyed) continue;

        const faction = simulation.factions.find(item =>
            item.id === city.factionId
        );

        if (!faction) continue;

        if (simulation.tick < city.nextBuildTick) continue;

        city.nextBuildTick =
            simulation.tick + CITY_UPDATE_INTERVAL;

        developCity(simulation, city, faction);
    }
}
