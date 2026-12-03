
export function drawInhabitants(renderer, layout, interpolation = 0) {
    const { tileSize, offsetX, offsetY } = layout;
    const ctx = renderer.ctx;

    const factionById = new Map();

    for (const faction of renderer.simulation.factions) {
        factionById.set(faction.id, faction);
    }

    for (const person of renderer.simulation.population) {
        const alpha = Math.max(0, Math.min(1, interpolation));

        const renderX =
            person.prevX + (person.x - person.prevX) * alpha;

        const renderY =
            person.prevY + (person.y - person.prevY) * alpha;

        const x = offsetX + renderX * tileSize;
        const y = offsetY + renderY * tileSize;

        const radius = Math.max(4, tileSize * 0.32);

        const faction = factionById.get(person.factionId);

        ctx.save();

        // Sombra no chão.
        ctx.fillStyle = "#00000055";
        ctx.beginPath();

        ctx.ellipse(
            x,
            y + radius * 1.05,
            radius * 1.05,
            radius * 0.38,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        // Identificação visual da facção.
        if (faction) {
            ctx.strokeStyle = faction.color;
            ctx.lineWidth = Math.max(2, tileSize * 0.09);

            ctx.beginPath();
            ctx.arc(
                x,
                y + radius * 0.35,
                radius * 1.15,
                0,
                Math.PI * 2
            );
            ctx.stroke();
        }

        // Cabeça.
        ctx.fillStyle = "#e4c29a";
        ctx.beginPath();

        ctx.arc(
            x,
            y - radius * 0.55,
            radius * 0.62,
            0,
            Math.PI * 2
        );

        ctx.fill();

        // Corpo.
        let bodyColor = "#4779b6";

        if (person.personality === "Explorador") {
            bodyColor = "#e6bd5d";
        } else if (person.personality === "Cooperativo") {
            bodyColor = "#72b6cf";
        } else if (person.personality === "Ambicioso") {
            bodyColor = "#c37fce";
        }

        ctx.fillStyle = bodyColor;
        ctx.beginPath();

        ctx.ellipse(
            x,
            y + radius * 0.52,
            radius * 0.72,
            radius * 0.95,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        // Pernas.
        ctx.fillStyle = "#403a32";
        ctx.beginPath();

        ctx.arc(
            x - radius * 0.35,
            y + radius * 1.25,
            radius * 0.20,
            0,
            Math.PI * 2
        );

        ctx.arc(
            x + radius * 0.35,
            y + radius * 1.25,
            radius * 0.20,
            0,
            Math.PI * 2
        );

        ctx.fill();

        // Pequeno indicador de grupo.
        if (faction && tileSize >= 10) {
            ctx.fillStyle = faction.color;
            ctx.beginPath();
            ctx.arc(
                x + radius * 0.72,
                y - radius * 0.75,
                Math.max(2, tileSize * 0.10),
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        // Nome do habitante.
        if (tileSize >= 13) {
            ctx.fillStyle = "#ffffff";
            ctx.font = `bold ${Math.max(9, tileSize * 0.38)}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";

            ctx.shadowColor = "#000000";
            ctx.shadowBlur = 3;

            ctx.fillText(
                person.name.split(" ")[0],
                x,
                y - radius * 1.35
            );
        }

        ctx.restore();
    }
}
