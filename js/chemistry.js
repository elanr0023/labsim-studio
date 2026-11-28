// LabSim Studio — Gerçek Zamanlı Kimyasal Tepkime, pH, Renk, Termodinamik ve Spektroskopi Motoru

window.LAB_CHEM = (() => {
  const { CHEMICALS } = window.LAB_DATA;

  function createVesselState(template, x, y, uid) {
    return {
      uid,
      templateId: template.id,
      name: template.name,
      kind: 'vessel',
      shape: template.shape,
      capacity: template.capacity,
      tareMass: template.tareMass,
      width: template.width,
      height: template.height,
      isBurette: Boolean(template.isBurette),
      buretteOpen: false,
      x,
      y,
      temp: 22.0,
      ph: 7.0,
      volume: 0,
      mass: template.tareMass,
      contents: {}, // chemId -> amount (mL for liquid, g/equiv mL for solid)
      precipitates: [], // { name, formula, color, amount, settled: 0..1 }
      gasRate: 0,       // 0..1 intensity of bubbling
      gasLabel: '',
      steamRate: 0,
      sparkTimer: 0,
      sloshAngle: 0,
      sloshVel: 0,
      stirAngle: 0,
      stirSpeed: 0,
      liquidColor: 'rgba(186, 230, 253, 0.42)',
      flameColor: null,
      reactedPairs: new Set(),
      complexColor: null
    };
  }

  function addChemical(vessel, chemId, amount) {
    const chem = CHEMICALS[chemId];
    if (!chem || amount <= 0) return { added: 0, overflow: false };

    const available = Math.max(0, vessel.capacity - vessel.volume);
    // Katılar hacmi küçük oranda artırır
    const volFactor = chem.state === 'solid' ? 0.35 : 1.0;
    const maxAddable = available / volFactor;
    const actual = Math.min(amount, maxAddable);
    const overflow = actual < amount - 0.01;

    if (actual > 0.001) {
      vessel.contents[chemId] = (vessel.contents[chemId] || 0) + actual;
      vessel.sloshVel += (Math.random() - 0.5) * 0.14;
    }

    recalculate(vessel);
    return { added: actual, overflow };
  }

  function transfer(source, target, requestedAmount) {
    if (!source || !target || source.uid === target.uid) return 0;
    const totalLiquidAndSolid = getTotalContentAmount(source);
    if (totalLiquidAndSolid <= 0.01) return 0;

    const amountToMove = requestedAmount === 'all'
      ? totalLiquidAndSolid
      : Math.min(totalLiquidAndSolid, Number(requestedAmount) || 0);

    if (amountToMove <= 0) return 0;
    const availableCap = Math.max(0, target.capacity - target.volume);
    const actualMove = Math.min(amountToMove, availableCap);
    if (actualMove <= 0.01) return 0;

    const fraction = actualMove / totalLiquidAndSolid;

    // İçerikleri oransal aktar
    for (const [chemId, qty] of Object.entries(source.contents)) {
      const moved = qty * fraction;
      if (moved > 0.0005) {
        target.contents[chemId] = (target.contents[chemId] || 0) + moved;
        source.contents[chemId] -= moved;
        if (source.contents[chemId] <= 0.001) delete source.contents[chemId];
      }
    }

    // Çökeltiyi de kısmen aktar
    if (source.precipitates.length > 0) {
      for (const p of source.precipitates) {
        const moveP = p.amount * fraction * (1 - p.settled * 0.5);
        if (moveP > 0.01) {
          p.amount -= moveP;
          const existing = target.precipitates.find(tp => tp.formula === p.formula);
          if (existing) {
            existing.amount += moveP;
            existing.settled = Math.min(existing.settled, 0.2);
          } else {
            target.precipitates.push({ ...p, amount: moveP, settled: 0.1 });
          }
        }
      }
      source.precipitates = source.precipitates.filter(p => p.amount > 0.02);
    }

    // Sıcaklık karışımı (termal denge)
    const targetVolBefore = Math.max(1, target.volume);
    target.temp = (target.temp * targetVolBefore + source.temp * actualMove) / (targetVolBefore + actualMove);
    target.sloshVel += 0.18;
    source.sloshVel -= 0.1;

    recalculate(source);
    recalculate(target);
    return actualMove;
  }

  function getTotalContentAmount(vessel) {
    let sum = 0;
    for (const qty of Object.values(vessel.contents)) sum += qty;
    return sum;
  }

  function parseRgba(str) {
    if (!str) return [186, 230, 253, 0.4];
    if (str.startsWith('#')) {
      const hex = str.slice(1);
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return [r, g, b, 0.9];
    }
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (!m) return [186, 230, 253, 0.45];
    const parts = m[1].split(',').map(Number);
    return [parts[0] || 200, parts[1] || 220, parts[2] || 240, parts[3] ?? 0.5];
  }

  function universalIndicatorColor(ph) {
    if (ph < 2) return 'rgba(220, 38, 38, 0.82)';
    if (ph < 4) return 'rgba(249, 115, 22, 0.82)';
    if (ph < 6) return 'rgba(234, 179, 8, 0.80)';
    if (ph < 8) return 'rgba(34, 197, 94, 0.78)';
    if (ph < 10) return 'rgba(6, 182, 212, 0.80)';
    if (ph < 12) return 'rgba(37, 99, 235, 0.82)';
    return 'rgba(126, 34, 206, 0.86)';
  }

  function recalculate(vessel) {
    let vol = 0;
    let mass = vessel.tareMass;
    let acidEquiv = 0;
    let baseEquiv = 0;
    let flameColor = null;

    let rSum = 0, gSum = 0, bSum = 0, aSum = 0, colorWeight = 0;

    for (const [chemId, qty] of Object.entries(vessel.contents)) {
      const c = CHEMICALS[chemId];
      if (!c || qty <= 0) continue;

      if (c.state === 'solid') {
        vol += qty * 0.35;
        mass += qty * c.density * 0.5;
      } else {
        vol += qty;
        mass += qty * c.density;
      }

      if (c.acidBase === 'acid') {
        acidEquiv += qty * c.strength * c.molarity;
      } else if (c.acidBase === 'base') {
        baseEquiv += qty * c.strength * c.molarity;
      }

      if (c.flameColor) flameColor = c.flameColor;

      if (c.state === 'liquid' && !c.isIndicator) {
        const [r, g, b, a] = parseRgba(c.color);
        const w = qty * (a > 0.6 ? 2.5 : 1.0);
        rSum += r * w;
        gSum += g * w;
        bSum += b * w;
        aSum += a * w;
        colorWeight += w;
      }
    }

    // Çökelti kütlesini ekle
    for (const p of vessel.precipitates) {
      mass += p.amount * 1.15;
    }

    vessel.volume = Math.min(vessel.capacity, vol);
    vessel.mass = mass;
    vessel.flameColor = flameColor;

    // pH hesaplama
    const liquidVolL = Math.max(0.005, vol / 1000);
    const netEquiv = acidEquiv - baseEquiv;
    let ph = 7.0;
    if (netEquiv > 0.00005) {
      const hConc = Math.min(2.0, netEquiv / liquidVolL);
      ph = Math.max(0.2, Math.min(6.95, -Math.log10(hConc)));
    } else if (netEquiv < -0.00005) {
      const ohConc = Math.min(2.0, Math.abs(netEquiv) / liquidVolL);
      const poh = Math.max(0.2, -Math.log10(ohConc));
      ph = Math.min(13.8, Math.max(7.05, 14 - poh));
    } else if (vessel.contents.CuSO4 && !vessel.contents.NaOH) {
      ph = 4.9;
    }
    vessel.ph = Number(ph.toFixed(2));

    // Sıvı rengi ve indikatörler
    let finalColor = colorWeight > 0
      ? `rgba(${Math.round(rSum / colorWeight)}, ${Math.round(gSum / colorWeight)}, ${Math.round(bSum / colorWeight)}, ${Math.min(0.88, Math.max(0.38, aSum / colorWeight)).toFixed(2)})`
      : 'rgba(186, 230, 253, 0.35)';

    if (vessel.complexColor) {
      finalColor = vessel.complexColor;
    }

    if (vessel.contents.UniversalIndicator > 0.05) {
      finalColor = universalIndicatorColor(vessel.ph);
    } else if (vessel.contents.Phenolphthalein > 0.05) {
      if (vessel.ph >= 8.2) {
        const intensity = Math.min(0.88, 0.45 + (vessel.ph - 8.2) * 0.14);
        finalColor = `rgba(236, 72, 153, ${intensity.toFixed(2)})`;
      }
    } else if (vessel.contents.MethylOrange > 0.05) {
      if (vessel.ph < 3.2) finalColor = 'rgba(239, 68, 68, 0.82)';
      else if (vessel.ph < 4.5) finalColor = 'rgba(249, 115, 22, 0.80)';
      else finalColor = 'rgba(250, 204, 21, 0.78)';
    }

    vessel.liquidColor = finalColor;
  }

  function addPrecipitate(vessel, name, formula, color, amount) {
    const existing = vessel.precipitates.find(p => p.formula === formula);
    if (existing) {
      existing.amount += amount;
      existing.settled = Math.max(0, existing.settled - 0.15);
    } else {
      vessel.precipitates.push({ name, formula, color, amount, settled: 0.08 });
    }
  }

  // Her animasyon karesinde tepkimeleri ve termodinamiği çalıştır
  function stepVessel(vessel, dt, ambientTemp, heatInputWatt, stirRpm, onEvent) {
    const c = vessel.contents;
    let activeGas = 0;
    let gasLabel = '';

    // Karıştırma hız faktörü (tepkimeleri hızlandırır)
    const stirBoost = 1 + (stirRpm / 600);
    const tempBoost = Math.max(1, 1 + (vessel.temp - 22) / 40);
    const rateScale = dt * stirBoost * tempBoost;

    // 1. Kuvvetli/Zayıf Asit + Baz Nötralleşmesi
    const acids = ['HCl', 'H2SO4', 'CH3COOH'].filter(k => c[k] > 0.05);
    const bases = ['NaOH', 'NH3'].filter(k => c[k] > 0.05);
    if (acids.length > 0 && bases.length > 0) {
      const aKey = acids[0];
      const bKey = bases[0];
      const reactQty = Math.min(c[aKey], c[bKey], 28 * rateScale);
      if (reactQty > 0.01) {
        c[aKey] -= reactQty;
        c[bKey] -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 1.8;
        vessel.temp += reactQty * 0.22;
        if (c[aKey] < 0.05) delete c[aKey];
        if (c[bKey] < 0.05) delete c[bKey];

        const tag = `neut_${aKey}_${bKey}`;
        if (!vessel.reactedPairs.has(tag)) {
          vessel.reactedPairs.add(tag);
          onEvent({
            type: 'reaction',
            vessel,
            message: `${CHEMICALS[aKey].formula} + ${CHEMICALS[bKey].formula} asit-baz nötralleşmesi gerçekleşti (Ekzotermik).`,
            equation: `${CHEMICALS[aKey].formula} + ${CHEMICALS[bKey].formula} → Tuz + H₂O  (ΔH < 0)`
          });
        }
      }
    }

    // 2. Gümüş Nitrat + Klorür / İyodür Çökelmesi
    if (c.AgNO3 > 0.05 && (c.NaCl > 0.05 || c.HCl > 0.05)) {
      const clKey = c.NaCl > 0.05 ? 'NaCl' : 'HCl';
      const reactQty = Math.min(c.AgNO3, c[clKey], 35 * rateScale);
      if (reactQty > 0.02) {
        c.AgNO3 -= reactQty;
        c[clKey] -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 1.5;
        if (c.AgNO3 < 0.05) delete c.AgNO3;
        if (c[clKey] < 0.05) delete c[clKey];
        addPrecipitate(vessel, 'Gümüş Klorür', 'AgCl↓', '#f8fafc', reactQty * 0.55);
        if (!vessel.reactedPairs.has('agcl')) {
          vessel.reactedPairs.add('agcl');
          onEvent({
            type: 'reaction',
            vessel,
            message: 'Beyaz süt görünümünde Gümüş Klorür (AgCl) çökeltisi oluştu!',
            equation: `AgNO₃(aq) + ${CHEMICALS[clKey].formula}(aq) → AgCl(k)↓ + NO₃⁻`
          });
        }
      }
    }

    if (c.AgNO3 > 0.05 && c.KI > 0.05) {
      const reactQty = Math.min(c.AgNO3, c.KI, 35 * rateScale);
      if (reactQty > 0.02) {
        c.AgNO3 -= reactQty;
        c.KI -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 1.5;
        if (c.AgNO3 < 0.05) delete c.AgNO3;
        if (c.KI < 0.05) delete c.KI;
        addPrecipitate(vessel, 'Gümüş İyodür', 'AgI↓', '#fde047', reactQty * 0.55);
        if (!vessel.reactedPairs.has('agi')) {
          vessel.reactedPairs.add('agi');
          onEvent({
            type: 'reaction',
            vessel,
            message: 'Parlak sarı Gümüş İyodür (AgI) çökeltisi oluştu!',
            equation: 'AgNO₃(aq) + KI(aq) → AgI(k)↓ + KNO₃(aq)'
          });
        }
      }
    }

    // 3. Bakır(II) Sülfat + NaOH -> Cu(OH)2 çökelmesi
    if (c.CuSO4 > 0.05 && c.NaOH > 0.05) {
      const reactQty = Math.min(c.CuSO4, c.NaOH, 30 * rateScale);
      if (reactQty > 0.02) {
        c.CuSO4 -= reactQty;
        c.NaOH -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 1.5;
        if (c.CuSO4 < 0.05) delete c.CuSO4;
        if (c.NaOH < 0.05) delete c.NaOH;
        addPrecipitate(vessel, 'Bakır(II) Hidroksit', 'Cu(OH)₂↓', '#0284c7', reactQty * 0.6);
        if (!vessel.reactedPairs.has('cuoh2')) {
          vessel.reactedPairs.add('cuoh2');
          onEvent({
            type: 'reaction',
            vessel,
            message: 'Mavi jelatinimsi Bakır(II) Hidroksit çökeltisi oluştu!',
            equation: 'CuSO₄(aq) + 2NaOH(aq) → Cu(OH)₂(k)↓ + Na₂SO₄(aq)'
          });
        }
      }
    }

    // CuSO4 + NH3 -> Koyu safir mavisi Tetraaminbakır(II) kompleksi
    if (c.CuSO4 > 0.05 && c.NH3 > 0.05) {
      vessel.complexColor = 'rgba(29, 78, 216, 0.90)';
      if (!vessel.reactedPairs.has('cunh3')) {
        vessel.reactedPairs.add('cunh3');
        onEvent({
          type: 'reaction',
          vessel,
          message: 'Koyu safir mavisi Tetraaminbakır(II) kompleksi oluştu!',
          equation: '[Cu(H₂O)₆]²⁺ + 4NH₃ → [Cu(NH₃)₄(H₂O)₂]²⁺ + 4H₂O'
        });
      }
    } else if (!c.CuSO4) {
      vessel.complexColor = null;
    }

    // 4. Karbonat + Asit -> CO2 gazı köpürmesi + kütle kaybı
    const carbKey = c.CaCO3 > 0.05 ? 'CaCO3' : (c.NaHCO3 > 0.05 ? 'NaHCO3' : null);
    if (carbKey && acids.length > 0) {
      const aKey = acids[0];
      const reactQty = Math.min(c[carbKey], c[aKey], 6.5 * rateScale);
      if (reactQty > 0.01) {
        c[carbKey] -= reactQty * 0.45;
        c[aKey] -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 0.6; // CO2 uçtuğu için toplam kütle azalır!
        if (carbKey === 'NaHCO3') vessel.temp = Math.max(8, vessel.temp - reactQty * 0.35);
        else vessel.temp += reactQty * 0.08;
        activeGas = Math.max(activeGas, 0.92);
        gasLabel = 'CO₂↑ (Karbondioksit)';
        if (c[carbKey] < 0.05) delete c[carbKey];
        if (c[aKey] < 0.05) delete c[aKey];

        const tag = `carb_${carbKey}_${aKey}`;
        if (!vessel.reactedPairs.has(tag)) {
          vessel.reactedPairs.add(tag);
          onEvent({
            type: 'reaction',
            vessel,
            message: `${CHEMICALS[carbKey].formula} asitle tepkimeye girerek CO₂ gazı çıkarıyor! Kütle azalmasını terazide izleyebilirsiniz.`,
            equation: `${CHEMICALS[carbKey].formula} + ${CHEMICALS[aKey].formula} → Tuz + H₂O + CO₂↑`
          });
        }
      }
    }

    // 5. Aktif Metaller (Mg, Zn, Fe) + Asit -> H2 gazı
    const metalKey = c.Mg > 0.05 ? 'Mg' : (c.Zn > 0.05 ? 'Zn' : (c.Fe > 0.05 ? 'Fe' : null));
    if (metalKey && acids.length > 0) {
      const aKey = acids[0];
      const speed = metalKey === 'Mg' ? 4.5 : (metalKey === 'Zn' ? 2.8 : 1.6);
      const reactQty = Math.min(c[metalKey], c[aKey], speed * rateScale);
      if (reactQty > 0.01) {
        c[metalKey] -= reactQty * 0.35;
        c[aKey] -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 0.85;
        vessel.temp += reactQty * 0.45;
        activeGas = Math.max(activeGas, metalKey === 'Mg' ? 0.85 : 0.6);
        gasLabel = 'H₂↑ (Hidrojen)';
        if (c[metalKey] < 0.05) delete c[metalKey];
        if (c[aKey] < 0.05) delete c[aKey];

        const tag = `metal_${metalKey}_${aKey}`;
        if (!vessel.reactedPairs.has(tag)) {
          vessel.reactedPairs.add(tag);
          onEvent({
            type: 'reaction',
            vessel,
            message: `${CHEMICALS[metalKey].name} asitte çözünerek H₂ gazı ve ısı açığa çıkarıyor.`,
            equation: `${metalKey}(k) + 2H⁺(aq) → ${metalKey}²⁺(aq) + H₂(g)↑`
          });
        }
      }
    }

    // 6. Demir + CuSO4 yer değiştirme
    if (c.Fe > 0.05 && c.CuSO4 > 0.05) {
      const reactQty = Math.min(c.Fe, c.CuSO4, 3.0 * rateScale);
      if (reactQty > 0.01) {
        c.Fe -= reactQty * 0.3;
        c.CuSO4 -= reactQty;
        c.H2O = (c.H2O || 0) + reactQty * 0.9;
        addPrecipitate(vessel, 'Metalik Bakır', 'Cu↓', '#b45309', reactQty * 0.45);
        if (c.Fe < 0.05) delete c.Fe;
        if (c.CuSO4 < 0.05) delete c.CuSO4;
        if (!vessel.reactedPairs.has('fecuso4')) {
          vessel.reactedPairs.add('fecuso4');
          onEvent({
            type: 'reaction',
            vessel,
            message: 'Demir, bakır iyonlarını indirgeyerek kızıl-kahve bakır çökeltisi oluşturdu!',
            equation: 'Fe(k) + CuSO₄(aq) → FeSO₄(aq) + Cu(k)↓'
          });
        }
      }
    }

    // 7. Sodyum Metal + Su / Sulu Çözelti (Çok Şiddetli!)
    const hasWaterSource = c.H2O > 0.5 || c.HCl > 0.5 || c.H2SO4 > 0.5 || c.CH3COOH > 0.5 || c.CuSO4 > 0.5;
    if (c.Na > 0.05 && hasWaterSource) {
      const reactQty = Math.min(c.Na, 6.0 * dt);
      c.Na -= reactQty * 0.6;
      if (c.H2O > 0.5) c.H2O -= Math.min(c.H2O, reactQty * 0.4);
      c.NaOH = (c.NaOH || 0) + reactQty * 1.2;
      vessel.temp = Math.min(115, vessel.temp + reactQty * 4.5);
      vessel.sparkTimer = 0.6;
      activeGas = 1.0;
      gasLabel = 'H₂↑ + Buhar (ŞİDDETLİ!)';
      if (c.Na < 0.05) delete c.Na;
      if (!vessel.reactedPairs.has('na_water')) {
        vessel.reactedPairs.add('na_water');
        onEvent({
          type: 'danger',
          vessel,
          message: 'DİKKAT! Sodyum metali su ile şiddetli tepkimeye girdi — kıvılcım, H₂ gazı ve yüksek ısı!',
          equation: '2Na(k) + 2H₂O(s) → 2NaOH(aq) + H₂(g)↑  (Çok Ekzotermik!)'
        });
      }
    }

    // 8. H2O2 + KI Katalitik Parçalanma
    if (c.H2O2 > 0.1 && c.KI > 0.05) {
      const reactQty = Math.min(c.H2O2, 12 * rateScale);
      c.H2O2 -= reactQty;
      c.H2O = (c.H2O || 0) + reactQty * 0.88;
      vessel.temp = Math.min(98, vessel.temp + reactQty * 0.9);
      activeGas = Math.max(activeGas, 0.98);
      gasLabel = 'O₂↑ (Yoğun Oksijen)';
      if (c.H2O2 < 0.1) delete c.H2O2;
      if (!vessel.reactedPairs.has('h2o2_ki')) {
        vessel.reactedPairs.add('h2o2_ki');
        onEvent({
          type: 'reaction',
          vessel,
          message: 'Potasyum iyodür katalizörlüğünde H₂O₂ hızla oksijen gazına ve suya parçalanıyor!',
          equation: '2H₂O₂(aq) —(I⁻)→ 2H₂O(s) + O₂(g)↑ + Isı'
        });
      }
    }

    // 9. KMnO4 + H2O2 Redoks
    if (c.KMnO4 > 0.05 && c.H2O2 > 0.05) {
      const reactQty = Math.min(c.KMnO4, c.H2O2, 10 * rateScale);
      c.KMnO4 -= reactQty;
      c.H2O2 -= reactQty;
      c.H2O = (c.H2O || 0) + reactQty * 1.4;
      addPrecipitate(vessel, 'Mangan Dioksit', 'MnO₂↓', '#78350f', reactQty * 0.3);
      activeGas = Math.max(activeGas, 0.72);
      gasLabel = 'O₂↑';
      if (c.KMnO4 < 0.05) delete c.KMnO4;
      if (c.H2O2 < 0.05) delete c.H2O2;
      if (!vessel.reactedPairs.has('kmno4_h2o2')) {
        vessel.reactedPairs.add('kmno4_h2o2');
        onEvent({
          type: 'reaction',
          vessel,
          message: 'Permanganatın mor rengi açılarak O₂ gazı ve kahverengi MnO₂ oluştu!',
          equation: '2MnO₄⁻ + 3H₂O₂ → 2MnO₂↓ + 3O₂↑ + 2H₂O + 2OH⁻'
        });
      }
    }

    // Termodinamik: Isıtıcı girişi ve ortama soğuma
    if (vessel.volume > 0.5) {
      const heatCap = Math.max(15, vessel.volume * 0.9);
      if (heatInputWatt > 0) {
        vessel.temp += (heatInputWatt / heatCap) * dt * 2.2;
      }
      // Newton soğuma yasası
      vessel.temp += (ambientTemp - vessel.temp) * 0.035 * dt;
    } else {
      vessel.temp += (ambientTemp - vessel.temp) * 0.15 * dt;
    }

    // Kaynama kontrolü
    const hasEthanol = (c.C2H5OH || 0) > (vessel.volume * 0.4);
    const bp = hasEthanol ? 78.4 : 100.0;
    if (vessel.volume > 1 && vessel.temp >= bp) {
      vessel.temp = Math.min(bp + 1.2, vessel.temp);
      vessel.steamRate = 0.95;
      activeGas = Math.max(activeGas, 0.75);
      if (!gasLabel) gasLabel = hasEthanol ? 'Etanol Buharı' : 'Su Buharı (Kaynıyor)';
      // Yavaş buharlaşma
      const evap = 0.8 * dt;
      for (const k of ['H2O', 'C2H5OH']) {
        if (c[k] > 0.5) {
          c[k] -= Math.min(c[k], evap);
          if (c[k] < 0.1) delete c[k];
        }
      }
    } else if (vessel.temp > 62 && vessel.volume > 1) {
      vessel.steamRate = (vessel.temp - 62) / 45;
    } else {
      vessel.steamRate = 0;
    }

    vessel.gasRate = activeGas;
    vessel.gasLabel = gasLabel;
    if (vessel.sparkTimer > 0) vessel.sparkTimer = Math.max(0, vessel.sparkTimer - dt);

    // Çökeltiler zamanla yavaşça dibe çöker (karıştırma yoksa)
    for (const p of vessel.precipitates) {
      if (stirRpm > 80) {
        p.settled = Math.max(0.05, p.settled - 0.35 * dt);
      } else {
        p.settled = Math.min(1.0, p.settled + 0.04 * dt);
      }
    }

    // Sıvı çalkalanma sönümleme
    const springForce = -vessel.sloshAngle * 14 - vessel.sloshVel * 3.5;
    vessel.sloshVel += springForce * dt;
    vessel.sloshAngle += vessel.sloshVel * dt;

    recalculate(vessel);
  }

  // UV-Vis Spektrofotometre (Beer-Lambert benzetimi)
  function getSpectroReading(vessel, wavelengthNm) {
    if (!vessel || vessel.volume < 1) {
      return { abs: 0.0, trans: 100.0 };
    }
    const c = vessel.contents;
    let abs = 0.02; // temel cam/su absorbansı
    const vol = Math.max(1, vessel.volume);

    if (c.CuSO4 > 0) {
      const concFactor = (c.CuSO4 / vol) * 1.4;
      const dist = Math.abs(wavelengthNm - 635) / 85;
      abs += concFactor * Math.exp(-dist * dist) * 1.35;
    }
    if (c.KMnO4 > 0) {
      const concFactor = (c.KMnO4 / vol) * 2.2;
      const dist = Math.abs(wavelengthNm - 525) / 60;
      abs += concFactor * Math.exp(-dist * dist) * 1.85;
    }
    if (vessel.complexColor) {
      const dist = Math.abs(wavelengthNm - 610) / 70;
      abs += 1.45 * Math.exp(-dist * dist);
    }
    if (c.Phenolphthalein > 0 && vessel.ph >= 8.2) {
      const dist = Math.abs(wavelengthNm - 553) / 45;
      abs += 1.2 * Math.exp(-dist * dist);
    }
    if (c.MethylOrange > 0) {
      const peak = vessel.ph < 3.5 ? 508 : 464;
      const dist = Math.abs(wavelengthNm - peak) / 55;
      abs += 0.95 * Math.exp(-dist * dist);
    }
    // Bulanık çökelti ışığı saçtığı için yüksek absorbans
    if (vessel.precipitates.length > 0) {
      const suspended = vessel.precipitates.reduce((acc, p) => acc + p.amount * (1 - p.settled * 0.6), 0);
      abs += Math.min(1.2, suspended * 0.06);
    }

    abs = Math.min(2.999, Math.max(0.0, abs));
    const trans = Math.pow(10, -abs) * 100;
    return { abs, trans };
  }

  return {
    createVesselState,
    addChemical,
    transfer,
    recalculate,
    stepVessel,
    getSpectroReading
  };
})();
