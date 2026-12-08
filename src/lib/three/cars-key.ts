/** Share of free speed a street is moving at. Kept apart from cars.ts so the panel can name the colours without loading three.js. */
export const FLOW = [[0, "#8f1d2c", "Crawling"], [0.25, "#dd4f38", "Slow"], [0.5, "#f0b23e", "Moving"], [0.75, "#3f9d5d", "Free"]] as const;
