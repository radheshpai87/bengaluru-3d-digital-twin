import * as THREE from "three";

export type InfrastructureType = "expressway" | "ramp" | "metro";

export interface InfrastructureFeature {
  id: string;
  name: string;
  type: InfrastructureType;
  coordinates: [number, number][]; // [lon, lat]
  elevationStart?: number; // meters (e.g. 13.5m)
  elevationEnd?: number;   // meters (e.g. 0.5m)
  properties?: Record<string, any>;
}

export interface InfrastructureBuilderOptions {
  centerLon: number;
  centerLat: number;
  clipRadiusM?: number; // Optional circular clipping radius
  clipBounds?: { halfW: number; halfH: number }; // Optional rectangular bounds
  pierSpacingM?: number; // Default 40.0m
  castShadows?: boolean;
  receiveShadows?: boolean;
}

export interface InfrastructureRenderResult {
  group: THREE.Group;
  flyoversGroup: THREE.Group;
  rampsGroup: THREE.Group;
  metroGroup: THREE.Group;
  piersGroup: THREE.Group;
  trackLinesGroup: THREE.Group;
  edgeLinesGroup: THREE.Group;
  metrics: {
    totalLengthM: number;
    flyoverSegments: number;
    rampSegments: number;
    metroSegments: number;
    pierCount: number;
  };
}

// Technical style presets per specification
export const INFRASTRUCTURE_SPECS = {
  expressway: {
    width: 6.0,          // 5.8m - 6.2m
    thickness: 1.3,
    baseElevation: 13.5,
    deckColor: 0x1e293b, // Dark asphalt charcoal
    edgeColor: 0x0f172a, // Longitudinal edge line
    edgeOpacity: 0.65,
    roughness: 0.85,
    metalness: 0.1
  },
  ramp: {
    width: 4.2,
    thickness: 1.3,
    elevationStart: 13.5,
    elevationEnd: 0.5,
    deckColor: 0xfca5a5, // Architectural coral-pink deck
    edgeColor: 0xf87171, // Coral ramp edge line
    edgeOpacity: 0.70,
    roughness: 0.75,
    metalness: 0.05
  },
  metro: {
    width: 7.8,
    thickness: 1.4,
    baseElevation: 16.5,
    deckColor: 0x334155, // Slate concrete girder
    edgeColor: 0x1e293b, // Dark perimeter edge
    edgeOpacity: 0.85,
    trackOffset: 1.35,   // ±1.35m dual tracks
    track1Color: 0xfacc15, // Bright yellow track 1
    track2Color: 0x3b82f6, // Electric blue track 2
    roughness: 0.9,
    metalness: 0.05
  },
  pier: {
    columnRadius: 1.0,
    sides: 12,
    columnColor: 0xd4d4d8,
    capTopWidth: 5.2,
    capBottomWidth: 2.6,
    capDepth: 1.9,
    capHeight: 1.2,
    spacing: 41.0
  }
};

/**
 * High-precision Infrastructure 3D Rendering Engine in Three.js
 * Implements continuous 3D box-girder miter ribbon extrusion,
 * trapezoidal cantilever hammerhead bent caps, dual metro tracks,
 * and analytical circular/rectangular boundary clipping.
 */
export class Infrastructure3DBuilder {
  private options: Required<InfrastructureBuilderOptions>;

  constructor(options: InfrastructureBuilderOptions) {
    this.options = {
      centerLon: options.centerLon,
      centerLat: options.centerLat,
      clipRadiusM: options.clipRadiusM ?? 0,
      clipBounds: options.clipBounds ?? { halfW: 0, halfH: 0 },
      pierSpacingM: options.pierSpacingM ?? INFRASTRUCTURE_SPECS.pier.spacing,
      castShadows: options.castShadows ?? true,
      receiveShadows: options.receiveShadows ?? true
    };
  }

