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
