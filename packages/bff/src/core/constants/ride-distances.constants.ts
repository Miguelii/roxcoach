export const RIDE_DISTANCE_CATALOG_VERSION = 1

// The bike legs of a sprint, an Olympic and a 70.3 triathlon, with 60 km as a step between them.
export const RIDE_DISTANCES = [
    { id: '20k', label: '20K', distanceM: 20000 },
    { id: '40k', label: '40K', distanceM: 40000 },
    { id: '60k', label: '60K', distanceM: 60000 },
    { id: '90k', label: '90K', distanceM: 90000 },
] as const

export type RideDistanceId = (typeof RIDE_DISTANCES)[number]['id']
