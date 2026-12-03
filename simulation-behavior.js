
import { CONFIG } from "./data.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

export function updateNeeds(simulation, person) {
    person.hunger = Math.min(
        100,
        person.hunger + simulation.difficulty.hungerRate
    );

    person.thirst = Math.min(
        100,
        person.thirst + simulation.difficulty.thirstRate
    );

    person.energy = Math.max(
        0,
        person.energy - CONFIG.inhabitants.energyLoss
    );

    if (person.hunger >= 90) {
        person.health -= simulation.difficulty.healthDamage;
    }

    if (person.thirst >= 90) {
        person.health -= simulation.difficulty.healthDamage * 1.2;
    }

    if (person.energy <= 0) {
        person.health -= 0.03;
    }

    if (person.health <= 0) {
        person.alive = false;
        simulation.totalDeaths++;

        let cause = "health";

        if (person.thirst >= 90) {
            cause = "thirst";
        } else if (person.hunger >= 90) {
            cause = "hunger";
        } else if (person.energy <= 0) {
            cause = "exhaustion";
        }

        simulation.deathCauses[cause]++;

        const causeNames = {
            thirst: "desidratação",
            hunger: "fome",
            exhaustion: "exaustão",
            health: "problemas de saúde"
        };

        simulation.addEvent(
            `💀 ${person.name} faleceu por ${causeNames[cause]}.`
        );
    }
}

export function makeDecision(simulation, person) {
    if (person.thirst >= 35) {
        simulation.findWater(person);
        return;
    }

    if (person.hunger >= 35) {
        if (person.inventory.food > 0) {
            simulation.eat(person);
            return;
        }

        if (simulation.food > 0) {
            const amount = Math.min(2, simulation.food);

            simulation.food -= amount;
            person.inventory.food += amount;

            simulation.eat(person);
            return;
        }

        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Procurando alimentos"
        );

        return;
    }

    if (person.actionTimer > 0) {
        person.actionTimer--;
        return;
    }

    if (person.energy <= 25) {
        person.action = "Descansando";
        person.actionTimer = 2;

        person.energy = Math.min(
            100,
            person.energy + CONFIG.inhabitants.energyRecovery * 2
        );

        return;
    }

    if (
        person.inventory.wood >= 3 ||
        person.inventory.stone >= 3 ||
        person.inventory.food >= 3
    ) {
        simulation.depositResources(person);
        return;
    }

    if (simulation.food < 40) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );
        return;
    }

    if (simulation.wood < 50) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );
        return;
    }

    if (simulation.stone < 30) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );
        return;
    }

    const choice = Math.random();

    if (choice < 0.30) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );
    } else if (choice < 0.55) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );
    } else if (choice < 0.80) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );
    } else {
        person.action = "Explorando";
        person.targetX = random(1, simulation.width - 1);
        person.targetY = random(1, simulation.height - 1);
        person.actionTimer = 2;
    }
}

export function findWater(simulation, person) {
    let nearestSource = null;
    let nearestDistanceSquared = Infinity;

    for (const source of simulation.waterSources) {
        const dx = person.x - source.x;
        const dy = person.y - source.y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < nearestDistanceSquared) {
            nearestDistanceSquared = distanceSquared;
            nearestSource = source;
        }
    }

    if (!nearestSource) {
        person.action = "Procurando água";
        person.targetX = random(1, simulation.width - 1);
        person.targetY = random(1, simulation.height - 1);
        return;
    }

    person.targetX = nearestSource.x;
    person.targetY = nearestSource.y;
    person.action = "Indo beber água";

    if (nearestDistanceSquared < 1.0) {
        person.thirst = Math.max(
            0,
            person.thirst - CONFIG.inhabitants.waterValue
        );

        person.health = Math.min(100, person.health + 1);
        person.action = "Bebendo água";
        person.actionTimer = 2;
    }
}

export function eat(simulation, person) {
    if (person.inventory.food <= 0) return;

    person.inventory.food--;

    person.hunger = Math.max(
        0,
        person.hunger - CONFIG.inhabitants.foodValue
    );

    person.health = Math.min(100, person.health + 2);
    person.action = "Comendo";
    person.actionTimer = 1;
}

export function findResource(simulation, person, resources, type, action) {
    let nearestResource = null;
    let nearestDistanceSquared = Infinity;

    for (const resource of resources) {
        if (!resource.alive || resource.amount <= 0) continue;

        const dx = person.x - resource.x;
        const dy = person.y - resource.y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < nearestDistanceSquared) {
            nearestDistanceSquared = distanceSquared;
            nearestResource = resource;
        }
    }

    if (!nearestResource) {
        person.action = "Explorando";
        person.targetX = random(1, simulation.width - 1);
        person.targetY = random(1, simulation.height - 1);
        return;
    }

    person.targetX = nearestResource.x;
    person.targetY = nearestResource.y;
    person.action = action;

    if (nearestDistanceSquared < 0.64) {
        if (type === "food") {
            const amount = Math.min(
                CONFIG.inhabitants.foodPerBush,
                nearestResource.amount
            );

            nearestResource.amount -= amount;
            person.inventory.food += amount;
        }

        if (type === "wood") {
            const amount = Math.min(
                CONFIG.inhabitants.woodPerTree,
                nearestResource.amount
            );

            nearestResource.amount -= amount;
            person.inventory.wood += amount;
        }

        if (type === "stone") {
            const amount = Math.min(
                CONFIG.inhabitants.stonePerRock,
                nearestResource.amount
            );

            nearestResource.amount -= amount;
            person.inventory.stone += amount;
        }

        if (nearestResource.amount <= 0) {
            nearestResource.alive = false;
        }

        person.actionTimer = 1;
    }
}

export function movePerson(simulation, person) {
    const dx = person.targetX - person.x;
    const dy = person.targetY - person.y;

    const distance = Math.hypot(dx, dy);

    if (distance < 0.025) return;

    const personalityBonus = person.personality === "Explorador"
        ? 1.15
        : 1;

    const speed = CONFIG.inhabitants.movementSpeed * personalityBonus;

    person.x += (dx / distance) * speed;
    person.y += (dy / distance) * speed;

    person.x = Math.max(0.5, Math.min(simulation.width - 0.5, person.x));
    person.y = Math.max(0.5, Math.min(simulation.height - 0.5, person.y));
}

export function depositResources(simulation, person) {
    simulation.wood += person.inventory.wood;
    simulation.food += person.inventory.food;
    simulation.stone += person.inventory.stone;

    person.inventory.wood = 0;
    person.inventory.food = 0;
    person.inventory.stone = 0;

    person.action = "Armazenando recursos";
    person.actionTimer = 1;
}