  /**
   * Project geographic [lon, lat] to local metric Three.js coordinates [x, z].
   * Three.js coordinate system: X = East, Y = Up (Elevation), Z = South (-Z = North).
   */
  public toLocalMeters(lon: number, lat: number): [number, number] {
    const x = ((lon - this.options.centerLon) * 20037508.34) / 180;
    const latRad = (lat * Math.PI) / 180;
    const cLatRad = (this.options.centerLat * Math.PI) / 180;
    const z =
      -(
        (Math.log(Math.tan(Math.PI / 4 + latRad / 2)) -
          Math.log(Math.tan(Math.PI / 4 + cLatRad / 2))) *
        (20037508.34 / Math.PI)
      );
    return [x, z];
  }

  /**
   * Analytical line segment clipping against circular radius R.
   * Returns valid clipped segments within radius R.
   */
  public clipSegmentCircle(
    p1: [number, number, number],
    p2: [number, number, number],
    radius: number
  ): [number, number, number][][] {
    if (radius <= 0) return [[p1, p2]];

    const r2 = radius * radius;
    const d1_sq = p1[0] * p1[0] + p1[2] * p1[2];
    const d2_sq = p2[0] * p2[0] + p2[2] * p2[2];

    const in1 = d1_sq <= r2;
    const in2 = d2_sq <= r2;

    if (in1 && in2) return [[p1, p2]];

    // Solve quadratic equation |p1 + t*(p2 - p1)|^2 = R^2
    const dx = p2[0] - p1[0];
    const dz = p2[2] - p1[2];
    const a = dx * dx + dz * dz;

    if (a < 1e-8) {
      return in1 ? [[p1, p2]] : [];
    }

    const b = 2 * (p1[0] * dx + p1[2] * dz);
    const c = d1_sq - r2;
    const disc = b * b - 4 * a * c;

    if (disc < 0) return []; // Completely outside

    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / (2 * a);
    const t2 = (-b + sqrtDisc) / (2 * a);

    const validT: number[] = [];
    if (in1) validT.push(0);
    if (t1 > 1e-5 && t1 < 1 - 1e-5) validT.push(t1);
    if (t2 > 1e-5 && t2 < 1 - 1e-5) validT.push(t2);
    if (in2) validT.push(1);

    validT.sort((x, y) => x - y);

    if (validT.length < 2) return [];

    const interpolate = (t: number): [number, number, number] => [
      p1[0] + t * (p2[0] - p1[0]),
      p1[1] + t * (p2[1] - p1[1]),
      p1[2] + t * (p2[2] - p1[2])
    ];

    return [[interpolate(validT[0]), interpolate(validT[validT.length - 1])]];
  }

  /**
   * Clips a full 3D polyline into chains strictly inside the specified boundary.
   */
  public clipPolyline(points: [number, number, number][]): [number, number, number][][] {
    if (this.options.clipRadiusM <= 0) return [points];

    const chains: [number, number, number][][] = [];
    let currentChain: [number, number, number][] = [];

    for (let i = 0; i < points.length - 1; i++) {
      const clippedSegs = this.clipSegmentCircle(
        points[i],
        points[i + 1],
        this.options.clipRadiusM
      );

      for (const seg of clippedSegs) {
        if (currentChain.length === 0) {
          currentChain.push(seg[0], seg[1]);
        } else {
          const last = currentChain[currentChain.length - 1];
          const dist = Math.hypot(last[0] - seg[0][0], last[2] - seg[0][2]);
          if (dist < 0.2) {
            currentChain.push(seg[1]);
          } else {
            if (currentChain.length >= 2) chains.push(currentChain);
            currentChain = [seg[0], seg[1]];
          }
        }
      }
    }

    if (currentChain.length >= 2) {
      chains.push(currentChain);
    }

    return chains;
  }

