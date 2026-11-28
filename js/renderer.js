// LabSim Studio — Yüksek DPI Canvas Laboratuvar Sahne Çizicisi

window.LAB_RENDERER = (() => {
  const particles = [];

  function spawnParticles(items) {
    for (const p of items) {
      if (particles.length < 450) particles.push(p);
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
    }
  }

  function drawScene(ctx, width, height, state) {
    ctx.clearRect(0, 0, width, height);

    const benchY = Math.round(height * 0.78);
    drawBackdrop(ctx, width, height, benchY, state);

    // Önce makineleri ve statifleri çiz (arka katman)
    for (const item of state.items) {
      if (item.kind === 'machine') {
        drawMachine(ctx, item, state);
      }
    }

    // Ardından cam kapları çiz
    for (const item of state.items) {
      if (item.kind === 'vessel') {
        drawVessel(ctx, item, state);
      }
    }

    // Sensörleri en üstte çiz (problar kapların içine uzanabilsin)
    for (const item of state.items) {
      if (item.kind === 'sensor') {
        drawSensor(ctx, item, state);
      }
    }

    // Aktif dökülme akışı çizgisi
    if (state.pourAnim && state.pourAnim.timer > 0) {
      drawPourStream(ctx, state.pourAnim);
    }

    // Partikülleri çiz (kabarcık, buhar, kıvılcım, damla)
    drawParticles(ctx);
  }

  function drawBackdrop(ctx, w, h, benchY, state) {
    // Duvar arka planı
    const wallGrad = ctx.createLinearGradient(0, 0, 0, benchY);
    wallGrad.addColorStop(0, '#0c1422');
    wallGrad.addColorStop(1, '#142033');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, benchY);

    // Hafif laboratuvar fayans ızgarası
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, benchY);
      ctx.stroke();
    }
    for (let y = 0; y < benchY; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Çeker ocak aktifse üstten havalandırma ışığı ve akış çizgileri
    if (state.fumeHood) {
      const hoodGrad = ctx.createLinearGradient(0, 0, 0, 90);
      hoodGrad.addColorStop(0, 'rgba(34, 197, 94, 0.14)');
      hoodGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = hoodGrad;
      ctx.fillRect(0, 0, w, 90);

      ctx.fillStyle = 'rgba(134, 239, 172, 0.65)';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.fillText('💨 ÇEKER OCAK AKTİF — GAZ TAHLİYESİ ÇALIŞIYOR', 18, 24);
    }

    // Epoksi laboratuvar tezgahı
    const benchGrad = ctx.createLinearGradient(0, benchY, 0, h);
    benchGrad.addColorStop(0, '#1e293b');
    benchGrad.addColorStop(0.08, '#172030');
    benchGrad.addColorStop(1, '#0b111c');
    ctx.fillStyle = benchGrad;
    ctx.fillRect(0, benchY, w, h - benchY);

    // Tezgah kenar parlaklığı
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, benchY, w, 4);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fillRect(0, benchY, w, 1.5);
  }

  function drawSelectionGlow(ctx, item, state) {
    const isSelected = state.selectedId === item.uid;
    const isDropTarget = state.dropTargetId === item.uid;
    if (!isSelected && !isDropTarget) return;

    ctx.save();
    ctx.strokeStyle = isDropTarget ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = isDropTarget ? 2.5 : 1.8;
    ctx.setLineDash(isDropTarget ? [6, 4] : [4, 4]);
    ctx.strokeRect(item.x - 6, item.y - 6, item.width + 12, item.height + 12);
    ctx.restore();
  }

  function drawMachine(ctx, m, state) {
    drawSelectionGlow(ctx, m, state);
    ctx.save();
    ctx.translate(m.x, m.y);
    const w = m.width;
    const h = m.height;

    if (m.machineType === 'burner') {
      // Bunsen beki tabanı
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(14, h - 18, w - 28, 16, 5);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(w / 2 - 14, h - 28, 28, 12);

      // Gaz girişi
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w - 14, h - 10);
      ctx.lineTo(w - 2, h - 10);
      ctx.stroke();

      // Namlu
      const barrelGrad = ctx.createLinearGradient(w / 2 - 8, 0, w / 2 + 8, 0);
      barrelGrad.addColorStop(0, '#64748b');
      barrelGrad.addColorStop(0.5, '#cbd5e1');
      barrelGrad.addColorStop(1, '#475569');
      ctx.fillStyle = barrelGrad;
      ctx.fillRect(w / 2 - 7, 26, 14, h - 52);

      // Alev çizimi
      if (m.burnerLevel > 0) {
        const flicker = Math.sin(performance.now() * 0.025) * 3;
        const flameH = m.burnerLevel === 2 ? 42 : 30;
        const overrideColor = m.activeFlameTestColor;

        // Dış alev
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(w / 2 - 8, 26);
        ctx.quadraticCurveTo(w / 2 - 14, 26 - flameH * 0.55, w / 2 + flicker * 0.4, 26 - flameH + flicker);
        ctx.quadraticCurveTo(w / 2 + 14, 26 - flameH * 0.55, w / 2 + 8, 26);
        ctx.closePath();
        if (overrideColor) {
          ctx.fillStyle = overrideColor;
          ctx.shadowColor = overrideColor;
          ctx.shadowBlur = 18;
        } else if (m.burnerLevel === 1) {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.88)';
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 14;
        } else {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 16;
        }
        ctx.fill();

        // İç koni
        ctx.beginPath();
        ctx.moveTo(w / 2 - 4, 26);
        ctx.quadraticCurveTo(w / 2, 26 - flameH * 0.6, w / 2 + 4, 26);
        ctx.fillStyle = m.burnerLevel === 2 ? 'rgba(224, 242, 254, 0.95)' : 'rgba(254, 240, 138, 0.9)';
        ctx.fill();
        ctx.restore();
      }

      // Etiket
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      const label = m.burnerLevel === 0 ? 'Bek: Kapalı' : (m.burnerLevel === 1 ? 'Sarı Alev' : 'Mavi Alev (Yüksek)');
      ctx.fillText(label, w / 2, h + 13);
    }

    else if (m.machineType === 'stirrer') {
      // Manyetik Karıştırıcı & Hotplate
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(0, 14, w, h - 14, 8);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Üst seramik ısıtma tablası
      const hotFactor = m.heatTemp > 30 ? Math.min(1, (m.heatTemp - 30) / 180) : 0;
      ctx.fillStyle = hotFactor > 0.05
        ? `rgb(${Math.round(180 + hotFactor * 75)}, ${Math.round(160 - hotFactor * 90)}, ${Math.round(160 - hotFactor * 120)})`
        : '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(10, 4, w - 20, 12, 4);
      ctx.fill();

      // Ön panel LCD & düğmeler
      ctx.fillStyle = '#071912';
      ctx.fillRect(14, 26, w - 28, 18);
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m.rpm} RPM | ${m.heatTemp}°C`, w / 2, 38);

      // Düğme görselleri
      ctx.fillStyle = m.rpm > 0 ? '#38bdf8' : '#64748b';
      ctx.beginPath();
      ctx.arc(32, h - 10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.heatTemp > 25 ? '#ef4444' : '#64748b';
      ctx.beginPath();
      ctx.arc(w - 32, h - 10, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    else if (m.machineType === 'balance') {
      // Dijital Hassas Terazi
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(0, 14, w, h - 14, 8);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Paslanmaz kefe
      const panGrad = ctx.createLinearGradient(16, 0, w - 16, 0);
      panGrad.addColorStop(0, '#94a3b8');
      panGrad.addColorStop(0.5, '#e2e8f0');
      panGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = panGrad;
      ctx.beginPath();
      ctx.roundRect(16, 5, w - 32, 8, 3);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(w / 2 - 8, 12, 16, 4);

      // LCD Ekran
      ctx.fillStyle = '#041f14';
      ctx.fillRect(14, 24, w - 28, 24);
      ctx.strokeStyle = '#15803d';
      ctx.strokeRect(14, 24, w - 28, 24);

      const reading = Math.max(-999, (m.rawMass || 0) - (m.tareOffset || 0));
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 13px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${reading.toFixed(2)} g`, w / 2, 41);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9px Segoe UI, sans-serif';
      ctx.fillText('ANALİTİK TERAZİ', w / 2, h - 4);
    }

    else if (m.machineType === 'centrifuge') {
      // Santrifüj Cihazı
      ctx.fillStyle = '#273549';
      ctx.beginPath();
      ctx.roundRect(0, 20, w, h - 20, 12);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Kapak & Rotor Penceresi
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(14, 4, w - 28, 24, 10);
      ctx.fill();
      ctx.strokeStyle = m.running ? '#38bdf8' : '#64748b';
      ctx.stroke();

      // Rotor dönüş çizgisi
      const cx = w / 2;
      const cy = 50;
      ctx.strokeStyle = '#475569';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.stroke();

      const angle = m.rotorAngle || 0;
      for (let i = 0; i < 4; i++) {
        const a = angle + (i * Math.PI) / 2;
        ctx.fillStyle = i === 0 && m.hasTube ? '#38bdf8' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ekran
      ctx.fillStyle = '#071912';
      ctx.fillRect(18, h - 32, w - 36, 20);
      ctx.fillStyle = m.running ? '#38bdf8' : '#4ade80';
      ctx.font = '700 10.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.running ? `DÖNÜYOR ${m.rpm} RPM` : `SANTRİFÜJ HAZIR`, w / 2, h - 18);
    }

    else if (m.machineType === 'spectro') {
      // UV-Vis Spektrofotometre
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(0, 18, w, h - 18, 10);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Küvet haznesi
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, 4, 46, 22);
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(14, 4, 46, 22);
      ctx.fillStyle = wavelengthToCss(m.wavelength || 550);
      ctx.fillRect(18, 12, 38, 4);

      // LCD Okuma
      ctx.fillStyle = '#071912';
      ctx.fillRect(68, 28, w - 80, 52);
      ctx.strokeStyle = '#15803d';
      ctx.strokeRect(68, 28, w - 80, 52);

      const reading = m.lastReading || { abs: 0, trans: 100 };
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 11px Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`λ: ${m.wavelength || 550} nm`, 74, 44);
      ctx.fillText(`Abs: ${reading.abs.toFixed(3)}`, 74, 59);
      ctx.fillText(`%T : ${reading.trans.toFixed(1)}%`, 74, 74);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9.5px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('UV-Vis SPEKTROFOTOMETRE', w / 2, h - 8);
    }

    else if (m.machineType === 'stand') {
      // Statif ayak ve büret kıskacı
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(8, h - 16, w - 16, 14, 4);
      ctx.fill();
      // Dikey çubuk
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(18, 8, 8, h - 22);
      // Kıskaç kolu
      ctx.fillStyle = '#64748b';
      ctx.fillRect(24, 34, w - 44, 7);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(w - 18, 37.5, 9, -Math.PI * 0.7, Math.PI * 0.7);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawVessel(ctx, v, state) {
    drawSelectionGlow(ctx, v, state);
    ctx.save();
    ctx.translate(v.x, v.y);

    const w = v.width;
    const h = v.height;

    // 1. Cam dış hat yolunu oluştur
    const buildGlassPath = () => {
      ctx.beginPath();
      if (v.shape === 'beaker' || v.shape === 'cylinder') {
        const r = v.shape === 'cylinder' ? 6 : 9;
        ctx.moveTo(4, 6);
        ctx.lineTo(8, 12);
        ctx.lineTo(8, h - r);
        ctx.quadraticCurveTo(8, h, 8 + r, h);
        ctx.lineTo(w - 8 - r, h);
        ctx.quadraticCurveTo(w - 8, h, w - 8, h - r);
        ctx.lineTo(w - 8, 12);
        ctx.lineTo(w - 4, 6);
      } else if (v.shape === 'erlenmeyer') {
        const neckW = w * 0.34;
        const leftN = (w - neckW) / 2;
        const rightN = leftN + neckW;
        ctx.moveTo(leftN - 3, 6);
        ctx.lineTo(leftN, 14);
        ctx.lineTo(leftN, h * 0.36);
        ctx.lineTo(6, h - 14);
        ctx.quadraticCurveTo(4, h, 16, h);
        ctx.lineTo(w - 16, h);
        ctx.quadraticCurveTo(w - 4, h, w - 6, h - 14);
        ctx.lineTo(rightN, h * 0.36);
        ctx.lineTo(rightN, 14);
        ctx.lineTo(rightN + 3, 6);
      } else if (v.shape === 'test_tube') {
        ctx.moveTo(4, 6);
        ctx.lineTo(7, 12);
        ctx.lineTo(7, h - w / 2);
        ctx.arc(w / 2, h - w / 2, w / 2 - 7, Math.PI, 0, true);
        ctx.lineTo(w - 7, 12);
        ctx.lineTo(w - 4, 6);
      } else if (v.shape === 'burette') {
        ctx.moveTo(w / 2 - 11, 6);
        ctx.lineTo(w / 2 - 9, 12);
        ctx.lineTo(w / 2 - 9, h - 32);
        ctx.lineTo(w / 2 - 3, h - 18);
        ctx.lineTo(w / 2 - 2, h);
        ctx.lineTo(w / 2 + 2, h);
        ctx.lineTo(w / 2 + 3, h - 18);
        ctx.lineTo(w / 2 + 9, h - 32);
        ctx.lineTo(w / 2 + 9, 12);
        ctx.lineTo(w / 2 + 11, 6);
      } else if (v.shape === 'watch_glass') {
        ctx.moveTo(4, 12);
        ctx.quadraticCurveTo(w / 2, h + 6, w - 4, 12);
        ctx.quadraticCurveTo(w / 2, h - 4, 4, 12);
      }
    };

    // Cam iç arka plan
    buildGlassPath();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.06)';
    ctx.fill();

    // 2. Sıvı & Katı dolumu (clip içinde)
    const fillRatio = Math.min(1, v.volume / v.capacity);
    if (fillRatio > 0.005) {
      ctx.save();
      buildGlassPath();
      ctx.clip();

      const usableTop = v.shape === 'burette' ? 14 : 18;
      const usableBottom = v.shape === 'burette' ? h - 28 : h - 2;
      const liquidHeight = (usableBottom - usableTop) * fillRatio;
      const surfaceY = usableBottom - liquidHeight;
      const slosh = Math.sin(v.sloshAngle) * Math.min(10, w * 0.12);

      ctx.beginPath();
      ctx.moveTo(0, surfaceY - slosh);
      ctx.quadraticCurveTo(w / 2, surfaceY + slosh * 0.4, w, surfaceY + slosh);
      ctx.lineTo(w, h + 10);
      ctx.lineTo(0, h + 10);
      ctx.closePath();
      ctx.fillStyle = v.liquidColor;
      ctx.fill();

      // Menisküs üst çizgisi
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, surfaceY - slosh);
      ctx.quadraticCurveTo(w / 2, surfaceY + slosh * 0.4 + 2, w, surfaceY + slosh);
      ctx.stroke();

      // Çökeltiler
      for (const p of v.precipitates) {
        const layerH = Math.min(26, 4 + p.amount * 0.45);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.35 + p.settled * 0.6;
        if (p.settled < 0.45) {
          // Süspansiyon bulutu
          ctx.fillRect(6, surfaceY + 4, w - 12, usableBottom - surfaceY);
        } else {
          // Dibe çökmüş katman
          ctx.fillRect(6, usableBottom - layerH, w - 12, layerH + 2);
        }
        ctx.globalAlpha = 1.0;
      }

      // Çözünmemiş katı parçacıkları (CaCO3, Mg, Zn, Na, Fe)
      const solids = Object.entries(v.contents).filter(([k, q]) => window.LAB_DATA.CHEMICALS[k]?.state === 'solid' && q > 0.1);
      for (let idx = 0; idx < solids.length; idx++) {
        const [chemId, qty] = solids[idx];
        const chem = window.LAB_DATA.CHEMICALS[chemId];
        ctx.fillStyle = chem.color;
        const count = Math.min(10, Math.ceil(qty / 2));
        for (let i = 0; i < count; i++) {
          const px = w * 0.25 + ((i * 17 + idx * 11) % Math.max(10, w * 0.5));
          const py = usableBottom - 4 - ((i * 5) % 6);
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Manyetik karıştırıcı balığı (eğer karıştırıcı üstündeyse)
      if (v.stirSpeed > 0) {
        const barW = Math.min(24, w * 0.32);
        const spinX = Math.cos(v.stirAngle) * (barW * 0.5);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w / 2 - spinX, usableBottom - 5);
        ctx.lineTo(w / 2 + spinX, usableBottom - 5);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 3. Cam parlaklık & dış çizgi
    buildGlassPath();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Sol cam yansıması
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const rx = v.shape === 'erlenmeyer' ? w * 0.36 : (v.shape === 'burette' ? w / 2 - 6 : 14);
    if (v.shape !== 'watch_glass') {
      ctx.moveTo(rx, 20);
      ctx.lineTo(rx, h - 22);
      ctx.stroke();
    }

    // Derecelendirme çizgileri
    if (v.shape !== 'watch_glass' && v.shape !== 'test_tube') {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const ty = h - 18 - ((h - 36) * i) / 5;
        ctx.beginPath();
        ctx.moveTo(w * 0.55, ty);
        ctx.lineTo(w * 0.55 + (i % 2 === 0 ? 12 : 7), ty);
        ctx.stroke();
      }
    }

    // Büret musluğu
    if (v.isBurette) {
      ctx.fillStyle = v.buretteOpen ? '#22c55e' : '#ef4444';
      ctx.fillRect(w / 2 - 10, h - 24, 20, 5);
    }

    // Kap alt etiketi (hacim + sıcaklık)
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    const shortName = v.name.split(' (')[0];
    ctx.fillText(shortName, w / 2, h + 13);
    if (v.volume > 0.1 || v.temp > 26) {
      ctx.fillStyle = v.temp > 55 ? '#fb923c' : '#94a3b8';
      ctx.font = '10px Consolas, monospace';
      ctx.fillText(`${v.volume.toFixed(0)}mL · ${v.temp.toFixed(1)}°C`, w / 2, h + 25);
    }

    ctx.restore();
  }

  function drawSensor(ctx, s, state) {
    drawSelectionGlow(ctx, s, state);
    ctx.save();
    ctx.translate(s.x, s.y);
    const w = s.width;
    const h = s.height;

    if (s.sensorType === 'ph') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(0, 0, w, 46, 8);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // LCD
      ctx.fillStyle = '#071912';
      ctx.fillRect(7, 7, w - 14, 24);
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(s.measuredPh != null ? `pH ${s.measuredPh.toFixed(2)}` : 'pH --.--', w / 2, 23);

      // Prob ucu
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w / 2, 46);
      ctx.lineTo(w / 2, h - 6);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(w / 2, h - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.sensorType === 'temp') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(0, 0, w, 40, 8);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#1a1204';
      ctx.fillRect(6, 6, w - 12, 24);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 11.5px Consolas, monospace';
      ctx.textAlign = 'center';
      const val = s.measuredTemp != null ? `${s.measuredTemp.toFixed(1)}°C` : `${state.ambientTemp.toFixed(1)}°C`;
      ctx.fillText(val, w / 2, 22);

      // Çelik prob
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, 40);
      ctx.lineTo(w / 2, h - 4);
      ctx.stroke();
    } else if (s.sensorType === 'stopwatch') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(0, 10, w, h - 10, 12);
      ctx.fill();
      ctx.strokeStyle = s.running ? '#22c55e' : '#64748b';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Üst tuş
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(w / 2 - 8, 2, 16, 8);

      ctx.fillStyle = '#071912';
      ctx.fillRect(10, 22, w - 20, 28);
      const t = s.elapsed || 0;
      const mins = String(Math.floor(t / 60)).padStart(2, '0');
      const secs = String(Math.floor(t % 60)).padStart(2, '0');
      const ds = Math.floor((t * 10) % 10);
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 13px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${mins}:${secs}.${ds}`, w / 2, 41);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9px Segoe UI, sans-serif';
      ctx.fillText(s.running ? 'ÇALIŞIYOR' : 'KRONOMETRE', w / 2, h - 8);
    }

    ctx.restore();
  }

  function drawPourStream(ctx, anim) {
    ctx.save();
    ctx.strokeStyle = anim.color || 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(anim.x1, anim.y1);
    ctx.quadraticCurveTo((anim.x1 + anim.x2) / 2, anim.y1 + 10, anim.x2, anim.y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(ctx) {
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'bubble') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'steam') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color || '#fde047';
        ctx.shadowColor = p.color || '#f97316';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'drop') {
        ctx.fillStyle = p.color || 'rgba(186, 230, 253, 0.9)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function wavelengthToCss(nm) {
    if (nm < 440) return '#8b5cf6';
    if (nm < 490) return '#3b82f6';
    if (nm < 520) return '#06b6d4';
    if (nm < 565) return '#22c55e';
    if (nm < 590) return '#eab308';
    if (nm < 625) return '#f97316';
    return '#ef4444';
  }

  return {
    drawScene,
    spawnParticles,
    updateParticles
  };
})();
