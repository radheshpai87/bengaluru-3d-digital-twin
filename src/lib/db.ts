import { Pool } from "pg";

export interface ParcelRecord {
  id: string;
  title: string;
  lat: number;
  lon: number;
  area_sqft: number;
  road_width_m: number;
  permissible_far: number;
  zoning_classification: string;
  lake_buffer_status: string;
  is_compliant: boolean;
  user_id?: string;
  created_at?: string;
}

export interface DueDiligenceRecord {
  id: string;
  parcel_id?: string;
  title: string;
  lat: number;
  lon: number;
  road_width_m: number;
  plot_depth_m: number;
  permissible_far: number;
  total_gfa_sqft: number;
  lake_buffer_violation: boolean;
  drain_buffer_violation: boolean;
  verdict: "COMPLIANT" | "NON_COMPLIANT" | "RESTRICTED";
  report_json?: Record<string, unknown>;
  created_at?: string;
}

export interface StrataPresetRecord {
  id: string;
  name: string;
  preset_mode: "7" | "14" | "27";
  stack_gap_m: number;
  active_layers: string[];
  created_at?: string;
}

// In-memory fallback mock repository to ensure 100% demo uptime and resilience
class InMemoryMockStore {
  parcels: Map<string, ParcelRecord> = new Map();
  diligenceRecords: Map<string, DueDiligenceRecord> = new Map();
  presets: Map<string, StrataPresetRecord> = new Map();

  constructor() {
    // Seed initial default Bengaluru sites
    this.saveParcel({
      id: "parcel-indiranagar-100ft",
      title: "Indiranagar 100ft Road Commercial Corridor",
      lat: 12.9719,
      lon: 77.6412,
      area_sqft: 2400,
      road_width_m: 30.5,
      permissible_far: 2.25,
      zoning_classification: "Commercial (C2)",
      lake_buffer_status: "CLEAR (>1.2km to Ulsoor Lake)",
      is_compliant: true,
      user_id: "demo_architect"
    });

    this.saveParcel({
      id: "parcel-bellandur-itpb",
      title: "Bellandur Outer Ring Road Tech Parcel",
      lat: 12.9304,
      lon: 77.6784,
      area_sqft: 4000,
      road_width_m: 45.0,
      permissible_far: 2.5,
      zoning_classification: "High Density IT Corridor (T)",
      lake_buffer_status: "WARNING: 82m to Bellandur Lake (Requires 75m NGT buffer clearance)",
      is_compliant: true,
      user_id: "demo_architect"
    });

    this.saveDueDiligence({
      id: "dd-bellandur-audit-001",
      parcel_id: "parcel-bellandur-itpb",
      title: "Bellandur Outer Ring Road Due Diligence Audit",
      lat: 12.9304,
      lon: 77.6784,
      road_width_m: 45.0,
      plot_depth_m: 40.0,
      permissible_far: 2.5,
      total_gfa_sqft: 10000,
      lake_buffer_violation: false,
      drain_buffer_violation: false,
      verdict: "COMPLIANT",
      report_json: {
        bbmpByeLawsVersion: "BBMP Building Bye-Laws 2020",
        masterPlan: "BDA Revised Master Plan 2031",
        lakeDistanceM: 82.4,
        lakeBufferReqM: 75.0,
        drainDistanceM: 52.0,
        drainBufferReqM: 25.0
      }
    });

    this.savePreset({
      id: "preset-swiss-14",
      name: "14-Strata Swiss Typography Architectural Stack",
      preset_mode: "14",
      stack_gap_m: 90,
      active_layers: [
        "basic", "building", "city_block", "building_use", "building_height",
        "building_floor", "floor_area", "green", "traffic", "contour_line",
        "business", "facility", "wind", "sunpath"
      ]
    });
  }

  saveParcel(p: ParcelRecord) {
    this.parcels.set(p.id, { ...p, created_at: p.created_at || new Date().toISOString() });
    return this.parcels.get(p.id)!;
  }
  getParcels() {
    return Array.from(this.parcels.values()).sort((a, b) =>
      (b.created_at || "").localeCompare(a.created_at || "")
    );
  }
  getParcel(id: string) {
    return this.parcels.get(id) || null;
  }

  saveDueDiligence(d: DueDiligenceRecord) {
    this.diligenceRecords.set(d.id, { ...d, created_at: d.created_at || new Date().toISOString() });
    return this.diligenceRecords.get(d.id)!;
  }
  getDueDiligenceRecords() {
    return Array.from(this.diligenceRecords.values()).sort((a, b) =>
      (b.created_at || "").localeCompare(a.created_at || "")
    );
  }

