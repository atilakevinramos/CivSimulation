import { CONFIG } from "./data.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function distanceBetween(first, second) {
    return Math.hypot(
        first.x - second.x,
        first.y - second.y
    );
}

function countAndRemoveNear(array, x, y, radius) {
    let removed = 0;

    for (let i = array.length - 1; i >= 0; i--) {
        const item = array[i];

        if (distanceBetween(item, { x, y }) <= radius) {
            array.splice(i, 1);
            removed++;
        }
    }

    return removed;
}

function destroyNaturalResources(simulation, x, y, radius) {
    let destroyed = 0;

    const groups = [
        simulation.trees,
        simulation.bushes,
        simulation.stones,
        simulation.fruitPlants
    ];

    for (const group of groups) {
        for (const item of group) {
            if (item.alive === false) continue;

            if (distanceBetween(item, { x, y }) <= radius) {
                item.alive = false;
                destroyed++;
            }
        }
    }

    return destroyed;
}

function destroyBuildings(simulation, x, y, radius) {
    const result = {
        houses: 0,
        warehouses: 0,
        farms: 0,
        cities: 0
    };

    result.houses = countAndRemoveNear(
        simulation.houses,
        x,
        y,
        radius
    );

    result.warehouses = countAndRemoveNear(
        simulation.warehouses,
        x,
        y,
        radius
    );

    result.farms = countAndRemoveNear(
        simulation.fruitPlants,
        x,
        y,
        radius
    );

    for (const city of simulation.cities) {
        if (city.destroyed) continue;

        const cityDistance = Math.hypot(
            city.centerX - x,
            city.centerY - y
        );

        if (cityDistance > radius * 0.85) continue;

        city.destroyed = true;
        city.roads = [];
        city.roadKeys?.clear();
        city.lampPosts = [];
        city.houseSlots = [];
        city.warehouseSlots = [];
        city.houseSlotKeys?.clear();
        city.warehouseSlotKeys?.clear();

        // Impede que a cidade volte a crescer depois de destruída.
        city.developmentLevel = 3;

        // Remove as construções restantes pertencentes à cidade.
        const remainingHouses = simulation.houses.filter(
            house => house.cityId === city.id
        );

        const remainingWarehouses = simulation.warehouses.filter(
            warehouse => warehouse.cityId === city.id
        );

        result.houses += remainingHouses.length;
        result.warehouses += remainingWarehouses.length;

        simulation.houses = simulation.houses.filter(
            house => house.cityId !== city.id
        );

        simulation.warehouses = simulation.warehouses.filter(
            warehouse => warehouse.cityId !== city.id
        );

        result.cities++;

        simulation.addEvent(
            `🏚️ A cidade ${city.name} foi destruída pela catástrofe!`
        );
    }

    return result;
}

function applyPopulationDamage(simulation, x, y, radius, type) {
    let deaths = 0;
    let injured = 0;

    for (const person of simulation.population) {
        if (!person.alive) continue;

        const distance = Math.hypot(
            person.x - x,
            person.y - y
        );

        if (distance > radius) continue;

        const intensity = 1 - distance / radius;

        let deathChance = 0;
        let healthDamage = 0;

        if (type === "meteor") {
            deathChance = intensity >= 0.55 ? 0.90 : 0.25;
            healthDamage = 35 + intensity * 55;
        } else {
            deathChance = intensity >= 0.75 ? 0.35 : 0.08;
            healthDamage = 15 + intensity * 35;
        }

        if (Math.random() < deathChance) {
            person.alive = false;
            deaths++;

            simulation.totalDeaths++;

            if (simulation.deathCauses.disaster === undefined) {
                simulation.deathCauses.disaster = 0;
            }

            simulation.deathCauses.disaster++;
        } else {
            person.health = Math.max(
                0,
                person.health - healthDamage
            );

            if (person.health <= 0) {
                person.alive = false;
                deaths++;

                simulation.totalDeaths++;

                if (simulation.deathCauses.disaster === undefined) {
                    simulation.deathCauses.disaster = 0;
                }

                simulation.deathCauses.disaster++;
            } else if (healthDamage >= 25) {
                injured++;
            }
        }
    }

    return { deaths, injured };
}