  /**
   * Construct authentic 3D box-girder continuous miter ribbon extrusion.
   */
  public buildBoxGirderMesh(
    points: [number, number, number][],
    width: number,
    thickness: number,
    material: THREE.Material,
    edgeMaterial?: THREE.Material
  ): { mesh: THREE.Mesh; edgeLines?: THREE.LineSegments } {
    const n = points.length;
    if (n < 2) {
      const dummy = new THREE.Mesh();
      return { mesh: dummy };
    }

    // 1. Calculate 2D segment directions
    const segDirs: THREE.Vector2[] = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = points[i + 1][0] - points[i][0];
      const dz = points[i + 1][2] - points[i][2];
      const len = Math.hypot(dx, dz) || 1;
      segDirs.push(new THREE.Vector2(dx / len, dz / len));
    }

    // 2. Compute vertex tangents, normals, and miter scale factors
    const tangents: THREE.Vector2[] = [];
    const normals: THREE.Vector2[] = [];
    const miterScales: number[] = [];

    for (let i = 0; i < n; i++) {
      let t: THREE.Vector2;
      let miter = 1.0;

      if (i === 0) {
        t = segDirs[0].clone();
      } else if (i === n - 1) {
        t = segDirs[n - 2].clone();
      } else {
        const sPrev = segDirs[i - 1];
        const sNext = segDirs[i];
        t = new THREE.Vector2().addVectors(sPrev, sNext);
        const tLen = t.length();
        if (tLen > 1e-4) {
          t.multiplyScalar(1 / tLen);
        } else {
          t = sPrev.clone();
        }

        // Miter scale factor: capped at 1.8 to prevent sharp spikes
        const dot = t.dot(sPrev);
        miter = Math.min(1.8, 1.0 / Math.max(0.3, dot));
      }

      tangents.push(t);
      // 2D horizontal normal: (-t.y, t.x)
      normals.push(new THREE.Vector2(-t.y, t.x));
      miterScales.push(miter);
    }

    // 3. Generate 4 Profile Corners per point (TL, TR, BL, BR)
    const halfW = width / 2;
    const tl: THREE.Vector3[] = [];
    const tr: THREE.Vector3[] = [];
    const bl: THREE.Vector3[] = [];
    const br: THREE.Vector3[] = [];

    for (let i = 0; i < n; i++) {
      const [px, py, pz] = points[i];
      const offset = normals[i].clone().multiplyScalar(halfW * miterScales[i]);

      tl.push(new THREE.Vector3(px + offset.x, py, pz + offset.y));
      tr.push(new THREE.Vector3(px - offset.x, py, pz - offset.y));
      bl.push(new THREE.Vector3(px + offset.x, py - thickness, pz + offset.y));
      br.push(new THREE.Vector3(px - offset.x, py - thickness, pz - offset.y));
    }

    // 4. Construct Indexed BufferGeometry
    const positions: number[] = [];
    const indices: number[] = [];
    let vertCount = 0;

    const addQuad = (v1: THREE.Vector3, v2: THREE.Vector3, v3: THREE.Vector3, v4: THREE.Vector3) => {
      positions.push(
        v1.x, v1.y, v1.z,
        v2.x, v2.y, v2.z,
        v3.x, v3.y, v3.z,
        v4.x, v4.y, v4.z
      );
      indices.push(
        vertCount, vertCount + 1, vertCount + 2,
        vertCount, vertCount + 2, vertCount + 3
      );
      vertCount += 4;
    };

    // Edge linework vertices
    const edgePositions: number[] = [];

    for (let i = 0; i < n - 1; i++) {
      // Top Driving Deck
      addQuad(tl[i], tr[i], tr[i + 1], tl[i + 1]);

      // Bottom Girder Underside
      addQuad(bl[i + 1], br[i + 1], br[i], bl[i]);

      // Left Vertical Safety Parapet Wall
      addQuad(bl[i], bl[i + 1], tl[i + 1], tl[i]);

      // Right Vertical Safety Parapet Wall
      addQuad(tr[i], tr[i + 1], br[i + 1], br[i]);

      // Longitudinal edges
      edgePositions.push(
        tl[i].x, tl[i].y, tl[i].z, tl[i + 1].x, tl[i + 1].y, tl[i + 1].z,
        tr[i].x, tr[i].y, tr[i].z, tr[i + 1].x, tr[i + 1].y, tr[i + 1].z,
        bl[i].x, bl[i].y, bl[i].z, bl[i + 1].x, bl[i + 1].y, bl[i + 1].z,
        br[i].x, br[i].y, br[i].z, br[i + 1].x, br[i + 1].y, br[i + 1].z
      );
    }

