import { WORLD_SIZES } from "./data.js";

import {
    ensureFactionEconomy,
    getFoodStorageCapacity
} from "./simulation-economy.js";

export function generateFinalReport(simulation) {
    const map = WORLD_SIZES.find(
        item => item.id === simulation.settings.mapSize
    ) || WORLD_SIZES[0];

    const difficultyNames = {
        easy: "Fácil",
        normal: "Normal",
        hard: "Difícil"
    };

    const reproductionNames = {
        low: "Baixa",
        normal: "Normal",
        high: "Alta"
    };

    const resourceNames = {
        scarce: "Escassos",
        normal: "Normais",
        abundant: "Abundantes"
    };

    const genderNames = {
        balanced: "Equilibrada",
        moreWomen: "Mais mulheres",
        moreMen: "Mais homens"
    };

    const disasterNames = {
        off: "Desativadas",
        normal: "Normais",
        frequent: "Frequentes"
    };

    const livingIds = new Set(
        simulation.population.map(person => person.id)
    );

    const activeOrganizations = simulation.factions
        .map(faction => ({
            ...faction,
            members: faction.members.filter(id => livingIds.has(id))
        }))
        .filter(faction => faction.members.length > 0);

    const activeGroups = activeOrganizations.filter(
        faction => faction.type === "Grupo"
    );

    const activeFactions = activeOrganizations.filter(
        faction => faction.type === "Facção"
    );

    const factionById = new Map(
        simulation.factions.map(faction => [
            faction.id,
            faction
        ])
    );

    let factionPopulation = 0;
    let groupPopulation = 0;
    let unaffiliatedPopulation = 0;

    for (const person of simulation.population) {
        const organization = factionById.get(person.factionId);

        if (!organization) {
            unaffiliatedPopulation++;
        } else if (organization.type === "Facção") {
            factionPopulation++;
        } else {
            groupPopulation++;
        }
    }

    const communityEconomyPopulation =
        groupPopulation + unaffiliatedPopulation;

    const organizationLines = activeOrganizations.length > 0
        ? activeOrganizations.map(faction => {
            const warehouses = simulation.warehouses.filter(
                warehouse => warehouse.factionId === faction.id
            ).length;

            const lines = [
                `- ${faction.name} | ${faction.type}`,
                `  Integrantes: ${faction.members.length}`,
                `  Criada no ano: ${faction.createdYear}`
            ];

            if (faction.type === "Facção") {
                const economy = ensureFactionEconomy(faction);

                const storageCapacity = getFoodStorageCapacity(
                    simulation,
                    faction.id
                );

                lines.push(
                    `  Comida: ${Math.floor(economy.food)}`,
                    `  Madeira: ${Math.floor(economy.wood)}`,
                    `  Pedra: ${Math.floor(economy.stone)}`,
                    `  Capacidade de armazenamento de comida: ${storageCapacity}`,
                    `  Armazéns próprios: ${warehouses}`
                );
            } else {
                lines.push(
                    "  Economia: utiliza o estoque comunitário.",
                    "  Capacidade de armazenamento: compartilhada com a comunidade."
                );
            }

            return lines.join("\n");
        })
        : ["Nenhum grupo ou facção permaneceu ativo no final."];

    const populationChange =
        simulation.population.length - simulation.initialPopulationCount;

    const foodStats = simulation.foodStats || {};
    const professionTicks = foodStats.professionTicks || {};

    const carriedFood = simulation.population.reduce(
        (total, person) =>
            total + (person.alive ? person.inventory.food : 0),
        0
    );

    const totalFoodCollectedFromBushes =
        foodStats.totalFoodCollectedFromBushes ?? 0;

    const totalFoodProducedByFarms =
        foodStats.totalFoodProducedByFarms ?? 0;

    const totalFoodConsumed =
        foodStats.totalFoodConsumed ?? 0;

    const totalFoodWithdrawnFromStorage =
        foodStats.totalFoodWithdrawnFromStorage ?? 0;

    const totalFoodDeposited =
        foodStats.totalFoodDeposited ?? 0;

    const totalFoodProduced =
        totalFoodCollectedFromBushes + totalFoodProducedByFarms;

    const foodProductionBalance =
        totalFoodProduced - totalFoodConsumed;

    const hungerEpisodes =
        foodStats.hungerEpisodes ?? 0;

    const hungerPersonTicks =
        foodStats.hungerPersonTicks ?? 0;

    const criticalHungerPersonTicks =
        foodStats.criticalHungerPersonTicks ?? 0;

    const foodCrisisTicks =
        foodStats.foodCrisisTicks ?? 0;

    const firstFoodCrisisYear =
        foodStats.firstFoodCrisisYear;

    const firstFoodCrisisPopulation =
        foodStats.firstFoodCrisisPopulation;

    const firstFoodCrisisTick =
        foodStats.firstFoodCrisisTick;

    const firstFoodCrisisDescription =
        firstFoodCrisisYear === null || firstFoodCrisisYear === undefined
            ? "Nenhuma crise alimentar registrada."
            : `Ano ${firstFoodCrisisYear}, com ${firstFoodCrisisPopulation} habitante(s), no tick ${firstFoodCrisisTick}.`;

    const totalFactionFood = activeFactions.reduce(
        (total, faction) =>
            total + (faction.economy?.food || 0),
        0
    );

    const totalFactionWood = activeFactions.reduce(
        (total, faction) =>
            total + (faction.economy?.wood || 0),
        0
    );

    const totalFactionStone = activeFactions.reduce(
        (total, faction) =>
            total + (faction.economy?.stone || 0),
        0
    );

    const communityStorageCapacity = getFoodStorageCapacity(
        simulation,
        null
    );

    const communityWarehouseCount = simulation.warehouses.filter(
        warehouse => warehouse.factionId === null ||
            warehouse.factionId === undefined
    ).length;

    const disasterStats = simulation.disasterStats || {};

    const disasterLines = simulation.disasterHistory.length > 0
        ? simulation.disasterHistory.map((disaster, index) => {
            return [
                `${index + 1}. ${disaster.typeName} — Ano ${disaster.year}`,
                `   Local aproximado no mapa: X ${disaster.x.toFixed(1)}, Y ${disaster.y.toFixed(1)}`,
                `   Habitantes mortos: ${disaster.peopleKilled}`,
                `   Habitantes feridos: ${disaster.peopleInjured}`,
                `   Casas destruídas: ${disaster.housesDestroyed}`,
                `   Armazéns destruídos: ${disaster.warehousesDestroyed}`,
                `   Plantações destruídas: ${disaster.farmsDestroyed}`,
                `   Cidades destruídas: ${disaster.citiesDestroyed}`,
                `   Recursos naturais destruídos: ${disaster.resourcesDestroyed}`
            ].join("\n");
        })
        : ["Nenhuma catástrofe ocorreu durante a simulação."];

    const destroyedCities = simulation.cities.filter(
        city => city.destroyed
    ).length;

    return [
        "========== RELATÓRIO FINAL DA CIVILIZAÇÃO ==========",
        "",
        "RESULTADO",
        `Ano em que terminou: ${simulation.year}`,
        `Motivo do encerramento: ${simulation.endMessage || "Não informado"}`,
        "",
        "CONFIGURAÇÕES INICIAIS",
        `Tamanho do mapa: ${map.label} (${simulation.width} x ${simulation.height})`,
        `População inicial: ${simulation.initialPopulationCount}`,
        `Limite populacional: ${simulation.settings.maximumPopulation}`,
        `Limite de facções: ${simulation.settings.maximumFactions}`,
        `Proporção de gênero: ${genderNames[simulation.settings.genderRatio] || simulation.settings.genderRatio}`,
        `Dificuldade: ${difficultyNames[simulation.settings.difficulty] || simulation.settings.difficulty}`,
        `Reprodução: ${reproductionNames[simulation.settings.reproduction] || simulation.settings.reproduction}`,
        `Recursos gerais: ${resourceNames[simulation.settings.resources] || simulation.settings.resources}`,
        `Fontes de água: ${simulation.settings.waterSources}`,
        `Escassez de madeira: ${simulation.settings.woodScarcity}%`,
        `Escassez de pedra: ${simulation.settings.stoneScarcity}%`,
        `Catástrofes naturais: ${disasterNames[simulation.settings.disasters] || simulation.settings.disasters}`,
        "",
        "POPULAÇÃO",
        `População final: ${simulation.population.length}`,
        `População máxima alcançada: ${simulation.maximumPopulation}`,
        `Variação em relação ao início: ${populationChange >= 0 ? "+" : ""}${populationChange}`,
        `Nascimentos: ${simulation.totalBirths}`,
        `Mortes: ${simulation.totalDeaths}`,
        "",
        "CAUSAS DAS MORTES",
        `Velhice: ${simulation.deathCauses.oldAge}`,
        `Fome: ${simulation.deathCauses.hunger}`,
        `Sede/desidratação: ${simulation.deathCauses.thirst}`,
        `Exaustão: ${simulation.deathCauses.exhaustion}`,
        `Outros problemas de saúde: ${simulation.deathCauses.health}`,
        `Catástrofes naturais: ${simulation.deathCauses.disaster || 0}`,
        "",
        "GRUPOS E FACÇÕES",
        `Grupos criados: ${simulation.totalGroupsCreated}`,
        `Facções criadas diretamente: ${simulation.totalFactionsCreated}`,
        `Grupos que se tornaram facções: ${simulation.groupsPromotedToFaction}`,
        `Grupos ativos no final: ${activeGroups.length}`,
        `Facções ativas no final: ${activeFactions.length}`,
        `Limite configurado de facções: ${simulation.settings.maximumFactions}`,
        `Habitantes em facções: ${factionPopulation}`,
        `Habitantes em grupos: ${groupPopulation}`,
        `Habitantes sem organização: ${unaffiliatedPopulation}`,
        `Habitantes que utilizam o estoque comunitário: ${communityEconomyPopulation}`,
        ...organizationLines,
        "",
        "ECONOMIA INDEPENDENTE",
        `Organizações ativas: ${activeOrganizations.length}`,
        `Comida guardada pelas facções: ${Math.floor(totalFactionFood)}`,
        `Madeira guardada pelas facções: ${Math.floor(totalFactionWood)}`,
        `Pedra guardada pelas facções: ${Math.floor(totalFactionStone)}`,
        "",
        "DIAGNÓSTICO ECONÔMICO E ALIMENTAR",
        `Alimentos coletados nos arbustos: ${totalFoodCollectedFromBushes}`,
        `Alimentos produzidos pela agricultura: ${totalFoodProducedByFarms}`,
        `Total de alimentos produzidos: ${totalFoodProduced}`,
        `Alimentos consumidos pelos habitantes: ${totalFoodConsumed}`,
        `Saldo de produção menos consumo: ${foodProductionBalance >= 0 ? "+" : ""}${foodProductionBalance}`,
        `Alimentos retirados dos estoques: ${totalFoodWithdrawnFromStorage}`,
        `Alimentos entregues aos estoques: ${totalFoodDeposited}`,
        `Alimentos carregados pelos habitantes no final: ${carriedFood}`,
        `Episódios de fome iniciados: ${hungerEpisodes}`,
        `Tempo acumulado em situação de fome (habitante/ticks): ${hungerPersonTicks}`,
        `Tempo acumulado em fome crítica (habitante/ticks): ${criticalHungerPersonTicks}`,
        `Ticks em situação de crise alimentar: ${foodCrisisTicks}`,
        `Primeira crise alimentar: ${firstFoodCrisisDescription}`,
        "",
        "TRABALHO REALIZADO POR PROFISSÃO",
        `Agricultor (habitante/ticks): ${professionTicks.farmer ?? 0}`,
        `Coletor de alimentos (habitante/ticks): ${professionTicks.foodCollector ?? 0}`,
        `Lenhador (habitante/ticks): ${professionTicks.lumberjack ?? 0}`,
        `Minerador (habitante/ticks): ${professionTicks.miner ?? 0}`,
        `Sem profissão definida (habitante/ticks): ${professionTicks.unassigned ?? 0}`,
        "",
        "ESTOQUE COMUNITÁRIO",
        `Comida armazenada: ${Math.floor(simulation.food)}`,
        `Madeira armazenada: ${Math.floor(simulation.wood)}`,
        `Pedra armazenada: ${Math.floor(simulation.stone)}`,
        `Habitantes que utilizam esse estoque: ${communityEconomyPopulation}`,
        "",
        "RECURSOS E CONSTRUÇÕES NO FINAL",
        `Capacidade de armazenamento comunitário de comida: ${communityStorageCapacity}`,
        `Armazéns comunitários: ${communityWarehouseCount}`,
        `Total de armazéns construídos e ainda existentes: ${simulation.warehouses.length}`,
        `Árvores frutíferas plantadas: ${simulation.totalFruitTreesPlanted}`,
        `Árvores frutíferas existentes: ${simulation.fruitPlants.filter(item => item.alive).length}`,
        `Colheitas realizadas: ${simulation.totalFruitHarvested}`,
        `Agricultores no final: ${simulation.population.filter(person => person.profession === "Agricultor").length}`,
        `Casas existentes: ${simulation.houses.length}`,
        `Cidades destruídas: ${destroyedCities}`,
        `Árvores existentes: ${simulation.trees.filter(item => item.alive).length}`,
        `Arbustos existentes: ${simulation.bushes.filter(item => item.alive).length}`,
        `Rochas existentes: ${simulation.stones.filter(item => item.alive).length}`,
        "",
        "========== HISTÓRICO DE CATÁSTROFES ==========",
        `Total de catástrofes: ${disasterStats.total || 0}`,
        `Enchentes: ${disasterStats.floods || 0}`,
        `Meteoros: ${disasterStats.meteors || 0}`,
        `Habitantes mortos por catástrofes: ${disasterStats.peopleKilled || 0}`,
        `Habitantes feridos por catástrofes: ${disasterStats.peopleInjured || 0}`,
        `Casas destruídas: ${disasterStats.housesDestroyed || 0}`,
        `Armazéns destruídos: ${disasterStats.warehousesDestroyed || 0}`,
        `Plantações destruídas: ${disasterStats.farmsDestroyed || 0}`,
        `Cidades destruídas: ${disasterStats.citiesDestroyed || 0}`,
        `Recursos naturais destruídos: ${disasterStats.resourcesDestroyed || 0}`,
        "",
        ...disasterLines,
        "",
        "===================================================="
    ].join("\n");
}