function registerDisaster(simulation, type, x, y, radius, details) {
    const typeName = type === "meteor"
        ? "Impacto de meteoro"
        : "Enchente";

    const record = {
        year: simulation.year,
        type,
        typeName,
        x,
        y,
        radius,
        peopleKilled: details.peopleKilled,
        peopleInjured: details.peopleInjured,
        housesDestroyed: details.housesDestroyed,
        warehousesDestroyed: details.warehousesDestroyed,
        farmsDestroyed: details.farmsDestroyed,
        citiesDestroyed: details.citiesDestroyed,
        resourcesDestroyed: details.resourcesDestroyed
    };

    simulation.disasterHistory.push(record);

    simulation.disasterStats.total++;
    simulation.disasterStats.peopleKilled += details.peopleKilled;
    simulation.disasterStats.peopleInjured += details.peopleInjured;
    simulation.disasterStats.housesDestroyed += details.housesDestroyed;
    simulation.disasterStats.warehousesDestroyed += details.warehousesDestroyed;
    simulation.disasterStats.farmsDestroyed += details.farmsDestroyed;
    simulation.disasterStats.citiesDestroyed += details.citiesDestroyed;
    simulation.disasterStats.resourcesDestroyed += details.resourcesDestroyed;

    if (type === "meteor") {
        simulation.disasterStats.meteors++;
    } else {
        simulation.disasterStats.floods++;
    }

    simulation.disasterEffects.push({
        type,
        x,
        y,
        radius,
        remainingTicks: CONFIG.disasters.effectDuration,
        totalTicks: CONFIG.disasters.effectDuration
    });

    const message = type === "meteor"
        ? `☄️ Um meteoro atingiu o mundo no ano ${simulation.year}.`
        : `🌊 Uma grande enchente atingiu o mundo no ano ${simulation.year}.`;

    simulation.addEvent(message);

    simulation.addEvent(
        `📉 Danos: ${details.peopleKilled} morte(s), ${details.peopleInjured} ferido(s), ${details.housesDestroyed} casa(s), ${details.warehousesDestroyed} armazém(ns), ${details.farmsDestroyed} plantação(ões), ${details.resourcesDestroyed} recurso(s) natural(is) e ${details.citiesDestroyed} cidade(s) destruída(s).`
    );
}

export function updateDisasters(simulation) {
    const setting = simulation.settings.disasters;

    if (setting === "off") return;

    let chance = CONFIG.disasters.normalChancePerYear;

    if (setting === "frequent") {
        chance = CONFIG.disasters.frequentChancePerYear;
    }

    if (Math.random() > chance) return;

    const type = Math.random() < 0.55
        ? "flood"
        : "meteor";

    const x = random(4, simulation.width - 4);
    const y = random(4, simulation.height - 4);

    const radius = type === "meteor"
        ? random(4, 6.5)
        : random(3.5, 5.5);

    const populationDamage = applyPopulationDamage(
        simulation,
        x,
        y,
        radius,
        type
    );

    const buildings = destroyBuildings(
        simulation,
        x,
        y,
        radius
    );

    const resourcesDestroyed = destroyNaturalResources(
        simulation,
        x,
        y,
        radius
    );

    registerDisaster(simulation, type, x, y, radius, {
        peopleKilled: populationDamage.deaths,
        peopleInjured: populationDamage.injured,
        housesDestroyed: buildings.houses,
        warehousesDestroyed: buildings.warehouses,
        farmsDestroyed: buildings.farms,
        citiesDestroyed: buildings.cities,
        resourcesDestroyed
    });
}

export function updateDisasterEffects(simulation) {
    for (let i = simulation.disasterEffects.length - 1; i >= 0; i--) {
        const effect = simulation.disasterEffects[i];

        effect.remainingTicks--;

        if (effect.remainingTicks <= 0) {
            simulation.disasterEffects.splice(i, 1);
        }
    }
}