
import { CONFIG } from "./data.js";

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

/*
 * DISTRIBUIÇÃO DINÂMICA DE TRABALHO
 *
 * Os habitantes mudam de profissão conforme:
 * - Quantidade de comida disponível.
 * - Tamanho da população.
 * - Necessidades de madeira e pedra.
 *
 * As profissões não são permanentes.
 */
function updateWorkforce(simulation) {
    const living = simulation.population.filter(person => person.alive);

    if (living.length === 0) return;

    const populationChanged =
        simulation.lastWorkforcePopulation !== living.length;

    const updateIntervalPassed =
        simulation.tick - (simulation.lastWorkforceUpdate ?? -Infinity) >= 30;

    if (!populationChanged && !updateIntervalPassed) {
        return;
    }

    simulation.lastWorkforceUpdate = simulation.tick;
    simulation.lastWorkforcePopulation = living.length;

    // A comunidade tenta manter quatro unidades de comida por habitante.
    simulation.foodReserveTarget = living.length * 4;

    const foodPerPerson = simulation.food / living.length;

    let foodShare;
    let woodShare;

    // Quanto menor o estoque, mais trabalhadores buscam alimentos.
    if (foodPerPerson < 0.75) {
        foodShare = 0.80;
        woodShare = 0.10;
    } else if (foodPerPerson < 1.5) {
        foodShare = 0.70;
        woodShare = 0.15;
    } else if (foodPerPerson < 3) {
        foodShare = 0.60;
        woodShare = 0.20;
    } else if (foodPerPerson < 5) {
        foodShare = 0.50;
        woodShare = 0.25;
    } else if (foodPerPerson < 8) {
        foodShare = 0.35;
        woodShare = 0.35;
    } else {
        foodShare = 0.25;
        woodShare = 0.40;
    }

    const workers = shuffle(living);

    const foodWorkers = Math.min(
        workers.length,
        Math.max(1, Math.round(workers.length * foodShare))
    );

    const woodWorkers = Math.min(
        workers.length - foodWorkers,
        Math.round(workers.length * woodShare)
    );

    workers.forEach((person, index) => {
        if (index < foodWorkers) {
            person.profession = "Coletor de alimentos";
        } else if (index < foodWorkers + woodWorkers) {
            person.profession = "Lenhador";
        } else {
            person.profession = "Minerador";
        }
    });
}

/*
 * NECESSIDADES INDIVIDUAIS
 */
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

/*
 * DECISÕES DOS HABITANTES
 */
export function makeDecision(simulation, person) {
    updateWorkforce(simulation);

    // A sede continua sendo uma necessidade prioritária.
    if (person.thirst >= 35) {
        simulation.findWater(person);
        return;
    }

    // O próprio habitante tenta se alimentar antes de trabalhar.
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

        // Se não existe comida armazenada, procura alimentos no mapa.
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

    // Recursos carregados são levados ao estoque comunitário.
    if (
        person.inventory.wood >= 3 ||
        person.inventory.stone >= 3 ||
        person.inventory.food >= 3
    ) {
        simulation.depositResources(person);
        return;
    }

    const population = simulation.population.filter(
        inhabitant => inhabitant.alive
    ).length;

    const foodReserveTarget = population * 4;
    const criticalFoodLevel = population * 0.75;

    /*
     * CRISE ALIMENTAR
     *
     * Quando o estoque fica extremamente baixo,
     * todos os trabalhadores disponíveis priorizam comida.
     */
    if (simulation.food < criticalFoodLevel) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Buscando alimentos urgentemente"
        );

        return;
    }

    /*
     * RESERVA DE SOBREVIVÊNCIA
     *
     * Os coletores continuam buscando comida enquanto
     * o estoque não atingir a reserva da comunidade.
     */
    if (
        person.profession === "Coletor de alimentos" &&
        simulation.food < foodReserveTarget
    ) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );

        return;
    }

    /*
     * ESPECIALIZAÇÃO: LENHADORES
     */
    if (
        person.profession === "Lenhador" &&
        simulation.wood < population * 5
    ) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );

        return;
    }

    /*
     * ESPECIALIZAÇÃO: MINERADORES
     */
    if (
        person.profession === "Minerador" &&
        simulation.stone < population * 4
    ) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );

        return;
    }

    /*
     * QUANDO A RESERVA DE COMIDA ESTÁ COMPLETA
     *
     * Os coletores podem ajudar a comunidade com outros recursos.
     */
    if (person.profession === "Coletor de alimentos") {
        if (simulation.wood < population * 5) {
            simulation.findResource(
                person,
                simulation.trees,
                "wood",
                "Ajudando na coleta de madeira"
            );
            return;
        }

        if (simulation.stone < population * 4) {
            simulation.findResource(
                person,
                simulation.stones,
                "stone",
                "Ajudando na coleta de pedras"
            );
            return;
        }
    }

    /*
     * PLANO ALTERNATIVO
     *
     * Caso o estoque de determinado recurso já esteja
     * suficientemente abastecido, o habitante ajuda em outra tarefa.
     */
    if (simulation.food < foodReserveTarget) {
        simulation.findResource(
            person,
            simulation.bushes,
            "food",
            "Coletando alimentos"
        );
        return;
    }

    if (simulation.wood < population * 5) {
        simulation.findResource(
            person,
            simulation.trees,
            "wood",
            "Coletando madeira"
        );
        return;
    }

    if (simulation.stone < population * 4) {
        simulation.findResource(
            person,
            simulation.stones,
            "stone",
            "Coletando pedras"
        );
        return;
    }

    // Se os estoques estão abastecidos, o habitante explora o mundo.
    person.action = "Explorando";
    person.targetX = random(1, simulation.width - 1);
    person.targetY = random(1, simulation.height - 1);
    person.actionTimer = 2;
}

/*
 * BUSCA DE ÁGUA
 */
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

/*
 * ALIMENTAÇÃO
 */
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

/*
 * COLETA DE RECURSOS
 */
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

/*
 * MOVIMENTAÇÃO
 */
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

/*
 * ARMAZENAMENTO COMUNITÁRIO
 */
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
