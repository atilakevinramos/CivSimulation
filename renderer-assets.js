
const ASSET_BASE = "./assets/tilesets/StarterVillage/16x16/";

const SPRITE_PATHS = {
    ground: `${ASSET_BASE}tilesets/ground_tileset.png`,

    treeOak: `${ASSET_BASE}nature/tree_oak.png`,
    treeOakSmall: `${ASSET_BASE}nature/tree_oak_small.png`,
    treePine: `${ASSET_BASE}nature/tree_pine.png`,
    treeApple: `${ASSET_BASE}nature/tree_apple.png`,
    treeAutumn: `${ASSET_BASE}nature/tree_round_autumn.png`,

    bushGreen: `${ASSET_BASE}nature/bush_green.png`,
    bushBerries: `${ASSET_BASE}nature/bush_berries.png`,
    bushFlowers: `${ASSET_BASE}nature/bush_flowers_yellow.png`,

    rockLarge: `${ASSET_BASE}nature/rock_large.png`,
    rockMedium: `${ASSET_BASE}nature/rock_medium.png`,
    rockSmall: `${ASSET_BASE}nature/rock_small.png`,
    rockMossy: `${ASSET_BASE}nature/rock_mossy.png`,

    stump: `${ASSET_BASE}nature/stump.png`,

    houseRed: `${ASSET_BASE}buildings/house_small_red.png`,
    houseBlue: `${ASSET_BASE}buildings/house_small_blue.png`,
    houseGreen: `${ASSET_BASE}buildings/house_small_green.png`,
    houseLargeRed: `${ASSET_BASE}buildings/house_large_red.png`,
    houseLargeBlue: `${ASSET_BASE}buildings/house_large_blue.png`,
    well: `${ASSET_BASE}buildings/well.png`,

    crate: `${ASSET_BASE}props/crate.png`,
    grainSack: `${ASSET_BASE}props/sack_grain.png`,
    barrel: `${ASSET_BASE}props/barrel.png`,

    villagerDown: `${ASSET_BASE}characters/villager/villager_idle_down.png`,
    villagerUp: `${ASSET_BASE}characters/villager/villager_idle_up.png`,
    villagerLeft: `${ASSET_BASE}characters/villager/villager_idle_left.png`,
    villagerRight: `${ASSET_BASE}characters/villager/villager_idle_right.png`,

    farmerDown: `${ASSET_BASE}characters/farmer/farmer_idle_down.png`,
    farmerUp: `${ASSET_BASE}characters/farmer/farmer_idle_up.png`,
    farmerLeft: `${ASSET_BASE}characters/farmer/farmer_idle_left.png`,
    farmerRight: `${ASSET_BASE}characters/farmer/farmer_idle_right.png`,

    childDown: `${ASSET_BASE}characters/child/child_idle_down.png`,
    childUp: `${ASSET_BASE}characters/child/child_idle_up.png`,
    childLeft: `${ASSET_BASE}characters/child/child_idle_left.png`,
    childRight: `${ASSET_BASE}characters/child/child_idle_right.png`,

    elderDown: `${ASSET_BASE}characters/elder/elder_idle_down.png`,
    elderUp: `${ASSET_BASE}characters/elder/elder_idle_up.png`,
    elderLeft: `${ASSET_BASE}characters/elder/elder_idle_left.png`,
    elderRight: `${ASSET_BASE}characters/elder/elder_idle_right.png`
};

const loadedSprites = {};

function loadImage(name, path) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
            loadedSprites[name] = image;
            resolve(image);
        };

        image.onerror = () => {
            console.warn(`Não foi possível carregar o asset: ${path}`);
            reject(new Error(`Falha ao carregar ${path}`));
        };

        image.src = path;
    });
}

export const assetsReady = Promise.allSettled(
    Object.entries(SPRITE_PATHS).map(([name, path]) =>
        loadImage(name, path)
    )
);

export function getSprite(name) {
    const image = loadedSprites[name];

    if (!image || !image.complete || !image.naturalWidth) {
        return null;
    }

    return image;
}
