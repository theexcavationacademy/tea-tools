/* T.E.A. Field Tools — shared behaviour and earthwork math.
   Loaded as a classic script. Also readable from Node for formula checks. */
(function (root) {
  "use strict";

  var FT_PER_M = 3.28083989501312;
  var CY_PER_M3 = 1.30795061931439;
  var M3_PER_CY = 0.764554857984;
  var TONNE_PER_TON = 0.90718474;
  var KG_PER_PCF = 16.01846337396;
  var HA_PER_ACRE = 0.40468564224;
  var M2_PER_SF = 0.09290304;
  var KM_PER_MI = 1.609344;
  /* short tons per CY  ->  tonnes per m³ */
  var TONNE_M3_PER_TON_CY = TONNE_PER_TON / M3_PER_CY;

  var LABELS = {
    length: ["ft", "m"],
    volume: ["CY", "m³"],
    small: ["in", "mm"],
    distance: ["mi", "km"],
    speed: ["mph", "km/h"],
    tonnage: ["tons/CY", "t/m³"],
    density: ["pcf", "kg/m³"],
    acre: ["acres", "ha"],
    perAcre: ["per acre", "per ha"],
    area: ["sf", "m²"],
    weight: ["tons", "tonnes"]
  };

  var DIGITS = {
    length: 2, volume: 2, small: 2, distance: 2, speed: 1,
    tonnage: 3, density: 1, acre: 3, perAcre: 2, area: 1, weight: 2
  };

  function num(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    var n = parseFloat(String(v).replace(/,/g, ""));
    return Number.isFinite(n) ? n : NaN;
  }

  function round(n, d) {
    var p = Math.pow(10, d == null ? 2 : d);
    return Math.round((n + Number.EPSILON) * p) / p;
  }

  function fmt(n, d) {
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString("en-US", {
      minimumFractionDigits: d == null ? 2 : d,
      maximumFractionDigits: d == null ? 2 : d
    });
  }

  function money(n) {
    if (!Number.isFinite(n)) return "—";
    var sign = n < 0 ? "-" : "";
    return sign + "$" + Math.abs(n).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function loadsFor(volume, capacity) {
    if (!(capacity > 0)) return null;
    if (!(volume > 0)) return 0;
    return Math.ceil(volume / capacity - 1e-9);
  }

  function convert(value, kind, from, to) {
    if (from === to || !Number.isFinite(value)) return value;
    var toMetric = from === "imperial" && to === "metric";
    switch (kind) {
      case "length": return toMetric ? value / FT_PER_M : value * FT_PER_M;
      case "small": return toMetric ? value * 25.4 : value / 25.4;
      case "volume": return toMetric ? value * M3_PER_CY : value * CY_PER_M3;
      case "distance":
      case "speed": return toMetric ? value * KM_PER_MI : value / KM_PER_MI;
      case "tonnage": return toMetric ? value * TONNE_M3_PER_TON_CY : value / TONNE_M3_PER_TON_CY;
      case "density": return toMetric ? value * KG_PER_PCF : value / KG_PER_PCF;
      case "acre": return toMetric ? value * HA_PER_ACRE : value / HA_PER_ACRE;
      case "perAcre": return toMetric ? value / HA_PER_ACRE : value * HA_PER_ACRE;
      case "area": return toMetric ? value * M2_PER_SF : value / M2_PER_SF;
      case "weight": return toMetric ? value * TONNE_PER_TON : value / TONNE_PER_TON;
      default: return value;
    }
  }

  function volDivisor(unit) { return unit === "imperial" ? 27 : 1; }

  function circleAreaBelow(diameter, heightFromBottom) {
    var r = diameter / 2;
    var H = heightFromBottom;
    if (!(r > 0) || !(H > 0)) return 0;
    if (H >= diameter) return Math.PI * r * r;
    function segment(h) {
      return r * r * Math.acos((r - h) / r) - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h));
    }
    if (H <= r) return segment(H);
    return Math.PI * r * r - segment(diameter - H);
  }

  var formulas = {
    constants: { FT_PER_M: FT_PER_M, CY_PER_M3: CY_PER_M3, M3_PER_CY: M3_PER_CY },
    volDivisor: volDivisor,
    loadsFor: loadsFor,
    circleAreaBelow: circleAreaBelow,

    slopeParts: function (pct) {
      return {
        percent: pct,
        ftPer100: pct,
        inPerFt: pct * 0.12,
        mmPerM: pct * 10
      };
    },
    slopeFromElev: function (up, down, run) {
      if (!(run > 0) || !Number.isFinite(up) || !Number.isFinite(down)) return null;
      var fall = up - down;
      var pct = (fall / run) * 100;
      var parts = formulas.slopeParts(pct);
      parts.fall = fall;
      return parts;
    },
    fallFromSlope: function (pct, run) {
      if (!(run > 0) || !Number.isFinite(pct)) return null;
      return (pct / 100) * run;
    },

    pitVolume: function (bottomL, bottomW, depth, horizPerVert) {
      var s = Math.max(0, horizPerVert || 0);
      var topL = bottomL + 2 * depth * s;
      var topW = bottomW + 2 * depth * s;
      var Ab = bottomL * bottomW;
      var At = topL * topW;
      var volume = depth > 0 ? (depth / 6) * (Ab + At + (bottomL + topL) * (bottomW + topW)) : 0;
      return { topL: topL, topW: topW, bottomL: bottomL, bottomW: bottomW, Ab: Ab, At: At, volume: volume, sloped: s > 0 };
    },

    earthBalance: function (o) {
      var bank = o.bank;
      var swell = o.swell;
      var shrink = o.shrink;
      var hole = Math.max(0, o.hole || 0);
      var swI = o.importSwell > 0 ? o.importSwell : swell;
      if (!(shrink > 0) || !(swell > 0) || !Number.isFinite(bank)) return null;
      var loose = bank * swell;
      if (!o.reuse) {
        var importBank = hole / shrink;
        return {
          exportLoose: Math.max(0, loose),
          importBank: importBank,
          importLoose: importBank * swI,
          surplusBank: bank - importBank,
          nativeUsedBank: 0
        };
      }
      var nativeCCY = bank * shrink;
      if (nativeCCY >= hole - 1e-9) {
        var used = hole / shrink;
        var surplus = bank - used;
        return {
          exportLoose: Math.max(0, surplus) * swell,
          importBank: 0,
          importLoose: 0,
          surplusBank: surplus,
          nativeUsedBank: used
        };
      }
      var need = (hole - nativeCCY) / shrink;
      return {
        exportLoose: 0,
        importBank: need,
        importLoose: need * swI,
        surplusBank: -need,
        nativeUsedBank: bank
      };
    },

    trenchSection: function (o) {
      var slope = Math.max(0, o.slopeH || 0);
      var topW = o.bottomW + 2 * o.depth * slope;
      var avgW = (o.bottomW + topW) / 2;
      var gross = avgW * o.depth * o.length;
      var r = o.pipeOd / 2;
      var pipe = o.pipeOd > 0 ? Math.PI * r * r * o.length : 0;
      var bed = o.bottomW * Math.max(0, o.beddingDepth || 0) * o.length;
      return {
        topW: topW,
        avgW: avgW,
        gross: gross,
        pipe: pipe,
        bed: bed,
        backfillSpace: Math.max(0, gross - pipe - bed)
      };
    },

    bedding: function (o) {
      var bed = o.width * o.beddingDepth * o.length;
      var occupied = circleAreaBelow(o.pipeOd, o.haunchHeight) * o.length;
      var box = o.width * o.haunchHeight * o.length;
      var haunch = Math.max(0, box - occupied);
      var neat = bed + haunch;
      var order = neat * (1 + (o.wastePct || 0) / 100);
      return { bed: bed, haunch: haunch, neat: neat, order: order, occupied: occupied };
    },

    stockpile: function (shape, d) {
      if (shape === "cone" || shape === "half") {
        var radius = d.diameter / 2;
        var full = Math.PI * radius * radius * d.height / 3;
        return shape === "half" ? full / 2 : full;
      }
      var W = d.width, H = d.height, L = d.length;
      if (L >= W) return (W * H / 2) * (L - W / 3);
      return (L * W * H) / 3;
    },

    /* Jobsite pile volumes. Linear units in, cubic units out. */
    coneVolume: function (radius, height) {
      if (!(radius > 0) || !(height > 0)) return 0;
      return Math.PI * radius * radius * height / 3;
    },
    frustumVolume: function (radiusBottom, radiusTop, height) {
      if (!(height > 0) || !(radiusBottom > 0)) return 0;
      var R = radiusBottom, r = Math.max(0, radiusTop || 0);
      return Math.PI * height / 3 * (R * R + R * r + r * r);
    },
    /* Peaked long pile with round ends. Length along the ridge, width across.
       When length equals width the solid is a cone. */
    windrowRounded: function (length, width, height) {
      if (!(length > 0) || !(width > 0) || !(height > 0)) return 0;
      if (length < width) return Math.PI * length * width * height / 12;
      var prism = (width * height / 2) * (length - width);
      var ends = Math.PI * width * width * height / 12;
      return prism + ends;
    },
    /* Flat-top round pile, radii. */
    /* Rectangular flat-top, linear sides. Exact prismoid. */
    rectFrustum: function (lengthBottom, widthBottom, lengthTop, widthTop, height) {
      if (!(height > 0)) return 0;
      var Lb = lengthBottom, Wb = widthBottom, Lt = Math.max(0, lengthTop || 0), Wt = Math.max(0, widthTop || 0);
      return height / 6 * (Lb * Wb + Lt * Wt + (Lb + Lt) * (Wb + Wt));
    },
    heightFromSlope: function (slopeLength, horizontalRun) {
      if (!(slopeLength > 0) || !(horizontalRun >= 0)) return null;
      if (slopeLength <= horizontalRun) return null;
      return Math.sqrt(slopeLength * slopeLength - horizontalRun * horizontalRun);
    },
    heightFromClinometer: function (eyeHeight, standOff, angleDeg) {
      if (!(standOff >= 0) || !isFinite(angleDeg)) return null;
      var rad = angleDeg * Math.PI / 180;
      var rise = standOff * Math.tan(rad);
      if (!isFinite(rise)) return null;
      return (eyeHeight || 0) + rise;
    },
    radiusFromPerimeter: function (perimeter) {
      if (!(perimeter > 0)) return 0;
      return perimeter / (2 * Math.PI);
    },
    applyCorrection: function (volume, percent) {
      return volume * (1 + (Number(percent) || 0) / 100);
    },

    polygonSignedArea: function (pts) {
      var a = 0;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = pts[(i + 1) % pts.length];
        a += p.x * q.z - q.x * p.z;
      }
      return a / 2;
    },
    ringCCW: function (pts) {
      var copy = pts.slice();
      if (formulas.polygonSignedArea(copy) < 0) copy.reverse();
      return copy;
    },
    pointInRing: function (x, z, pts) {
      var inside = false;
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var xi = pts[i].x, zi = pts[i].z, xj = pts[j].x, zj = pts[j].z;
        var hit = ((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-12) + xi);
        if (hit) inside = !inside;
      }
      return inside;
    },
    /* Volume of a polygonal pyramid. Exact, apex may sit anywhere in plan. */
    pyramidVolume: function (base, apex) {
      if (!base || base.length < 3 || !apex) return 0;
      var ring = formulas.ringCCW(base);
      var y0 = 0;
      ring.forEach(function (p) { y0 += p.y || 0; });
      y0 /= ring.length;
      var v = 0;
      for (var i = 0; i < ring.length; i++) {
        var b = ring[i], c = ring[(i + 1) % ring.length];
        var area = ((b.x - apex.x) * (c.z - apex.z) - (c.x - apex.x) * (b.z - apex.z)) / 2;
        var h = ((apex.y - y0) + ((b.y || 0) - y0) + ((c.y || 0) - y0)) / 3;
        v += area * h;
      }
      return Math.abs(v);
    },
    _resampleClosed: function (pts, n) {
      var P = formulas.ringCCW(pts);
      var segs = [];
      var total = 0;
      for (var i = 0; i < P.length; i++) {
        var a = P[i], b = P[(i + 1) % P.length];
        var len = Math.hypot(b.x - a.x, b.z - a.z);
        segs.push({ a: a, b: b, len: len, start: total });
        total += len;
      }
      if (!(total > 0)) return P.slice(0, n);
      var out = [];
      for (var k = 0; k < n; k++) {
        var dist = (k / n) * total;
        var seg = segs[segs.length - 1];
        for (var s = 0; s < segs.length; s++) {
          if (dist <= segs[s].start + segs[s].len) { seg = segs[s]; break; }
        }
        var t = seg.len > 0 ? (dist - seg.start) / seg.len : 0;
        t = Math.max(0, Math.min(1, t));
        out.push({
          x: seg.a.x + (seg.b.x - seg.a.x) * t,
          y: (seg.a.y || 0) + ((seg.b.y || 0) - (seg.a.y || 0)) * t,
          z: seg.a.z + (seg.b.z - seg.a.z) * t
        });
      }
      return out;
    },
    /* Loft a base ring to a top ring and integrate down to the base plane. */
    loftVolume: function (base, top) {
      if (!base || base.length < 3 || !top || top.length < 3) return 0;
      var y0 = 0;
      base.forEach(function (p) { y0 += p.y || 0; });
      y0 /= base.length;
      var N = 64;
      var B = formulas._resampleClosed(base, N);
      var T = formulas._resampleClosed(top, N);
      var best = 0, bestD = Infinity;
      for (var i = 0; i < N; i++) {
        var dx = T[i].x - B[0].x, dz = T[i].z - B[0].z, d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; best = i; }
      }
      var Tr = [];
      for (var k = 0; k < N; k++) Tr.push(T[(k + best) % N]);
      var v = 0;
      function add(a, b, c) {
        var area = ((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
        var h = ((a.y - y0) + (b.y - y0) + (c.y - y0)) / 3;
        v += area * h;
      }
      for (var n = 0; n < N; n++) {
        var j = (n + 1) % N;
        add(B[n], Tr[j], Tr[n]);
        add(B[n], B[j], Tr[j]);
      }
      var cx = 0, cy = 0, cz = 0;
      Tr.forEach(function (p) { cx += p.x; cy += p.y; cz += p.z; });
      var cent = { x: cx / N, y: cy / N, z: cz / N };
      for (var m = 0; m < N; m++) add(cent, Tr[m], Tr[(m + 1) % N]);
      return Math.abs(v);
    },
    /* Sharp ridge: tent from the ridge polyline down to the toe ring. */
    ridgeVolume: function (base, ridge) {
      if (!base || base.length < 3 || !ridge || ridge.length < 2) return 0;
      var ring = formulas.ringCCW(base);
      var y0 = 0;
      ring.forEach(function (p) { y0 += p.y || 0; });
      y0 /= ring.length;
      function closest(x, z) {
        var best = null;
        for (var i = 0; i < ridge.length - 1; i++) {
          var a = ridge[i], b = ridge[i + 1];
          var vx = b.x - a.x, vz = b.z - a.z;
          var len2 = vx * vx + vz * vz;
          var t = len2 > 0 ? ((x - a.x) * vx + (z - a.z) * vz) / len2 : 0;
          t = Math.max(0, Math.min(1, t));
          var px = a.x + vx * t, pz = a.z + vz * t;
          var dist = Math.hypot(x - px, z - pz);
          var y = (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t;
          if (!best || dist < best.dist) best = { dist: dist, x: px, z: pz, y: y };
        }
        return best;
      }
      function rayExit(x, z, dx, dz) {
        var best = Infinity;
        for (var i = 0; i < ring.length; i++) {
          var a = ring[i], b = ring[(i + 1) % ring.length];
          var ex = b.x - a.x, ez = b.z - a.z;
          var det = dx * ez - dz * ex;
          if (Math.abs(det) < 1e-12) continue;
          var t = ((a.x - x) * ez - (a.z - z) * ex) / det;
          var u = ((a.x - x) * dz - (a.z - z) * dx) / det;
          if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
        }
        return best;
      }
      var box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
      ring.forEach(function (p) {
        box.minX = Math.min(box.minX, p.x); box.maxX = Math.max(box.maxX, p.x);
        box.minZ = Math.min(box.minZ, p.z); box.maxZ = Math.max(box.maxZ, p.z);
      });
      var n = 90;
      var sx = (box.maxX - box.minX) / n, sz = (box.maxZ - box.minZ) / n;
      if (!(sx > 0) || !(sz > 0)) return 0;
      var vol = 0;
      for (var ix = 0; ix < n; ix++) {
        for (var iz = 0; iz < n; iz++) {
          var x = box.minX + (ix + 0.5) * sx;
          var z = box.minZ + (iz + 0.5) * sz;
          if (!formulas.pointInRing(x, z, ring)) continue;
          var c = closest(x, z);
          var h = c.y;
          if (c.dist > 1e-4) {
            var dx = (x - c.x) / c.dist, dz = (z - c.z) / c.dist;
            var exit = rayExit(x, z, dx, dz);
            var total = c.dist + (isFinite(exit) ? exit : 0);
            var t = total > 0 ? Math.min(1, c.dist / total) : 1;
            h = c.y * (1 - t) + y0 * t;
          }
          var rise = h - y0;
          if (rise > 0) vol += rise * sx * sz;
        }
      }
      return vol;
    },

    planDistance: function (a, b) {
      return Math.hypot((b.x - a.x), (b.y - a.y));
    },
    planPathLength: function (points) {
      var d = 0;
      for (var i = 1; i < points.length; i++) d += formulas.planDistance(points[i - 1], points[i]);
      return d;
    },
    planScaleFromPoints: function (a, b, realFeet) {
      var d = formulas.planDistance(a, b);
      if (!(d > 0) || !(realFeet > 0)) return null;
      return { feetPerPixel: realFeet / d, pixels: d };
    },
    planFeet: function (points, feetPerPixel) {
      if (!(feetPerPixel > 0)) return null;
      return formulas.planPathLength(points) * feetPerPixel;
    },
    planMeters: function (feet) { return feet * 0.3048; },
    planFormatFtIn: function (feet) {
      if (!isFinite(feet)) return "—";
      var sign = feet < 0 ? "-" : "";
      var totalIn = Math.abs(feet) * 12;
      var whole = Math.floor(totalIn / 12 + 1e-8);
      var inches = totalIn - whole * 12;
      var sixteenths = Math.round(inches * 16);
      if (sixteenths >= 192) { whole += 1; sixteenths = 0; }
      var inchWhole = Math.floor(sixteenths / 16);
      var rem = sixteenths % 16;
      var frac = "";
      if (rem) {
        var g = rem, h = 16;
        while (h) { var t = g % h; g = h; h = t; }
        frac = " " + (rem / g) + "/" + (16 / g);
      }
      var inchStr = inchWhole ? String(inchWhole) + frac : (frac ? frac.trim() : "0");
      return sign + whole + "'-" + inchStr + '"';
    },
    /* Printed ratio. pageWidthPts is the PDF page width. renderWidthPx is the bitmap width.
       1 inch on the sheet = feetPerPaperInch of ground, or a unitless 1:ratio. */
    planScaleFromSheet: function (o) {
      if (!(o.pageWidthPts > 0) || !(o.renderWidthPx > 0)) return null;
      var paperInches = o.pageWidthPts / 72;
      var pxPerInch = o.renderWidthPx / paperInches;
      var feetPerInch = o.ratio > 0 ? o.ratio / 12 : o.feetPerPaperInch;
      if (!(feetPerInch > 0) || !(pxPerInch > 0)) return null;
      return {
        feetPerPixel: feetPerInch / pxPerInch,
        feetPerPaperInch: feetPerInch,
        paperRatio: Math.round(feetPerInch * 12),
        pxPerInch: pxPerInch
      };
    },

    compaction: function (field, max) {
      if (!(max > 0) || !Number.isFinite(field)) return null;
      return (field / max) * 100;
    },

    /* Two-point scale shared with the plan sheet. Points are in whatever
       space the taps use (PDF points here). feetPerPoint is ground feet per unit. */
    pipeScaleFromPoints: function (a, b, realFeet) {
      if (formulas.planScaleFromPoints) {
        var shared = formulas.planScaleFromPoints(a, b, realFeet);
        if (!shared) return null;
        shared.feetPerPoint = shared.feetPerPixel;
        return shared;
      }
      var d = Math.hypot(b.x - a.x, b.y - a.y);
      if (!(d > 0) || !(realFeet > 0)) return null;
      return { feetPerPixel: realFeet / d, feetPerPoint: realFeet / d, pixels: d };
    },
    pipeMeters: function (feet) {
      if (formulas.planMeters) return formulas.planMeters(feet);
      return feet * 0.3048;
    },
    pipeFormatFtIn: function (feet) {
      if (formulas.planFormatFtIn) return formulas.planFormatFtIn(feet);
      if (!isFinite(feet)) return "—";
      var sign = feet < 0 ? "-" : "";
      var totalIn = Math.abs(feet) * 12;
      var whole = Math.floor(totalIn / 12 + 1e-8);
      var inches = totalIn - whole * 12;
      var sixteenths = Math.round(inches * 16);
      if (sixteenths >= 192) { whole += 1; sixteenths = 0; }
      var inchWhole = Math.floor(sixteenths / 16);
      var rem = sixteenths % 16;
      var frac = "";
      if (rem) {
        var g = rem, h = 16;
        while (h) { var t = g % h; g = h; h = t; }
        frac = " " + (rem / g) + "/" + (16 / g);
      }
      var inchStr = inchWhole ? String(inchWhole) + frac : (frac ? frac.trim() : "0");
      return sign + whole + "'-" + inchStr + '"';
    },
    /* 1 inch on the sheet = feetPerPaperInch of ground, or a unitless 1:ratio.
       Only right when the PDF is at true sheet size. Returns feet per PDF point. */
    pipeScaleFromSheet: function (o) {
      var feetPerInch = o.ratio > 0 ? o.ratio / 12 : o.feetPerPaperInch;
      if (!(feetPerInch > 0)) return null;
      return {
        feetPerPoint: feetPerInch / 72,
        feetPerPaperInch: feetPerInch,
        paperRatio: Math.round(feetPerInch * 12)
      };
    },
    pipeDefaultShorthand: function () {
      return [
        { code: "SAN", type: "sanitary" },
        { code: "STM", type: "storm" },
        { code: "SD", type: "storm" },
        { code: "SS", type: "storm" },
        { code: "WM", type: "water" },
        { code: "W", type: "water" },
        { code: "S", type: "sanitary" },
        { code: "D", type: "storm" }
      ];
    },
    pipeReadNotes: function (opCount, fileBytes) {
      var notes = [];
      if (fileBytes > 12 * 1024 * 1024) notes.push("This file is over 12 MB. A phone can take a while, and it all stays on this device.");
      if (opCount > 80000) notes.push("This page has " + opCount.toLocaleString("en-US") + " vector operators. A phone may stall on a sheet this heavy. One page is read at a time.");
      else if (opCount > 20000) notes.push("This page has " + opCount.toLocaleString("en-US") + " vector operators. Give it a few seconds on a phone.");
      return notes;
    },
    /* Read stroked path segments and nearby pipe labels from one pdf.js page.
       opList is page.getOperatorList(), textContent is page.getTextContent().
       ops defaults to pdf.js 3.11 operator numbers. */
    pipeExtract: function (opList, textContent, options) {
      options = options || {};
      var OPS = options.ops || {
        setLineWidth: 2, setDash: 6, save: 10, restore: 11, transform: 12,
        moveTo: 13, lineTo: 14, curveTo: 15, curveTo2: 16, curveTo3: 17,
        closePath: 18, rectangle: 19, stroke: 20, closeStroke: 21,
        fill: 22, eoFill: 23, fillStroke: 24, eoFillStroke: 25,
        closeFillStroke: 26, closeEOFillStroke: 27, endPath: 28,
        constructPath: 91
      };
      var shorthand = (options.shorthand && options.shorthand.length) ? options.shorthand : formulas.pipeDefaultShorthand();
      var tolerance = options.tolerance > 0 ? options.tolerance : 3;
      var minLen = options.minLength > 0 ? options.minLength : 6;
      var maxLabel = options.maxLabelDist > 0 ? options.maxLabelDist : 42;
      var pageW = options.pageWidth || 0;
      var pageH = options.pageHeight || 0;

      function applyM(m, x, y) {
        return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
      }
      function mulM(m, n) {
        return [
          m[0] * n[0] + m[2] * n[1],
          m[1] * n[0] + m[3] * n[1],
          m[0] * n[2] + m[2] * n[3],
          m[1] * n[2] + m[3] * n[3],
          m[0] * n[4] + m[2] * n[5] + m[4],
          m[1] * n[4] + m[3] * n[5] + m[5]
        ];
      }
      function numArr(a) {
        if (!a || typeof a.length !== "number") return [];
        var out = [];
        for (var i = 0; i < a.length; i++) out.push(a[i]);
        return out;
      }

      var ctm = [1, 0, 0, 1, 0, 0];
      var stack = [];
      var lineWidth = 1;
      var dash = [];
      var pending = [];
      var segments = [];
      var cx = 0, cy = 0, sx = 0, sy = 0, has = false;

      function pushUser(x1, y1, x2, y2) {
        if (Math.hypot(x2 - x1, y2 - y1) < 0.04) return;
        pending.push({ x1: x1, y1: y1, x2: x2, y2: y2 });
      }
      function flatten(x0, y0, x1, y1, x2, y2, x3, y3) {
        var steps = 10;
        var px = x0, py = y0;
        for (var s = 1; s <= steps; s++) {
          var t = s / steps, u = 1 - t;
          var x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
          var y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
          pushUser(px, py, x, y);
          px = x; py = y;
        }
      }
      function consume(opCodes, coords) {
        var i = 0;
        var codes = numArr(opCodes);
        var xy = numArr(coords);
        for (var k = 0; k < codes.length; k++) {
          var op = codes[k];
          if (i >= xy.length && op !== OPS.closePath) break;
          if (op === OPS.moveTo) {
            cx = xy[i++]; cy = xy[i++]; sx = cx; sy = cy; has = true;
          } else if (op === OPS.lineTo) {
            var x = xy[i++], y = xy[i++];
            if (has) pushUser(cx, cy, x, y);
            cx = x; cy = y; has = true;
          } else if (op === OPS.curveTo) {
            var c1x = xy[i++], c1y = xy[i++], c2x = xy[i++], c2y = xy[i++], ex = xy[i++], ey = xy[i++];
            if (has) flatten(cx, cy, c1x, c1y, c2x, c2y, ex, ey);
            cx = ex; cy = ey; has = true;
          } else if (op === OPS.curveTo2) {
            var v2x = xy[i++], v2y = xy[i++], vx = xy[i++], vy = xy[i++];
            if (has) flatten(cx, cy, cx, cy, v2x, v2y, vx, vy);
            cx = vx; cy = vy; has = true;
          } else if (op === OPS.curveTo3) {
            var y1x = xy[i++], y1y = xy[i++], yx = xy[i++], yy = xy[i++];
            if (has) flatten(cx, cy, y1x, y1y, yx, yy, yx, yy);
            cx = yx; cy = yy; has = true;
          } else if (op === OPS.closePath) {
            if (has) pushUser(cx, cy, sx, sy);
            cx = sx; cy = sy;
          } else if (op === OPS.rectangle) {
            var rx = xy[i++], ry = xy[i++], rw = xy[i++], rh = xy[i++];
            pushUser(rx, ry, rx + rw, ry);
            pushUser(rx + rw, ry, rx + rw, ry + rh);
            pushUser(rx + rw, ry + rh, rx, ry + rh);
            pushUser(rx, ry + rh, rx, ry);
            cx = rx; cy = ry; sx = rx; sy = ry; has = true;
          }
        }
      }
      function commit(doClose) {
        if (doClose && has) pushUser(cx, cy, sx, sy);
        var scx = Math.hypot(ctm[0], ctm[1]);
        var scy = Math.hypot(ctm[2], ctm[3]);
        var w = (lineWidth || 0) * ((scx + scy) / 2 || 1);
        var dashKey = dash.join(",");
        for (var i = 0; i < pending.length; i++) {
          var s = pending[i];
          var a = applyM(ctm, s.x1, s.y1);
          var b = applyM(ctm, s.x2, s.y2);
          var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 0.05) continue;
          segments.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], length: len, width: Math.round(w * 100) / 100, dash: dashKey });
        }
        pending = [];
        has = false;
      }
      function discard() { pending = []; has = false; }

      var fns = opList.fnArray || [];
      var argsList = opList.argsArray || [];
      for (var oi = 0; oi < fns.length; oi++) {
        var fn = fns[oi];
        var args = argsList[oi];
        if (fn === OPS.save) stack.push({ ctm: ctm.slice(), lineWidth: lineWidth, dash: dash.slice() });
        else if (fn === OPS.restore) {
          var prev = stack.pop();
          if (prev) { ctm = prev.ctm; lineWidth = prev.lineWidth; dash = prev.dash; }
        } else if (fn === OPS.transform && args) {
          ctm = mulM(ctm, numArr(args).slice(0, 6));
        } else if (fn === OPS.setLineWidth && args) lineWidth = Number(args[0]) || 0;
        else if (fn === OPS.setDash && args) {
          var da = numArr(args[0]);
          dash = [];
          for (var di = 0; di < da.length; di++) dash.push(Math.round(Number(da[di]) * 100) / 100);
          if (dash.length && dash.every(function (n) { return !n; })) dash = [];
        } else if (fn === OPS.constructPath && args) consume(args[0], args[1]);
        else if (fn === OPS.moveTo || fn === OPS.lineTo || fn === OPS.curveTo || fn === OPS.curveTo2 || fn === OPS.curveTo3 || fn === OPS.closePath || fn === OPS.rectangle) {
          consume([fn], args || []);
        } else if (fn === OPS.stroke || fn === OPS.fillStroke || fn === OPS.eoFillStroke) commit(false);
        else if (fn === OPS.closeStroke || fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) commit(true);
        else if (fn === OPS.fill || fn === OPS.eoFill || fn === OPS.endPath) discard();
      }

      var notes = formulas.pipeReadNotes(fns.length, options.fileBytes || 0);
      var texts = [];
      ((textContent && textContent.items) || []).forEach(function (it) {
        if (!it.str || !String(it.str).trim()) return;
        var tr = it.transform || [1, 0, 0, 1, 0, 0];
        var adv = Math.hypot(tr[0], tr[1]) || 1;
        var w = it.width || 0;
        texts.push({
          str: String(it.str).trim(),
          x: tr[4] + (tr[0] / adv) * w / 2,
          y: tr[5] + (tr[1] / adv) * w / 2
        });
      });

      var pad = 36;
      var onPage = segments.filter(function (s) {
        if (!(pageW > 0) || !(pageH > 0)) return true;
        function out(x, y) { return x < -pad || y < -pad || x > pageW + pad || y > pageH + pad; }
        return !(out(s.x1, s.y1) && out(s.x2, s.y2));
      });
      var kept = onPage.filter(function (s) { return s.length >= minLen; });
      var maybe = [], solid = [];
      kept.forEach(function (s) { (s.length < 18 ? maybe : solid).push(s); });
      if (maybe.length > 2500) {
        solid = kept;
        notes.push("A lot of short lines were left in. Reject hatching and ticks when you confirm each run.");
      } else {
        var drop = {};
        for (var i = 0; i < maybe.length; i++) {
          if (drop[i]) continue;
          var ang = Math.atan2(maybe[i].y2 - maybe[i].y1, maybe[i].x2 - maybe[i].x1);
          var friends = [i];
          var mx = (maybe[i].x1 + maybe[i].x2) / 2, my = (maybe[i].y1 + maybe[i].y2) / 2;
          for (var j = 0; j < maybe.length; j++) {
            if (i === j || drop[j]) continue;
            var ang2 = Math.atan2(maybe[j].y2 - maybe[j].y1, maybe[j].x2 - maybe[j].x1);
            var da = Math.abs(ang - ang2);
            if (da > Math.PI) da = 2 * Math.PI - da;
            da = Math.min(da, Math.PI - da);
            if (da > 0.22) continue;
            var nx = (maybe[j].x1 + maybe[j].x2) / 2, ny = (maybe[j].y1 + maybe[j].y2) / 2;
            if (Math.hypot(mx - nx, my - ny) > 48) continue;
            if (Math.abs(maybe[i].length - maybe[j].length) > Math.max(4, maybe[i].length * 0.4)) continue;
            friends.push(j);
          }
          if (friends.length >= 8) friends.forEach(function (k) { drop[k] = true; });
        }
        maybe.forEach(function (s, idx) { if (!drop[idx]) solid.push(s); });
      }

      function styleOk(a, b) {
        if ((a.dash || "") !== (b.dash || "")) return false;
        var wa = a.width || 0, wb = b.width || 0;
        return Math.abs(wa - wb) <= Math.max(0.35, 0.25 * Math.max(wa, wb));
      }
      var n = solid.length;
      var parent = [];
      for (var pi = 0; pi < n; pi++) parent[pi] = pi;
      function find(a) {
        while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
        return a;
      }
      function unite(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }
      var cell = Math.max(tolerance, 0.5);
      var buckets = {};
      function put(x, y, idx) {
        var k = Math.floor(x / cell) + "," + Math.floor(y / cell);
        (buckets[k] || (buckets[k] = [])).push({ idx: idx, x: x, y: y });
      }
      for (var si = 0; si < n; si++) {
        put(solid[si].x1, solid[si].y1, si);
        put(solid[si].x2, solid[si].y2, si);
      }
      for (var si2 = 0; si2 < n; si2++) {
        [ [solid[si2].x1, solid[si2].y1], [solid[si2].x2, solid[si2].y2] ].forEach(function (pt) {
          var gx = Math.floor(pt[0] / cell), gy = Math.floor(pt[1] / cell);
          for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
            var list = buckets[(gx + dx) + "," + (gy + dy)];
            if (!list) continue;
            for (var li = 0; li < list.length; li++) {
              var o = list[li];
              if (o.idx <= si2) continue;
              if (!styleOk(solid[si2], solid[o.idx])) continue;
              if (Math.hypot(o.x - pt[0], o.y - pt[1]) <= tolerance) unite(si2, o.idx);
            }
          }
        });
      }
      var groups = {};
      for (var gi = 0; gi < n; gi++) {
        var root = find(gi);
        (groups[root] || (groups[root] = [])).push(solid[gi]);
      }

      function bbox(segs) {
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        segs.forEach(function (s) {
          minX = Math.min(minX, s.x1, s.x2); minY = Math.min(minY, s.y1, s.y2);
          maxX = Math.max(maxX, s.x1, s.x2); maxY = Math.max(maxY, s.y1, s.y2);
        });
        return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
      }
      var titleRe = /\b(TITLE|SHEET|DRAWN|CHECKED|REVISION|REV)\b/i;
      var titlePts = texts.filter(function (t) { return titleRe.test(t.str); });

      var runs = Object.keys(groups).map(function (k) {
        var segs = groups[k];
        var length = 0;
        for (var i = 0; i < segs.length; i++) length += segs[i].length;
        return { segments: segs, length: length, width: segs[0].width, dash: segs[0].dash, box: bbox(segs) };
      }).filter(function (run) {
        if (pageW > 0 && pageH > 0 && run.segments.length >= 4 && run.segments.length <= 8) {
          var bw = run.box.maxX - run.box.minX, bh = run.box.maxY - run.box.minY;
          if (bw > pageW * 0.9 && bh > pageH * 0.9) return false;
        }
        if (run.segments.length >= 3 && titlePts.some(function (p) {
          return p.x >= run.box.minX - 8 && p.x <= run.box.maxX + 8 && p.y >= run.box.minY - 8 && p.y <= run.box.maxY + 8;
        })) return false;
        return true;
      });

      var codes = shorthand.map(function (c) {
        return { code: String(c.code || "").trim().toUpperCase(), type: c.type || "other" };
      }).filter(function (c) { return c.code; }).sort(function (a, b) { return b.code.length - a.code.length; });
      function parsePhrase(str) {
        var words = String(str).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
        var type = "", matched = "";
        for (var w = 0; w < words.length && !type; w++) {
          for (var c = 0; c < codes.length; c++) {
            if (words[w] === codes[c].code) { type = codes[c].type; matched = codes[c].code; break; }
          }
        }
        var size = "";
        var m = String(str).match(/(\d+(?:\.\d+)?)\s*(mm|"|in\b|inch(?:es)?)/i);
        if (m) {
          var unit = m[2].toLowerCase();
          size = m[1] + (unit === '"' ? '"' : unit === "mm" ? "mm" : " in");
        }
        return { type: type, size: size, matched: matched };
      }
      var used = [];
      var phrases = [];
      for (var ti = 0; ti < texts.length; ti++) {
        if (used[ti]) continue;
        var group = [texts[ti]];
        used[ti] = true;
        var grew = true;
        while (grew) {
          grew = false;
          for (var tj = 0; tj < texts.length; tj++) {
            if (used[tj]) continue;
            for (var g = 0; g < group.length; g++) {
              if (Math.abs(texts[tj].y - group[g].y) < 8 && Math.hypot(texts[tj].x - group[g].x, texts[tj].y - group[g].y) < 28) {
                used[tj] = true; group.push(texts[tj]); grew = true; break;
              }
            }
          }
        }
        group.sort(function (a, b) { return a.x - b.x; });
        var sx2 = 0, sy2 = 0;
        group.forEach(function (g) { sx2 += g.x; sy2 += g.y; });
        phrases.push({ str: group.map(function (g) { return g.str; }).join(" "), x: sx2 / group.length, y: sy2 / group.length });
      }
      var parsed = [];
      phrases.forEach(function (p) {
        var info = parsePhrase(p.str);
        if (!info.type && !info.size) return;
        parsed.push({ str: p.str, x: p.x, y: p.y, type: info.type, size: info.size });
      });
      function distToSeg(px, py, s) {
        var dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy;
        var t = l2 ? ((px - s.x1) * dx + (py - s.y1) * dy) / l2 : 0;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
      }
      function distToRun(lb, run) {
        var best = Infinity;
        for (var i = 0; i < run.segments.length; i++) best = Math.min(best, distToSeg(lb.x, lb.y, run.segments[i]));
        return best;
      }
      parsed.forEach(function (lb) {
        if (!lb.type) return;
        var best = -1, bestD = maxLabel;
        for (var i = 0; i < runs.length; i++) {
          var d = distToRun(lb, runs[i]);
          if (d < bestD) { bestD = d; best = i; }
        }
        if (best < 0) return;
        if (!runs[best]._hit || bestD < runs[best]._hit.d) runs[best]._hit = { d: bestD, lb: lb };
      });
      parsed.forEach(function (lb) {
        if (lb.type || !lb.size) return;
        var best = -1, bestD = maxLabel;
        for (var i = 0; i < runs.length; i++) {
          if (!runs[i]._hit) continue;
          var d = distToRun(lb, runs[i]);
          if (d < bestD) { bestD = d; best = i; }
        }
        if (best >= 0 && !runs[best].size) runs[best].size = lb.size;
      });

      runs.forEach(function (run, idx) {
        var hit = run._hit;
        run.id = idx + 1;
        run.type = hit ? hit.lb.type : "";
        run.size = run.size || (hit ? hit.lb.size : "");
        run.label = hit ? hit.lb.str : "";
        run.status = "pending";
        run.source = "auto";
        delete run._hit;
      });
      runs.sort(function (a, b) { return b.length - a.length; });
      runs.forEach(function (run, idx) { run.id = idx + 1; });

      return {
        runs: runs,
        segmentCount: segments.length,
        keptCount: solid.length,
        operatorCount: fns.length,
        notes: notes
      };
    },

    truckCycle: function (o) {
      if (!(o.speed > 0)) return null;
      var travelMin = (o.distance / o.speed) * 2 * 60;
      var cycleMin = travelMin + (Number(o.fixedMin) || 0);
      var productiveMin = (Number(o.hours) || 0) * 60 * ((Number(o.efficiencyPct) || 0) / 100);
      var loadsPerTruck = cycleMin > 0 ? Math.floor(productiveMin / cycleMin + 1e-9) : 0;
      return {
        travelMin: travelMin,
        cycleMin: cycleMin,
        productiveMin: productiveMin,
        loadsPerTruck: loadsPerTruck,
        stalled: productiveMin > 0 && loadsPerTruck < 1
      };
    },

    /* Example only. Not a precaster standard. Replace heights with the sheet you build from. */
    manholeExampleCatalog: function () {
      return {
        label: "Example, replace with your precaster's sheet",
        bases: [{ id: "ex-base-24", name: "Pre-benched base 24 in", kind: "base", heightIn: 24 }],
        barrels: [
          { id: "ex-barrel-48", name: "Barrel 48 in", kind: "barrel", heightIn: 48 },
          { id: "ex-barrel-36", name: "Barrel 36 in", kind: "barrel", heightIn: 36 },
          { id: "ex-barrel-24", name: "Barrel 24 in", kind: "barrel", heightIn: 24 },
          { id: "ex-barrel-12", name: "Barrel 12 in", kind: "barrel", heightIn: 12 }
        ],
        tops: [
          { id: "ex-cone-24", name: "Cone 24 in", kind: "top", heightIn: 24 },
          { id: "ex-slab-8", name: "Flat slab 8 in", kind: "top", heightIn: 8 }
        ],
        rings: [
          { id: "ex-ring-6", name: "Grade ring 6 in", kind: "ring", heightIn: 6 },
          { id: "ex-ring-4", name: "Grade ring 4 in", kind: "ring", heightIn: 4 },
          { id: "ex-ring-3", name: "Grade ring 3 in", kind: "ring", heightIn: 3 },
          { id: "ex-ring-2", name: "Grade ring 2 in", kind: "ring", heightIn: 2 }
        ],
        castings: [
          { id: "ex-cast-high", name: "Casting, high profile 8 in", kind: "casting", profile: "high", heightIn: 8 },
          { id: "ex-cast-low", name: "Casting, low profile 4 in", kind: "casting", profile: "low", heightIn: 4 }
        ]
      };
    },

    /* Depth in feet. Base elevation, when given, replaces the lowest invert. Adjustment is added. */
    manholeDepth: function (mh) {
      mh = mh || {};
      if (mh.rimFt == null || mh.rimFt === "" || !isFinite(Number(mh.rimFt))) return { ok: false, reason: "Need a rim elevation." };
      var rim = Number(mh.rimFt);
      var inv = [];
      (mh.ins || []).concat(mh.outs || []).forEach(function (row) {
        var n = Number(row && row.elevFt);
        if (isFinite(n)) inv.push(n);
      });
      var lowest = inv.length ? Math.min.apply(null, inv) : null;
      var usedBase = isFinite(Number(mh.baseFt)) && mh.baseSet !== false && mh.baseFt !== null && mh.baseFt !== "";
      if (mh.baseSet === false) usedBase = false;
      if (!usedBase && !isFinite(Number(mh.baseFt))) usedBase = false;
      if (mh.baseSet === true && isFinite(Number(mh.baseFt))) usedBase = true;
      if (!usedBase && lowest == null) return { ok: false, reason: "Need an invert or a base elevation." };
      var ref = usedBase ? Number(mh.baseFt) : lowest;
      var adj = isFinite(Number(mh.adjustFt)) ? Number(mh.adjustFt) : 0;
      var depth = rim - ref + adj;
      return {
        ok: true,
        depthFt: depth,
        lowestInvertFt: lowest,
        usedBase: usedBase,
        referenceFt: ref,
        adjustFt: adj,
        negative: depth <= 0
      };
    },

    /* Fewest pieces whose heights sum to the greatest total that does not exceed targetIn. */
    manholePack: function (items, targetIn) {
      var src = (items || []).filter(function (it) { return it && it.heightIn > 0; })
        .slice().sort(function (a, b) { return b.heightIn - a.heightIn; });
      if (!(targetIn > 0) || !src.length) return { count: 0, heightIn: 0, pieces: [] };
      var scale = 1000;
      var limit = Math.round(targetIn * scale);
      if (limit > 1500000) {
        scale = 1;
        limit = Math.round(targetIn);
      }
      if (limit < 1) return { count: 0, heightIn: 0, pieces: [] };
      var heights = src.map(function (it) { return Math.max(1, Math.round(it.heightIn * scale)); });
      var INF = 1e15;
      var count = new Array(limit + 1);
      var prev = new Array(limit + 1);
      var which = new Array(limit + 1);
      var i;
      for (i = 0; i <= limit; i++) { count[i] = INF; prev[i] = -1; which[i] = -1; }
      count[0] = 0;
      for (var h = 0; h <= limit; h++) {
        if (count[h] >= INF) continue;
        for (var k = 0; k < heights.length; k++) {
          var nh = h + heights[k];
          if (nh > limit) continue;
          if (count[h] + 1 < count[nh]) {
            count[nh] = count[h] + 1;
            prev[nh] = h;
            which[nh] = k;
          }
        }
      }
      var bestH = 0;
      for (h = 1; h <= limit; h++) if (count[h] < INF) bestH = h;
      var pieces = [];
      var cur = bestH;
      var guard = 0;
      while (cur > 0 && which[cur] >= 0 && guard < 10000) {
        var item = src[which[cur]];
        pieces.push({ id: item.id, name: item.name, kind: item.kind, profile: item.profile || "", heightIn: item.heightIn });
        cur = prev[cur];
        guard += 1;
      }
      pieces.reverse();
      return { count: pieces.length, heightIn: bestH / scale, pieces: pieces };
    },

    manholeBuild: function (targetIn, catalog, opts) {
      opts = opts || {};
      catalog = catalog || {};
      var tol = isFinite(Number(opts.toleranceIn)) ? Number(opts.toleranceIn) : 0.25;
      var bases = (catalog.bases || []).filter(function (it) { return it && it.heightIn > 0; });
      var tops = (catalog.tops || []).filter(function (it) { return it && it.heightIn > 0; });
      var castings = (catalog.castings || []).filter(function (it) { return it && it.heightIn > 0; });
      if (!isFinite(targetIn) || targetIn <= 0) return { ok: false, reason: "Depth has to be greater than zero." };
      if (!bases.length || !tops.length || !castings.length) return { ok: false, reason: "The catalog needs a base, a top, and a casting." };
      var base = bases[0];
      if (opts.baseId) {
        for (var b = 0; b < bases.length; b++) if (bases[b].id === opts.baseId) base = bases[b];
      }
      function copy(it) {
        return { id: it.id, name: it.name, kind: it.kind, profile: it.profile || "", heightIn: it.heightIn };
      }
      var options = [];
      tops.forEach(function (top) {
        castings.forEach(function (casting) {
          var fixed = base.heightIn + top.heightIn + casting.heightIn;
          var barrels, rings, built, gap;
          if (fixed > targetIn + 1e-6) {
            barrels = { pieces: [], heightIn: 0 };
            rings = { pieces: [], heightIn: 0 };
            built = fixed;
            gap = targetIn - built;
          } else {
            barrels = formulas.manholePack(catalog.barrels, targetIn - fixed);
            rings = formulas.manholePack(catalog.rings, targetIn - fixed - barrels.heightIn);
            built = fixed + barrels.heightIn + rings.heightIn;
            gap = targetIn - built;
          }
          options.push({
            key: base.id + "|" + top.id + "|" + casting.id,
            base: copy(base),
            top: copy(top),
            casting: copy(casting),
            barrels: barrels.pieces,
            rings: rings.pieces,
            builtIn: built,
            targetIn: targetIn,
            gapIn: gap,
            within: Math.abs(gap) <= tol + 1e-4
          });
        });
      });
      options.sort(function (a, b) {
        if (a.within !== b.within) return a.within ? -1 : 1;
        var ag = Math.abs(a.gapIn), bg = Math.abs(b.gapIn);
        if (Math.abs(ag - bg) > 1e-4) return ag - bg;
        if (a.rings.length !== b.rings.length) return a.rings.length - b.rings.length;
        return a.barrels.length - b.barrels.length;
      });
      return { ok: true, toleranceIn: tol, chosen: options[0], alternatives: options };
    },

    manholeComponentTotals: function (manholes) {
      var map = {};
      var order = [];
      (manholes || []).forEach(function (mh) {
        var stack = mh && mh.stack;
        if (!stack) return;
        var all = [stack.base, stack.top].concat(stack.barrels || [], stack.rings || [], [stack.casting]);
        all.forEach(function (p) {
          if (!p || !p.id) return;
          if (!map[p.id]) {
            map[p.id] = { id: p.id, name: p.name, kind: p.kind, heightIn: p.heightIn, count: 0 };
            order.push(p.id);
          }
          map[p.id].count += 1;
        });
      });
      return order.map(function (id) { return map[id]; });
    },

    manholeNextId: function (prev) {
      var m = String(prev || "").match(/^(.*?)(\d+)\s*$/);
      if (!m) return "MH-1";
      return m[1] + String(Number(m[2]) + 1);
    },

    /* Spoken elevations: "three forty two point one five" and "342.15". */
    manholeParseSpoken: function (input) {
      if (input == null) return { ok: false };
      var s = String(input).toLowerCase().replace(/,/g, " ").replace(/-/g, " ").trim();
      if (!s) return { ok: false };
      var neg = false;
      if (/^(minus|negative)\b/.test(s)) {
        neg = true;
        s = s.replace(/^(minus|negative)\s*/, "");
      }
      s = s.replace(/\b(feet|foot|ft|metres|meters|meter|inches|inch|elevation|rim|and)\b/g, " ");
      s = s.replace(/\s+/g, " ").trim();
      if (/^-?\d+(\.\d+)?$/.test(s)) {
        var direct = parseFloat(s);
        return isFinite(direct) ? { ok: true, value: neg ? -direct : direct } : { ok: false };
      }
      var ones = { zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
      var teens = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
      var tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
      function word(tok) {
        if (ones.hasOwnProperty(tok)) return { kind: "one", v: ones[tok] };
        if (teens.hasOwnProperty(tok)) return { kind: "teen", v: teens[tok] };
        if (tens.hasOwnProperty(tok)) return { kind: "ten", v: tens[tok] };
        if (/^\d+$/.test(tok)) {
          var n = parseInt(tok, 10);
          if (n < 10) return { kind: "one", v: n };
          if (n < 20) return { kind: "teen", v: n };
          if (n < 100 && n % 10 === 0) return { kind: "ten", v: n };
          return { kind: "num", v: n };
        }
        return null;
      }
      var parts = s.split(/\bpoint\b|\bdot\b/);
      if (parts.length > 2) return { ok: false };
      function collapseHundreds(tokens) {
        var out = [];
        for (var i = 0; i < tokens.length; i++) {
          var w = word(tokens[i]);
          var n2 = i + 1 < tokens.length ? word(tokens[i + 1]) : null;
          if (w && w.kind === "one" && w.v >= 1 && w.v <= 9 && n2 && (n2.kind === "ten" || (n2.kind === "num" && n2.v >= 10 && n2.v < 100))) {
            var val = w.v * 100 + n2.v;
            var n3 = i + 2 < tokens.length ? word(tokens[i + 2]) : null;
            if (n2.kind === "ten" && n3 && n3.kind === "one") {
              val += n3.v;
              i += 2;
            } else i += 1;
            out.push(String(val));
            continue;
          }
          out.push(tokens[i]);
        }
        return out;
      }
      function parseIntSide(text) {
        var tokens = collapseHundreds(String(text || "").trim().split(/\s+/).filter(Boolean));
        if (!tokens.length) return 0;
        if (tokens.every(function (t) { var w = word(t); return w && w.kind === "one"; })) {
          return parseInt(tokens.map(function (t) { return String(word(t).v); }).join(""), 10);
        }
        var total = 0, current = 0, saw = false;
        for (var i = 0; i < tokens.length; i++) {
          var tok = tokens[i];
          if (tok === "hundred") { current = (current || 1) * 100; saw = true; continue; }
          if (tok === "thousand") { total += (current || 1) * 1000; current = 0; saw = true; continue; }
          var w = word(tok);
          if (!w) return null;
          current += w.v;
          saw = true;
        }
        return saw ? total + current : null;
      }
      var whole = parseIntSide(parts[0]);
      if (whole == null) return { ok: false };
      var frac = 0;
      if (parts.length === 2 && parts[1].trim()) {
        var ftoks = parts[1].trim().split(/\s+/).filter(Boolean);
        if (ftoks.every(function (t) { var w = word(t); return w && w.kind === "one"; })) {
          var digits = ftoks.map(function (t) { return String(word(t).v); }).join("");
          frac = parseInt(digits, 10) / Math.pow(10, digits.length);
        } else {
          var fv = parseIntSide(parts[1]);
          if (fv == null) return { ok: false };
          var digits2 = String(Math.abs(Math.round(fv)));
          frac = Math.abs(fv) / Math.pow(10, digits2.length);
        }
      }
      var value = whole + frac;
      if (!isFinite(value)) return { ok: false };
      return { ok: true, value: neg ? -value : value };
    },

    markup: function (direct, steps) {
      var running = direct;
      var lines = [{ key: "direct", label: "Direct cost", pct: null, amount: direct, subtotal: direct }];
      (steps || []).forEach(function (step) {
        var pct = Number(step.pct) || 0;
        var amount = running * pct / 100;
        running += amount;
        lines.push({
          key: step.key,
          label: step.label || step.key,
          pct: pct,
          amount: amount,
          subtotal: running
        });
      });
      return { direct: direct, total: running, lines: lines };
    },

    haulCycles: function (timestamps) {
      var ts = (timestamps || []).filter(function (t) { return typeof t === "number" && isFinite(t); }).sort(function (a, b) { return a - b; });
      var gaps = [];
      for (var i = 1; i < ts.length; i++) gaps.push((ts[i] - ts[i - 1]) / 60000);
      var average = gaps.length ? gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length : null;
      var longest = gaps.length ? Math.max.apply(null, gaps) : null;
      return { gaps: gaps, average: average, longest: longest, first: ts.length ? ts[0] : null, last: ts.length ? ts[ts.length - 1] : null, count: ts.length };
    },
    /* Live wait versus the expected cycle, or the average gap when no expected cycle is set.
       due: past the cycle. late: past the cycle by the margin. */
    haulLateness: function (o) {
      if (o.done) return "home";
      if (!(o.lastTs > 0)) return "idle";
      var elapsed = (o.now - o.lastTs) / 60000;
      var expected = o.expectedMin > 0 ? o.expectedMin : o.averageMin;
      if (!(expected > 0)) return "waiting";
      var margin = o.marginMin > 0 ? o.marginMin : 0;
      if (elapsed > expected + margin) return "late";
      if (elapsed > expected) return "due";
      return "ok";
    },
    haulLateGaps: function (gaps, expected, margin) {
      if (!(expected > 0)) return 0;
      var line = expected + (margin > 0 ? margin : 0);
      return (gaps || []).filter(function (g) { return g > line; }).length;
    },

    shoringPlan: function (o) {
      var depth = o.depthFt;
      var egress = depth >= 4;
      var serious = depth >= 5 || o.soil === "C" || !!o.surcharge || !!o.water;
      var level = "monitor";
      if (serious) level = "protect";
      else if (egress || o.soil === "B") level = "caution";
      return { level: level, egress: egress, serious: serious };
    },

    states: function (volume, from, swell, shrink) {
      if (!(swell > 0) || !(shrink > 0) || !(volume > 0)) return null;
      var bank = from === "loose" ? volume / swell : from === "compacted" ? volume / shrink : volume;
      return { bank: bank, loose: bank * swell, compacted: bank * shrink, swell: swell, shrink: shrink };
    }
  };

  var unitMode = "imperial";
  var unitListeners = [];
  var tableRegistry = [];

  function labelFor(kind) {
    var pair = LABELS[kind];
    if (!pair) return "";
    return unitMode === "imperial" ? pair[0] : pair[1];
  }

  function paintUnitLabels() {
    document.querySelectorAll("[data-unit-text]").forEach(function (el) {
      el.textContent = labelFor(el.getAttribute("data-unit-text"));
    });
    var imperialBtn = document.querySelector('[data-set-unit="imperial"]');
    var metricBtn = document.querySelector('[data-set-unit="metric"]');
    if (imperialBtn) imperialBtn.setAttribute("aria-pressed", unitMode === "imperial" ? "true" : "false");
    if (metricBtn) metricBtn.setAttribute("aria-pressed", unitMode === "metric" ? "true" : "false");
  }

  function setUnit(next, opts) {
    opts = opts || {};
    var prev = unitMode;
    if (next !== "imperial" && next !== "metric") next = "imperial";
    if (prev !== next && opts.convert !== false) {
      document.querySelectorAll("[data-unit-kind]").forEach(function (el) {
        var n = num(el.value);
        if (!Number.isFinite(n)) return;
        var kind = el.getAttribute("data-unit-kind");
        el.value = String(round(convert(n, kind, prev, next), DIGITS[kind] == null ? 2 : DIGITS[kind]));
      });
      tableRegistry.forEach(function (t) { t.convert(prev, next); });
    }
    unitMode = next;
    paintUnitLabels();
    if (!opts.silent) unitListeners.forEach(function (fn) { fn(next, prev); });
  }

  function table(el, opts) {
    var seed = (opts.seed && opts.seed.length) ? opts.seed : [blank()];
    var data = seed.map(copyRow);

    function normalize(r) {
      var n = {};
      opts.columns.forEach(function (c) {
        var present = r && r[c.key] != null;
        var raw = present ? r[c.key] : (c.value != null ? c.value : "");
        if (c.type === "select" && (raw === "" || raw == null)) {
          var o = (c.options && c.options[0]) || "";
          raw = typeof o === "string" ? o : (o.value || "");
        }
        n[c.key] = raw == null ? "" : raw;
      });
      return n;
    }
    function blank() { return normalize({}); }
    function copyRow(r) { return normalize(r); }
    function seedRows() { return seed.map(copyRow); }

    function render() {
      el.classList.add("ltable");
      el.setAttribute("data-table", opts.id);
      el.innerHTML = data.map(function (row, i) {
        var cells = opts.columns.map(function (c) {
          var val = row[c.key] == null ? "" : row[c.key];
          if (c.type === "select") {
            var options = c.options.map(function (o) {
              var value = typeof o === "string" ? o : o.value;
              var label = typeof o === "string" ? o : o.label;
              return '<option value="' + esc(value) + '"' + (String(value) === String(val) ? " selected" : "") + ">" + esc(label) + "</option>";
            }).join("");
            return '<label class="mini">' + esc(c.label) + '<select data-k="' + esc(c.key) + '" data-i="' + i + '">' + options + "</select></label>";
          }
          var step = c.step ? ' step="' + c.step + '"' : "";
          var min = c.min != null ? ' min="' + c.min + '"' : "";
          var mode = c.type === "number" ? ' inputmode="decimal"' : "";
          return '<label class="mini">' + esc(c.label) + '<input data-k="' + esc(c.key) + '" data-i="' + i + '" type="' + (c.type || "text") + '"' + step + min + mode + ' value="' + esc(val) + '" placeholder="' + esc(c.placeholder || "") + '"></label>';
        }).join("");
        var amt = "";
        if (opts.amount) {
          var value = opts.amount(row);
          var shown = opts.money === false ? fmt(value, opts.digits == null ? 2 : opts.digits) : money(value);
          amt = '<div class="mini amt"><span>' + esc(opts.amountLabel || "Amount") + '</span><strong data-amt>' + esc(shown) + "</strong></div>";
        }
        return '<div class="lrow">' + cells + amt + '<button type="button" class="icon-x" data-del="' + i + '">Remove</button></div>';
      }).join("") + '<button type="button" class="btn btn-ghost btn-add" data-add>' + esc(opts.addLabel || "Add row") + "</button>";

      el.querySelectorAll("input, select").forEach(function (inp) {
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      el.querySelector("[data-add]").addEventListener("click", function () {
        data.push(blank());
        render();
        emit();
      });
      el.querySelectorAll("[data-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          data.splice(Number(btn.getAttribute("data-del")), 1);
          if (!data.length) data.push(blank());
          render();
          emit();
        });
      });
    }

    function sync(e) {
      var i = Number(e.target.getAttribute("data-i"));
      var k = e.target.getAttribute("data-k");
      if (!data[i]) return;
      data[i][k] = e.target.value;
      if (opts.amount) {
        var strong = e.target.closest(".lrow").querySelector("[data-amt]");
        var value = opts.amount(data[i]);
        strong.textContent = opts.money === false ? fmt(value, opts.digits == null ? 2 : opts.digits) : money(value);
      }
      emit();
    }

    var listeners = [];
    function emit() { listeners.forEach(function (fn) { fn(); }); }

    function rows() {
      return data.map(function (r) {
        var n = copyRow(r);
        if (opts.amount) n.amount = opts.amount(r);
        return n;
      });
    }
    function setRows(next) {
      data = (next && next.length ? next : seedRows()).map(copyRow);
      render();
    }
    function convertUnits(from, to) {
      data.forEach(function (r) {
        opts.columns.forEach(function (c) {
          if (!c.unitKind) return;
          var n = num(r[c.key]);
          if (!Number.isFinite(n)) return;
          r[c.key] = String(round(convert(n, c.unitKind, from, to), DIGITS[c.unitKind] == null ? 2 : DIGITS[c.unitKind]));
        });
      });
      render();
    }

    render();
    var api = {
      id: opts.id,
      rows: rows,
      setRows: setRows,
      seedRows: seedRows,
      convert: convertUnits,
      onChange: function (fn) { listeners.push(fn); }
    };
    tableRegistry.push(api);
    return api;
  }

  function store(key) {
    var full = "tea3:" + key;
    var tables = [];
    function read() {
      try { return JSON.parse(localStorage.getItem(full) || "{}"); }
      catch (e) { return {}; }
    }
    function write() {
      var data = {
        unit: unitMode,
        fields: {},
        tables: {}
      };
      document.querySelectorAll("[data-save]").forEach(function (el) {
        if (!el.id) return;
        data.fields[el.id] = el.type === "checkbox" ? el.checked : el.value;
      });
      tables.forEach(function (t) { data.tables[t.id] = t.rows().map(function (r) {
        var c = {};
        Object.keys(r).forEach(function (k) { if (k !== "amount") c[k] = r[k]; });
        return c;
      }); });
      try { localStorage.setItem(full, JSON.stringify(data)); } catch (e) {}
    }
    function restore() {
      var data = read();
      if (data.unit) setUnit(data.unit, { convert: false, silent: true });
      if (data.fields) {
        Object.keys(data.fields).forEach(function (id) {
          var el = document.getElementById(id);
          if (!el) return;
          if (el.type === "checkbox") el.checked = !!data.fields[id];
          else el.value = data.fields[id];
        });
      }
      if (data.tables) {
        tables.forEach(function (t) {
          if (data.tables[t.id] && data.tables[t.id].length) t.setRows(data.tables[t.id]);
        });
      }
    }
    function bind() {
      document.addEventListener("input", function (e) {
        if (e.target.matches("[data-save], .ltable input, .ltable select")) write();
      });
      document.addEventListener("change", function (e) {
        if (e.target.matches("[data-save], .ltable input, .ltable select")) write();
      });
    }
    function clear() {
      try { localStorage.removeItem(full); } catch (e) {}
    }
    return {
      bind: bind,
      restore: restore,
      write: write,
      clear: clear,
      attach: function (t) { tables.push(t); }
    };
  }

  function fillStats(el, stats) {
    el.innerHTML = stats.map(function (s) {
      return "<div class=\"stat\"><b>" + esc(s.value) + "</b><span>" + esc(s.label) + "</span>" +
        (s.sub ? "<em>" + esc(s.sub) + "</em>" : "") + "</div>";
    }).join("");
  }

  function fillSheet(el, sheet) {
    if (!sheet) { el.innerHTML = ""; return; }
    var last = sheet.columns.length - 1;
    var head = "<tr>" + sheet.columns.map(function (c, i) {
      return "<th" + (i === last ? ' class="num"' : "") + ">" + esc(c) + "</th>";
    }).join("") + "</tr>";
    var body = sheet.rows.map(function (r) {
      return "<tr>" + r.map(function (c, i) {
        return "<td" + (i === last ? ' class="num"' : "") + ">" + esc(c) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    var totals = (sheet.totals || []).map(function (t) {
      return "<tr class=\"total\"><td>" + esc(t[0]) + "</td><td class=\"num\" colspan=\"" + (sheet.columns.length - 1) + "\">" + esc(t[1]) + "</td></tr>";
    }).join("");
    el.innerHTML = '<div class="sheet"><table><thead>' + head + "</thead><tbody>" + body + totals + "</tbody></table></div>";
  }

  function fillList(el, items) {
    el.innerHTML = items.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("");
  }

  function banner(el, level, title, text) {
    el.className = "banner " + level;
    el.hidden = false;
    el.innerHTML = "<strong>" + esc(title) + "</strong>" + (text ? "<p>" + esc(text) + "</p>" : "");
  }

  function showError(el, message) {
    if (!el) return;
    if (!message) { el.hidden = true; el.textContent = ""; return; }
    el.hidden = false;
    el.textContent = message;
  }

  function csv(filename, rows) {
    var text = rows.map(function (r) {
      return r.map(function (cell) {
        var s = String(cell == null ? "" : cell);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\n");
    var blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function printReport(opts) {
    var rootEl = document.getElementById("tea-print");
    if (!rootEl) return;
    var meta = (opts.meta || []).map(function (pair) {
      return "<div><strong>" + esc(pair[0]) + ":</strong> " + esc(pair[1] || "—") + "</div>";
    }).join("");
    var tables = (opts.tables || []).map(function (t) {
      var last = t.columns.length - 1;
      var head = "<tr>" + t.columns.map(function (c, i) {
        return "<th" + (i === last ? ' class="num"' : "") + ">" + esc(c) + "</th>";
      }).join("") + "</tr>";
      var body = t.rows.map(function (r) {
        return "<tr>" + r.map(function (c, i) {
          return "<td" + (i === last ? ' class="num"' : "") + ">" + esc(c) + "</td>";
        }).join("") + "</tr>";
      }).join("");
      return "<h3>" + esc(t.title || "") + "</h3><table><thead>" + head + "</thead><tbody>" + body + "</tbody></table>";
    }).join("");
    var totals = (opts.totals || []).map(function (t) {
      return "<tr><td>" + esc(t[0]) + "</td><td class=\"num\">" + esc(t[1]) + "</td></tr>";
    }).join("");
    var notes = (opts.notes || []).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("");
    rootEl.innerHTML =
      '<div class="bar"></div>' +
      '<div class="brandline">The Excavation Academy · Field Tools</div>' +
      "<h2>" + esc(opts.title) + "</h2>" +
      (opts.subtitle ? "<p>" + esc(opts.subtitle) + "</p>" : "") +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin:8px 0 12px;">' + meta + "</div>" +
      tables +
      (totals ? '<table style="margin-top:8px;"><tbody>' + totals + "</tbody></table>" : "") +
      (notes ? "<ul>" + notes + "</ul>" : "") +
      '<p style="margin-top:14px;font-size:11px;">Results are estimates for planning. Have a qualified person check the figures, the drawings, and the ground before you price the work or dig. Call 811 or your local one-call before you dig.</p>';
    window.print();
  }

  function toast(msg) {
    var t = document.getElementById("tea-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "tea-toast";
      t.className = "toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  function val(id) { var el = document.getElementById(id); return el ? el.value : ""; }
  function nval(id) { return num(val(id)); }
  function checked(id) { var el = document.getElementById(id); return !!(el && el.checked); }

  function applyTheme(mode) {
    document.body.classList.toggle("light", mode === "light");
    try { localStorage.setItem("tea-theme", mode); } catch (e) {}
    var btn = document.querySelector("[data-theme]");
    if (btn) btn.textContent = mode === "light" ? "Dark" : "Light";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "light" ? "#e8edf2" : "#12161c");
  }

  function mount() {
    if (!document.body) return;
    var saved = "dark";
    try { saved = localStorage.getItem("tea-theme") || "dark"; } catch (e) {}
    applyTheme(saved === "light" ? "light" : "dark");
    var themeBtn = document.querySelector("[data-theme]");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        applyTheme(document.body.classList.contains("light") ? "dark" : "light");
      });
    }
    document.querySelectorAll("[data-set-unit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setUnit(btn.getAttribute("data-set-unit"), { convert: true });
        try { document.dispatchEvent(new CustomEvent("tea-unit")); } catch (e) {}
      });
    });
    paintUnitLabels();
    var search = document.getElementById("tool-search");
    if (search) {
      var cards = Array.prototype.slice.call(document.querySelectorAll("[data-tool-card]"));
      var groups = Array.prototype.slice.call(document.querySelectorAll("[data-tool-group]"));
      var count = document.getElementById("tool-count");
      var empty = document.getElementById("tool-empty");
      function isFieldTool(card) {
        return (card.getAttribute("href") || "").indexOf("http") !== 0;
      }
      function applySearch() {
        var q = search.value.trim().toLowerCase();
        cards.forEach(function (card) {
          var hay = (card.getAttribute("data-search") || "").toLowerCase();
          card.hidden = !!(q && hay.indexOf(q) === -1);
        });
        groups.forEach(function (g) {
          var visible = Array.prototype.some.call(g.querySelectorAll("[data-tool-card]"), function (c) { return !c.hidden; });
          g.hidden = !visible;
        });
        var n = cards.filter(function (c) { return isFieldTool(c) && !c.hidden; }).length;
        if (count) count.textContent = String(n);
        if (empty) empty.hidden = cards.some(function (c) { return !c.hidden; });
      }
      search.addEventListener("input", applySearch);
      applySearch();
    }
  }

  function unitWord() { return labelFor("volume"); }
  function lengthWord() { return labelFor("length"); }

  root.TEA = {
    num: num,
    round: round,
    fmt: fmt,
    money: money,
    esc: esc,
    formulas: formulas,
    convert: convert,
    table: table,
    store: store,
    fillStats: fillStats,
    fillSheet: fillSheet,
    fillList: fillList,
    banner: banner,
    showError: showError,
    csv: csv,
    printReport: printReport,
    toast: toast,
    val: val,
    nval: nval,
    checked: checked,
    setUnit: setUnit,
    unit: function () { return unitMode; },
    label: labelFor,
    onUnit: function (fn) { unitListeners.push(fn); },
    mount: mount,
    loadsFor: loadsFor
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
