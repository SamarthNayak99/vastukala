// The building, asset and element identify an existing reviewed hotspot.
// The remaining fields describe visible clues in that particular photograph.
const selections = [
 ['virupaksha-temple-hampi', 'virupaksha-temple-hampi-detail', 'Gopuram', 'Tiered tower', 'Gateway', 'Look for stacked tiers above the entrance.'],
 ['vitthala-temple-hampi', 'hampi-exterior', 'Stone chariot shrine', 'Wheeled form', 'Courtyard', 'Look for carved wheels beneath the stone structure.'],
 ['vitthala-temple-hampi', 'hampi-exterior', 'Mandapa', 'Row of pillars', 'Courtyard', 'Look for repeated stone supports along the court.'],
 ['hazara-rama-temple-hampi', 'hazara-rama-temple-hampi-detail', 'Sculptural relief', 'Carved bands', 'Exterior wall', 'Look for rows of figures projecting from the wall.'],
 ['lotus-mahal-hampi', 'lotus-mahal-hampi-detail', 'Arch', 'Curved opening', 'Entrance', 'Look for the repeated curved outlines of the openings.'],
 ['elephant-stables-hampi', 'elephant-stables-hampi-detail', 'Dome', 'Rounded roof', 'Roofline', 'Look above the tall openings for a curved roof.'],
 ['chennakeshava-temple-belur', 'belur-exterior', 'Sculptural frieze', 'Carved bands', 'Exterior wall', 'Look for horizontal carving bands low on the wall.'],
 ['chennakeshava-temple-belur', 'belur-exterior', 'Circumambulatory platform', 'Raised ledge', 'Temple base', 'Look for a projecting ledge that follows the outline of the temple.'],
 ['hoysaleswara-temple-halebidu', 'hoysaleswara-temple-halebidu-overview', 'Sculptural frieze', 'Carved bands', 'Exterior wall', 'Look for stacked horizontal bands of carving on the outer walls.'],
 ['hoysaleswara-temple-halebidu', 'hoysaleswara-temple-halebidu-overview', 'Circumambulatory platform', 'Raised ledge', 'Temple base', 'Look for the raised surface tracing the turns of the temple wall.']
];

export default selections.map(([building, asset, element, form, placement, clue]) => ({
 building, asset, element, form, placement, clue
}));