  savePreset(p: StrataPresetRecord) {
    this.presets.set(p.id, { ...p, created_at: p.created_at || new Date().toISOString() });
    return this.presets.get(p.id)!;
  }
  getPresets() {
    return Array.from(this.presets.values());
  }
}

const mockStore = new InMemoryMockStore();

// Create connection pool if DATABASE_URL or Postgres credentials exist
let pool: Pool | null = null;
let isRealPostgresConnected = false;

export function getDatabasePool(): Pool | null {
  if (pool) return pool;

  const connectionString =
    process.env.DATABASE_URL ||
    (process.env.PGHOST
      ? `postgresql://${process.env.PGUSER || "postgres"}:${process.env.PGPASSWORD || "postgres"}@${process.env.PGHOST}:${process.env.PGPORT || 5432}/${process.env.PGDATABASE || "naksha_3d"}`
      : null);

  if (connectionString) {
    try {
      pool = new Pool({
        connectionString,
        connectionTimeoutMillis: 2500,
        idleTimeoutMillis: 10000,
        max: 10,
        ssl: connectionString.includes("neon.tech") || connectionString.includes("sslmode=require")
          ? { rejectUnauthorized: false }
          : undefined
      });
      return pool;
    } catch {
      pool = null;
    }
  }

  return null;
}

/**
 * Initialize database schema DDL
 */
export async function initializeDatabaseSchema(): Promise<boolean> {
  const p = getDatabasePool();
  if (!p) {
    isRealPostgresConnected = false;
    return true; // Graceful mock fallback active
  }

  try {
    const client = await p.connect();
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS saved_parcels (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          lat DOUBLE PRECISION NOT NULL,
          lon DOUBLE PRECISION NOT NULL,
          area_sqft DOUBLE PRECISION NOT NULL,
          road_width_m DOUBLE PRECISION NOT NULL,
          permissible_far DOUBLE PRECISION NOT NULL,
          zoning_classification TEXT NOT NULL,
          lake_buffer_status TEXT NOT NULL,
          is_compliant BOOLEAN NOT NULL,
          user_id TEXT DEFAULT 'demo_architect',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS due_diligence_records (
          id TEXT PRIMARY KEY,
          parcel_id TEXT,
          title TEXT NOT NULL,
          lat DOUBLE PRECISION NOT NULL,
          lon DOUBLE PRECISION NOT NULL,
          road_width_m DOUBLE PRECISION NOT NULL,
          plot_depth_m DOUBLE PRECISION NOT NULL,
          permissible_far DOUBLE PRECISION NOT NULL,
          total_gfa_sqft DOUBLE PRECISION NOT NULL,
          lake_buffer_violation BOOLEAN NOT NULL,
          drain_buffer_violation BOOLEAN NOT NULL,
          verdict TEXT NOT NULL,
          report_json JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS strata_presets (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          preset_mode TEXT NOT NULL,
          stack_gap_m DOUBLE PRECISION NOT NULL,
          active_layers JSONB NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
      isRealPostgresConnected = true;
      return true;
    } finally {
      client.release();
    }
  } catch {
    isRealPostgresConnected = false;
    return false;
  }
}

/**
 * Get Database Connection Status for MVP Diagnostics
 */
export async function getDbHealth() {
  const p = getDatabasePool();
  if (!p) {
    return {
      connected: false,
      driver: "pg (PostgreSQL)",
      mode: "InMemory Resilient Fallback",
      status: "OPERATIONAL",
      counts: {
        parcels: mockStore.getParcels().length,
        dueDiligence: mockStore.getDueDiligenceRecords().length,
        presets: mockStore.getPresets().length
      },
      message: "Resilient PostgreSQL mock layer active. Set DATABASE_URL to connect to live PostgreSQL/Neon database."
    };
  }

  try {
    const client = await p.connect();
    try {
      const res = await client.query("SELECT version() as pg_version, current_database() as db_name;");
      const parcelCountRes = await client.query("SELECT count(*) as count FROM saved_parcels;");
      const ddCountRes = await client.query("SELECT count(*) as count FROM due_diligence_records;");
      return {
        connected: true,
        driver: "pg (PostgreSQL)",
        mode: "PostgreSQL Live Server",
        status: "OPERATIONAL",
        database: res.rows[0]?.db_name,
        version: res.rows[0]?.pg_version,
        counts: {
          parcels: parseInt(parcelCountRes.rows[0]?.count || "0", 10),
          dueDiligence: parseInt(ddCountRes.rows[0]?.count || "0", 10),
          presets: mockStore.getPresets().length
        },
        message: "Live PostgreSQL database pool connected and synchronized."
      };
    } finally {
      client.release();
    }
  } catch (err: unknown) {
    return {
      connected: false,
      driver: "pg (PostgreSQL)",
      mode: "InMemory Resilient Fallback (Connection Error)",
      status: "DEGRADED_OPERATIONAL",
      counts: {
        parcels: mockStore.getParcels().length,
        dueDiligence: mockStore.getDueDiligenceRecords().length,
        presets: mockStore.getPresets().length
      },
      message: `PostgreSQL connection attempt failed (${(err as Error).message}). Using in-memory fallback.`
    };
  }
}

/**
 * Parcel Database Operations
 */
export async function dbInsertParcel(parcel: ParcelRecord): Promise<ParcelRecord> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const query = `
          INSERT INTO saved_parcels (
            id, title, lat, lon, area_sqft, road_width_m, permissible_far,
            zoning_classification, lake_buffer_status, is_compliant, user_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            area_sqft = EXCLUDED.area_sqft,
            road_width_m = EXCLUDED.road_width_m,
            permissible_far = EXCLUDED.permissible_far,
            zoning_classification = EXCLUDED.zoning_classification,
            lake_buffer_status = EXCLUDED.lake_buffer_status,
            is_compliant = EXCLUDED.is_compliant
          RETURNING *;
        `;
        const res = await client.query(query, [
          parcel.id,
          parcel.title,
          parcel.lat,
          parcel.lon,
          parcel.area_sqft,
          parcel.road_width_m,
          parcel.permissible_far,
          parcel.zoning_classification,
          parcel.lake_buffer_status,
          parcel.is_compliant,
          parcel.user_id || "demo_architect"
        ]);
        return res.rows[0];
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.saveParcel(parcel);
}

export async function dbGetParcels(): Promise<ParcelRecord[]> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const res = await client.query("SELECT * FROM saved_parcels ORDER BY created_at DESC;");
        return res.rows;
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.getParcels();
}