    // Front end-cap (i = 0)
    addQuad(tl[0], bl[0], br[0], tr[0]);

    // Terminal end-cap (i = n - 1)
    addQuad(tr[n - 1], br[n - 1], bl[n - 1], tl[n - 1]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = this.options.castShadows;
    mesh.receiveShadow = this.options.receiveShadows;

    let edgeLines: THREE.LineSegments | undefined;
    if (edgeMaterial && edgePositions.length > 0) {
      const edgeGeom = new THREE.BufferGeometry();
      edgeGeom.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
      edgeLines = new THREE.LineSegments(edgeGeom, edgeMaterial);
    }

    return { mesh, edgeLines };
  }

  /**
   * Build Hammerhead Bent Cap support pier (cylindrical column + cantilever bent cap).
   */
  public buildHammerheadPier(
    position: [number, number, number],
    direction: THREE.Vector2,
    pierHeight: number,
    capTopWidth: number = INFRASTRUCTURE_SPECS.pier.capTopWidth,
    columnRadius: number = INFRASTRUCTURE_SPECS.pier.columnRadius
  ): THREE.Group {
    const pierGroup = new THREE.Group();
    const [px, , pz] = position;

    const capHeight = INFRASTRUCTURE_SPECS.pier.capHeight;
    const capDepth = INFRASTRUCTURE_SPECS.pier.capDepth;
    const capBottomWidth = INFRASTRUCTURE_SPECS.pier.capBottomWidth;
    const colHeight = Math.max(1.0, pierHeight - capHeight);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: INFRASTRUCTURE_SPECS.pier.columnColor,
      roughness: 0.85,
      metalness: 0.05
    });

    // 1. Concrete Column (12 sides)
    const colGeo = new THREE.CylinderGeometry(
      columnRadius,
      columnRadius * 1.1,
      colHeight,
      INFRASTRUCTURE_SPECS.pier.sides
    );
    const colMesh = new THREE.Mesh(colGeo, concreteMat);
    colMesh.position.set(px, colHeight / 2, pz);
    colMesh.castShadow = this.options.castShadows;
    colMesh.receiveShadow = this.options.receiveShadows;
    pierGroup.add(colMesh);

    // 2. Trapezoidal Cantilever Hammerhead Bent Cap
    // The bent cap extends perpendicular to the road tangent direction
    const capAngle = Math.atan2(direction.y, direction.x);

    // Create trapezoid shape in local XY plane, then extrude along Z
    const capShape = new THREE.Shape();
    const halfTop = capTopWidth / 2;
    const halfBot = capBottomWidth / 2;

    capShape.moveTo(-halfBot, 0);
    capShape.lineTo(halfBot, 0);
    capShape.lineTo(halfTop, capHeight);
    capShape.lineTo(-halfTop, capHeight);
    capShape.closePath();

    const capExtrudeSettings = {
      depth: capDepth,
      bevelEnabled: false
    };

    const capGeo = new THREE.ExtrudeGeometry(capShape, capExtrudeSettings);
    capGeo.center(); // Center geometry for clean rotation

    const capMesh = new THREE.Mesh(capGeo, concreteMat);
    capMesh.rotation.y = -capAngle;
    capMesh.position.set(px, colHeight + capHeight / 2, pz);
    capMesh.castShadow = this.options.castShadows;
    capMesh.receiveShadow = this.options.receiveShadows;
    pierGroup.add(capMesh);

    return pierGroup;
  }

  /**
   * Build Dual Metro Tracks running down the center offset by ±1.35m.
   */
  public buildDualMetroTracks(
    points: [number, number, number][],
    offsetDistance: number = INFRASTRUCTURE_SPECS.metro.trackOffset
  ): THREE.Group {
    const tracksGroup = new THREE.Group();
    const n = points.length;
    if (n < 2) return tracksGroup;

    const track1Pts: THREE.Vector3[] = [];
    const track2Pts: THREE.Vector3[] = [];

    for (let i = 0; i < n; i++) {
      let t: THREE.Vector2;
      if (i === 0) {
        t = new THREE.Vector2(points[1][0] - points[0][0], points[1][2] - points[0][2]).normalize();
      } else if (i === n - 1) {
        t = new THREE.Vector2(points[n - 1][0] - points[n - 2][0], points[n - 1][2] - points[n - 2][2]).normalize();
      } else {
        const p1 = new THREE.Vector2(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]).normalize();
        const p2 = new THREE.Vector2(points[i + 1][0] - points[i][0], points[i + 1][2] - points[i][2]).normalize();
        t = new THREE.Vector2().addVectors(p1, p2).normalize();
      }

      const norm = new THREE.Vector2(-t.y, t.x);
      const [px, py, pz] = points[i];
      const trackElev = py + 0.12; // Sits slightly above deck slab

      track1Pts.push(new THREE.Vector3(px + norm.x * offsetDistance, trackElev, pz + norm.y * offsetDistance));
      track2Pts.push(new THREE.Vector3(px - norm.x * offsetDistance, trackElev, pz - norm.y * offsetDistance));
    }

    // Track 1: Bright Yellow (#facc15)
    const t1Geo = new THREE.BufferGeometry().setFromPoints(track1Pts);
    const t1Mat = new THREE.LineBasicMaterial({
      color: INFRASTRUCTURE_SPECS.metro.track1Color,
      linewidth: 2.5
    });
    tracksGroup.add(new THREE.Line(t1Geo, t1Mat));

    // Track 2: Electric Blue (#3b82f6)
    const t2Geo = new THREE.BufferGeometry().setFromPoints(track2Pts);
    const t2Mat = new THREE.LineBasicMaterial({
      color: INFRASTRUCTURE_SPECS.metro.track2Color,
      linewidth: 2.5
    });
    tracksGroup.add(new THREE.Line(t2Geo, t2Mat));

    return tracksGroup;
  }

  /**
   * Process raw GeoJSON features and construct the entire infrastructure mesh hierarchy.
   */
  public buildInfrastructure(features: InfrastructureFeature[]): InfrastructureRenderResult {
    const masterGroup = new THREE.Group();
    masterGroup.name = "architectural-infrastructure-3d";

    const flyoversGroup = new THREE.Group();
    flyoversGroup.name = "flyovers-mainline";
    masterGroup.add(flyoversGroup);

    const rampsGroup = new THREE.Group();
    rampsGroup.name = "interchange-ramps";
    masterGroup.add(rampsGroup);

    const metroGroup = new THREE.Group();
    metroGroup.name = "metro-viaducts";
    masterGroup.add(metroGroup);

    const piersGroup = new THREE.Group();
    piersGroup.name = "support-piers";
    masterGroup.add(piersGroup);

    const trackLinesGroup = new THREE.Group();
    trackLinesGroup.name = "metro-dual-tracks";
    masterGroup.add(trackLinesGroup);

    const edgeLinesGroup = new THREE.Group();
    edgeLinesGroup.name = "longitudinal-edge-lines";
    masterGroup.add(edgeLinesGroup);

    // Shared reusable materials
    const flyoverMat = new THREE.MeshStandardMaterial({
      color: INFRASTRUCTURE_SPECS.expressway.deckColor,
      roughness: INFRASTRUCTURE_SPECS.expressway.roughness,
      metalness: INFRASTRUCTURE_SPECS.expressway.metalness
    });
    const flyoverEdgeMat = new THREE.LineBasicMaterial({
      color: INFRASTRUCTURE_SPECS.expressway.edgeColor,
      transparent: true,
      opacity: INFRASTRUCTURE_SPECS.expressway.edgeOpacity
    });

    const rampMat = new THREE.MeshStandardMaterial({
      color: INFRASTRUCTURE_SPECS.ramp.deckColor,
      roughness: INFRASTRUCTURE_SPECS.ramp.roughness,
      metalness: INFRASTRUCTURE_SPECS.ramp.metalness
    });
    const rampEdgeMat = new THREE.LineBasicMaterial({
      color: INFRASTRUCTURE_SPECS.ramp.edgeColor,
      transparent: true,
      opacity: INFRASTRUCTURE_SPECS.ramp.edgeOpacity
    });

    const metroMat = new THREE.MeshStandardMaterial({
      color: INFRASTRUCTURE_SPECS.metro.deckColor,
      roughness: INFRASTRUCTURE_SPECS.metro.roughness,
      metalness: INFRASTRUCTURE_SPECS.metro.metalness
    });
    const metroEdgeMat = new THREE.LineBasicMaterial({
      color: INFRASTRUCTURE_SPECS.metro.edgeColor,
      transparent: true,
      opacity: INFRASTRUCTURE_SPECS.metro.edgeOpacity
    });

    let totalLengthM = 0;
    let flyoverSegments = 0;
    let rampSegments = 0;
    let metroSegments = 0;
    let pierCount = 0;

    features.forEach((feat) => {
      if (!feat.coordinates || feat.coordinates.length < 2) return;

      // 1. Calculate base 3D coordinates in local space
      const rawPoints: [number, number, number][] = [];
      const totalCoords = feat.coordinates.length;

      // Determine elevation per vertex
      for (let i = 0; i < totalCoords; i++) {
        const [lon, lat] = feat.coordinates[i];
        const [x, z] = this.toLocalMeters(lon, lat);

        let elevation: number;
        if (feat.type === "ramp") {
          // Dynamic slope interpolation along normalized parameter t from start to end
          const t = i / Math.max(1, totalCoords - 1);
          const eStart = feat.elevationStart ?? INFRASTRUCTURE_SPECS.ramp.elevationStart;
          const eEnd = feat.elevationEnd ?? INFRASTRUCTURE_SPECS.ramp.elevationEnd;
          elevation = eStart + t * (eEnd - eStart);
        } else if (feat.type === "metro") {
          elevation = INFRASTRUCTURE_SPECS.metro.baseElevation;
        } else {
          elevation = INFRASTRUCTURE_SPECS.expressway.baseElevation;
        }

        rawPoints.push([x, elevation, z]);
      }

      // 2. Spatial boundary clipping (Circle / Bounds)
      const clippedChains = this.clipPolyline(rawPoints);

      clippedChains.forEach((chain) => {
        if (chain.length < 2) return;

        // Measure chain length
        let chainLen = 0;
        for (let c = 0; c < chain.length - 1; c++) {
          chainLen += Math.hypot(
            chain[c + 1][0] - chain[c][0],
            chain[c + 1][2] - chain[c][2]
          );
        }
        totalLengthM += chainLen;

        // 3. Extrude continuous box-girder ribbon
        if (feat.type === "ramp") {
          const { mesh, edgeLines } = this.buildBoxGirderMesh(
            chain,
            INFRASTRUCTURE_SPECS.ramp.width,
            INFRASTRUCTURE_SPECS.ramp.thickness,
            rampMat,
            rampEdgeMat
          );
          rampsGroup.add(mesh);
          if (edgeLines) edgeLinesGroup.add(edgeLines);
          rampSegments += chain.length - 1;
        } else if (feat.type === "metro") {
          const { mesh, edgeLines } = this.buildBoxGirderMesh(
            chain,
            INFRASTRUCTURE_SPECS.metro.width,
            INFRASTRUCTURE_SPECS.metro.thickness,
            metroMat,
            metroEdgeMat
          );
          metroGroup.add(mesh);
          if (edgeLines) edgeLinesGroup.add(edgeLines);

          // Add dual tracks
          const tracks = this.buildDualMetroTracks(chain);
          trackLinesGroup.add(tracks);
          metroSegments += chain.length - 1;
        } else {
          const { mesh, edgeLines } = this.buildBoxGirderMesh(
            chain,
            INFRASTRUCTURE_SPECS.expressway.width,
            INFRASTRUCTURE_SPECS.expressway.thickness,
            flyoverMat,
            flyoverEdgeMat
          );
          flyoversGroup.add(mesh);
          if (edgeLines) edgeLinesGroup.add(edgeLines);
          flyoverSegments += chain.length - 1;
        }

        // 4. Place Hammerhead Bent Cap support piers at regular intervals
        let distSinceLastPier = this.options.pierSpacingM * 0.5; // Offset start
        for (let c = 0; c < chain.length - 1; c++) {
          const pA = chain[c];
          const pB = chain[c + 1];
          const segDist = Math.hypot(pB[0] - pA[0], pB[2] - pA[2]);
          const dir = new THREE.Vector2(pB[0] - pA[0], pB[2] - pA[2]).normalize();

          let currDist = 0;
          while (currDist + (this.options.pierSpacingM - distSinceLastPier) <= segDist) {
            const step = this.options.pierSpacingM - distSinceLastPier;
            currDist += step;
            const frac = currDist / segDist;

            const pierPos: [number, number, number] = [
              pA[0] + frac * (pB[0] - pA[0]),
              pA[1] + frac * (pB[1] - pA[1]),
              pA[2] + frac * (pB[2] - pA[2])
            ];

            const pierHeight = pierPos[1];
            // Only place piers where height above ground is significant (> 3m)
            if (pierHeight >= 3.5) {
              const pierMesh = this.buildHammerheadPier(
                pierPos,
                dir,
                pierHeight,
                feat.type === "metro" ? 6.2 : INFRASTRUCTURE_SPECS.pier.capTopWidth
              );
              piersGroup.add(pierMesh);
              pierCount++;
            }
            distSinceLastPier = 0;
          }
          distSinceLastPier += segDist - currDist;
        }
      });
    });

    return {
      group: masterGroup,
      flyoversGroup,
      rampsGroup,
      metroGroup,
      piersGroup,
      trackLinesGroup,
      edgeLinesGroup,
      metrics: {
        totalLengthM,
        flyoverSegments,
        rampSegments,
        metroSegments,
        pierCount
      }
    };
  }
}

