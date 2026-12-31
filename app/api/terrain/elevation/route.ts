import { NextRequest } from 'next/server';

const GRID_SIZE = 20;
const POINTS_PER_REQUEST = 100;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const coordinates = body?.coordinates;

    if (
      !Array.isArray(coordinates) ||
      coordinates.length < 3 ||
      coordinates.some(
        (coord) =>
          !coord ||
          typeof coord.lat !== 'number' ||
          typeof coord.lng !== 'number' ||
          !Number.isFinite(coord.lat) ||
          !Number.isFinite(coord.lng)
      )
    ) {
      return Response.json({ error: 'Invalid coordinates' }, { status: 400 });
    }

    let north = -Infinity;
    let south = Infinity;
    let east = -Infinity;
    let west = Infinity;
    for (const coord of coordinates) {
      north = Math.max(north, coord.lat);
      south = Math.min(south, coord.lat);
      east = Math.max(east, coord.lng);
      west = Math.min(west, coord.lng);
    }

    const latRange = north - south;
    const lngRange = east - west;

    const gridWidth = GRID_SIZE;
    const gridHeight = GRID_SIZE;
    const totalPoints = gridWidth * gridHeight;

    const latStep = latRange > 0 ? latRange / (gridHeight - 1) : 0;
    const lngStep = lngRange > 0 ? lngRange / (gridWidth - 1) : 0;

    const allPoints: { lat: number; lng: number; idx: number }[] = [];
    for (let y = 0; y < gridHeight; y++) {
      for (let x = 0; x < gridWidth; x++) {
        allPoints.push({
          lat: south + y * latStep,
          lng: west + x * lngStep,
          idx: y * gridWidth + x,
        });
      }
    }

    const chunks: typeof allPoints[] = [];
    for (let i = 0; i < allPoints.length; i += POINTS_PER_REQUEST) {
      chunks.push(allPoints.slice(i, i + POINTS_PER_REQUEST));
    }

    const elevations = new Array<number>(totalPoints).fill(0);

    const results = await Promise.all(
      chunks.map(async (chunk) => {
        try {
          const lats = chunk.map((p) => p.lat.toFixed(6)).join(',');
          const lngs = chunk.map((p) => p.lng.toFixed(6)).join(',');
          const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`;

          const res = await fetch(url, {
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) {
            console.error('Open-Meteo elevation error:', res.status);
            return { chunk, elevations: chunk.map(() => 0) };
          }

          const data = await res.json();
          const chunkElev = Array.isArray(data?.elevation)
            ? (data.elevation as number[])
            : chunk.map(() => 0);
          return { chunk, elevations: chunkElev };
        } catch (err) {
          console.error('Open-Meteo elevation chunk failed:', err);
          return { chunk, elevations: chunk.map(() => 0) };
        }
      })
    );

    for (const { chunk, elevations: chunkElevations } of results) {
      chunk.forEach((point, i) => {
        const val = chunkElevations[i];
        elevations[point.idx] = typeof val === 'number' && Number.isFinite(val) ? val : 0;
      });
    }

    return Response.json({
      elevation: elevations,
      gridWidth,
      gridHeight,
      bounds: { north, south, east, west },
    });
  } catch (error) {
    console.error('Elevation API error:', error);
    return Response.json(
      { error: 'Failed to fetch elevation data' },
      { status: 500 }
    );
  }
}