/**
 * Due Diligence Record Database Operations
 */
export async function dbInsertDueDiligence(record: DueDiligenceRecord): Promise<DueDiligenceRecord> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const query = `
          INSERT INTO due_diligence_records (
            id, parcel_id, title, lat, lon, road_width_m, plot_depth_m,
            permissible_far, total_gfa_sqft, lake_buffer_violation,
            drain_buffer_violation, verdict, report_json
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            permissible_far = EXCLUDED.permissible_far,
            total_gfa_sqft = EXCLUDED.total_gfa_sqft,
            verdict = EXCLUDED.verdict,
            report_json = EXCLUDED.report_json
          RETURNING *;
        `;
        const res = await client.query(query, [
          record.id,
          record.parcel_id || null,
          record.title,
          record.lat,
          record.lon,
          record.road_width_m,
          record.plot_depth_m,
          record.permissible_far,
          record.total_gfa_sqft,
          record.lake_buffer_violation,
          record.drain_buffer_violation,
          record.verdict,
          JSON.stringify(record.report_json || {})
        ]);
        return res.rows[0];
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.saveDueDiligence(record);
}

export async function dbGetDueDiligenceRecords(): Promise<DueDiligenceRecord[]> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const res = await client.query("SELECT * FROM due_diligence_records ORDER BY created_at DESC;");
        return res.rows;
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.getDueDiligenceRecords();
}

/**
 * Strata Preset Database Operations
 */
export async function dbInsertPreset(preset: StrataPresetRecord): Promise<StrataPresetRecord> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const query = `
          INSERT INTO strata_presets (id, name, preset_mode, stack_gap_m, active_layers)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            preset_mode = EXCLUDED.preset_mode,
            stack_gap_m = EXCLUDED.stack_gap_m,
            active_layers = EXCLUDED.active_layers
          RETURNING *;
        `;
        const res = await client.query(query, [
          preset.id,
          preset.name,
          preset.preset_mode,
          preset.stack_gap_m,
          JSON.stringify(preset.active_layers)
        ]);
        return res.rows[0];
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.savePreset(preset);
}

export async function dbGetPresets(): Promise<StrataPresetRecord[]> {
  const p = getDatabasePool();
  if (p && isRealPostgresConnected) {
    try {
      const client = await p.connect();
      try {
        const res = await client.query("SELECT * FROM strata_presets ORDER BY created_at DESC;");
        return res.rows;
      } finally {
        client.release();
      }
    } catch {
      // Fallback
    }
  }
  return mockStore.getPresets();
}
