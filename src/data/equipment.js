export const KITCHEN_EQUIPMENT = [
  {
    id: 'large-pot',
    label: '6-qt Pot',
    detail: 'Soups, stews, grains, pasta, and stovetop braises',
    defaultOwned: true,
  },
  {
    id: 'nonstick-skillet',
    label: '12" Non-Stick Skillet',
    detail: 'Searing proteins, stir-fries, shakshuka, and one-pan meals',
    defaultOwned: true,
  },
  {
    id: 'oven',
    label: 'Oven',
    detail: 'Roasting trays, baked dishes, and sheet-pan dinners',
    defaultOwned: true,
  },
  {
    id: 'immersion-blender',
    label: 'Immersion Blender',
    detail: 'Blending soups, cottage-cheese sauces, and smoothies right in the pot/cup',
    defaultOwned: true,
  },
  {
    id: 'dutch-oven',
    label: 'Oven-Safe Dutch Oven',
    detail: 'Heavy lidded pot for searing then transferring straight into the oven',
    defaultOwned: false,
  },
  {
    id: 'cast-iron',
    label: 'Cast-Iron / Oven-Safe Skillet',
    detail: 'High-heat searing and stove-to-oven skillet finishes',
    defaultOwned: false,
  },
  {
    id: 'stand-blender',
    label: 'Stand Blender / Food Processor',
    detail: 'Smooth thick curry pastes, nut sauces, and frozen blends',
    defaultOwned: false,
  },
  {
    id: 'slow-cooker',
    label: 'Slow Cooker / Instant Pot',
    detail: 'Hands-off all-day chilis and stews',
    defaultOwned: false,
  },
  {
    id: 'air-fryer',
    label: 'Air Fryer',
    detail: 'Fast, ultra-crispy tofu, chickpeas, and roasted vegetables',
    defaultOwned: false,
  },
];

export const DEFAULT_OWNED_EQUIPMENT = KITCHEN_EQUIPMENT.filter((e) => e.defaultOwned).map(
  (e) => e.id
);

export const EQUIPMENT_MAP = Object.fromEntries(KITCHEN_EQUIPMENT.map((e) => [e.id, e]));

/**
 * Returns the list of required equipment IDs missing from the user's owned list.
 */
export function getMissingEquipment(recipe, ownedEquipment = DEFAULT_OWNED_EQUIPMENT) {
  const required = recipe?.equipment || [];
  if (required.length === 0) return [];
  const ownedSet = new Set(ownedEquipment);
  return required.filter((id) => !ownedSet.has(id));
}