/**
 * Parses citywide GeoJSON dataset (public/data/bengaluru_flyovers_3d.geojson)
 * into typed InfrastructureFeature items ready for 3D construction.
 */
export function parseGeoJSONToInfrastructureFeatures(geojsonData: any): InfrastructureFeature[] {
  if (!geojsonData || !Array.isArray(geojsonData.features)) {
    return [];
  }

  const results: InfrastructureFeature[] = [];
  for (const feat of geojsonData.features) {
    if (!feat.geometry || feat.geometry.type !== "LineString" || !Array.isArray(feat.geometry.coordinates)) {
      continue;
    }

    const props = feat.properties || {};
    const rawType = String(props.type || "").toLowerCase();
    const name = String(props.name || "Elevated Corridor");

    let infraType: InfrastructureType = "expressway";
    if (rawType.includes("metro")) {
      infraType = "metro";
    } else if (rawType.includes("ramp") || name.toLowerCase().includes("ramp")) {
      infraType = "ramp";
    }

    const height = typeof props.deckHeight === "number" ? props.deckHeight : (infraType === "metro" ? 16.5 : 13.5);

    results.push({
      id: String(feat.id || props.id || `infra-${results.length}`),
      name,
      type: infraType,
      coordinates: feat.geometry.coordinates as [number, number][],
      elevationStart: height,
      elevationEnd: infraType === "ramp" ? 0.5 : height,
      properties: props
    });
  }

  return results;
}
