
import { CONFIG } from "./data.js";

const CITY_RADIUS = 6;
const CITY_MIN_DISTANCE = 15;
const CITY_UPDATE_INTERVAL = 45;

const HOUSE_SLOTS = [
    { x: -2, y: -2 },
    { x: 2, y: -2 },
    { x: -2, y: 2 },
    { x: 2, y: 2 },
    { x: -5, y: -2 },
    { x: 5, y: -2 },
    { x: -5, y: 2 },
    { x: 5, y: 2 },
    { x: -2, y: -5 },
    { x: 2, y: -5 },
    { x: -2, y: 5 },
    { x: 2, y: 5 }
];

const WAREHOUSE_SLOTS = [
    { x: -2, y: -5 },
    { x: 2, y: -5 },
    { x: -2, y: 5 },
    { x: 2, y: 5 }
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
        Math.hypot(
            x - city.centerX,
            y - city.centerY
        ) < CITY_MIN_DISTANCE
    );
}

function isCityCenterValid(simulation, x, y) {
    if (
        x < CITY_RADIUS + 1 ||
        y < CITY_RADIUS + 1 ||
        x > simulation.width - CITY_RADIUS - 1 ||
        y > simulation.height - CITY_RADIUS - 1
    ) {
        return false;
    }

    if (isInsideWater(simulation, x, y, 5)) {
        return false;
    }

    if (isNearAnotherCity(simulation, x, y)) {
        return false;
    }

    return true;
}

function findCityCenter(simulation, preferredX, preferredY) {
    const baseX = Math.round(preferredX);
    const baseY = Math.round(preferredY);

    if (isCityCenterValid(simulation, baseX, baseY)) {
        return { x: baseX, y: baseY };
    }

    for (let radius = 2; radius <= 10; radius += 2) {
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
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

function createRoadNetwork(centerX, centerY) {
    const roads = [];
    const roadKeys = new Set();

    function addRoad(x, y) {
        const key = `${x},${y}`;

        if (roadKeys.has(key)) return;

        roadKeys.add(key);
        roads.push({ x, y });
    }

    // Três ruas horizontais formando quadras.
    for (const offsetY of [-4, 0, 4]) {
        for (let offsetX = -6; offsetX <= 6; offsetX++) {
            addRoad(centerX + offsetX, centerY + offsetY);
        }
    }

    // Três ruas verticais conectando as quadras.
    for (const offsetX of [-4, 0, 4]) {
        for (let offsetY = -6; offsetY <= 6; offsetY++) {
            addRoad(centerX + offsetX, centerY + offsetY);
        }
    }

    return roads;
}

function createLampPositions(centerX, centerY) {
    const lamps = [];

    // Postes distribuídos ao longo da rua principal.
    for (const offset of [-6, -3, 3, 6]) {
        lamps.push({
            x: centerX + offset,
            y: centerY
        });

        lamps.push({
            x: centerX,
            y: centerY + offset
        });
    }

    return lamps;
}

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

    const roads = createRoadNetwork(center.x, center.y);

    // Não criamos ruas sobre fontes de água.
    for (const road of roads) {
        if (isInsideWater(simulation, road.x, road.y)) {
            return null;
        }
    }

    const city = {
        id: simulation.nextCityId++,
        factionId: faction.id,
        name: `Cidade de ${faction.name}`,

        centerX: center.x,
        centerY: center.y,

        foundedYear: simulation.year,

        roads,
        lampPosts: createLampPositions(center.x, center.y),

        houseSlots: HOUSE_SLOTS.map(slot => ({
            x: center.x + slot.x,
            y: center.y + slot.y
        })),

        warehouseSlots: WAREHOUSE_SLOTS.map(slot => ({
            x: center.x + slot.x,
            y: center.y + slot.y
        })),

        nextBuildTick: simulation.tick + 1
    };

    clearRoadResources(simulation, roads);

    simulation.cities.push(city);

    simulation.addEvent(
        `🏘️ A facção ${faction.name} fundou uma pequena cidade!`
    );

    return city;
}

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

function buildHouse(simulation, city, faction) {
    if (simulation.wood < CONFIG.inhabitants.houseCost) {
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

        simulation.wood -= CONFIG.inhabitants.houseCost;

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

function buildWarehouse(simulation, city, faction) {
    if (simulation.wood < 30 || simulation.stone < 10) {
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

        simulation.wood -= 30;
        simulation.stone -= 10;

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

function developCity(simulation, city, faction) {
    const members = getFactionMembers(simulation, faction);
    const population = members.length;

    if (population === 0) return;

    const houses = getCityHouses(simulation, city);
    const warehouses = getCityWarehouses(simulation, city);

    const housingCapacity =
        8 + houses.length * CONFIG.inhabitants.housePopulation;

    // Toda cidade começa tentando construir pelo menos duas casas.
    const needsInitialHomes = houses.length < 2;

    if (
        (needsInitialHomes || population > housingCapacity) &&
        houses.length < city.houseSlots.length
    ) {
        if (buildHouse(simulation, city, faction)) {
            return;
        }
    }

    // O armazém passa a ser construído quando a cidade cresce.
    if (
        population >= 8 &&
        warehouses.length < city.warehouseSlots.length
    ) {
        buildWarehouse(simulation, city, faction);
    }
}

export function isRoadPosition(simulation, x, y) {
    for (const city of simulation.cities || []) {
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

export function updateCities(simulation) {
    if (!simulation.cities) {
        simulation.cities = [];
    }

    // Facções que ainda não possuem uma cidade podem fundar uma.
    for (const faction of simulation.factions) {
        if (faction.type !== "Facção") continue;

        if (
            faction.members.length <
            CONFIG.factions.factionMinimum
        ) {
            continue;
        }

        const existingCity = simulation.cities.some(city =>
            city.factionId === faction.id
        );

        if (!existingCity) {
            createCity(simulation, faction);
        }
    }

    // Desenvolvimento das cidades já fundadas.
    for (const city of simulation.cities) {
        const faction = simulation.factions.find(item =>
            item.id === city.factionId
        );

        // A cidade permanece no mapa mesmo se a facção deixar
        // de existir. Mas não recebe novas construções nesse caso.
        if (!faction) continue;

        if (simulation.tick < city.nextBuildTick) continue;

        city.nextBuildTick =
            simulation.tick + CITY_UPDATE_INTERVAL;

        developCity(simulation, city, faction);
    }
}
