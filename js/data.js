// LabSim Studio — Kapsamlı Laboratuvar Veritabanı (Malzemeler, Kimyasallar, Cihazlar ve Deneyler)

window.LAB_DATA = (() => {
  const GLASSWARE = [
    {
      id: 'beaker_250',
      name: 'Beher (250 mL)',
      category: 'glassware',
      subCategory: 'Cam Kaplar',
      kind: 'vessel',
      shape: 'beaker',
      capacity: 250,
      tareMass: 112.5,
      width: 96,
      height: 118,
      icon: '🧪',
      desc: 'Genel karıştırma, ısıtma ve çözelti hazırlama kabı.'
    },
    {
      id: 'erlenmeyer_250',
      name: 'Erlenmayer (250 mL)',
      category: 'glassware',
      subCategory: 'Cam Kaplar',
      kind: 'vessel',
      shape: 'erlenmeyer',
      capacity: 250,
      tareMass: 128.0,
      width: 102,
      height: 126,
      icon: '⚗️',
      desc: 'Titrasyon ve çalkalama gerektiren tepkimeler için konik kap.'
    },
    {
      id: 'test_tube',
      name: 'Deney Tüpü (50 mL)',
      category: 'glassware',
      subCategory: 'Cam Kaplar',
      kind: 'vessel',
      shape: 'test_tube',
      capacity: 50,
      tareMass: 24.2,
      width: 44,
      height: 122,
      icon: '🧫',
      desc: 'Küçük ölçekli tepkimeler, santrifüj ve alev testi için.'
    },
    {
      id: 'grad_cylinder',
      name: 'Mezür / Ölçü Silindiri (100 mL)',
      category: 'glassware',
      subCategory: 'Cam Kaplar',
      kind: 'vessel',
      shape: 'cylinder',
      capacity: 100,
      tareMass: 86.4,
      width: 54,
      height: 148,
      icon: '📏',
      desc: 'Hassas sıvı hacmi ölçümü için dereceli silindir.'
    },
    {
      id: 'burette',
      name: 'Büret (50 mL)',
      category: 'glassware',
      subCategory: 'Titrasyon & Özel',
      kind: 'vessel',
      shape: 'burette',
      capacity: 50,
      tareMass: 65.0,
      width: 46,
      height: 168,
      isBurette: true,
      icon: '💧',
      desc: 'Alt musluklu hassas titrasyon ve damla damla akış kabı.'
    },
    {
      id: 'watch_glass',
      name: 'Saat Camı (Katı/Örnek)',
      category: 'glassware',
      subCategory: 'Titrasyon & Özel',
      kind: 'vessel',
      shape: 'watch_glass',
      capacity: 30,
      tareMass: 32.0,
      width: 92,
      height: 44,
      icon: '🍽️',
      desc: 'Katı numuneleri tartma, buharlaştırma ve inceleme camı.'
    }
  ];

  const CHEMICALS = {
    // Çözücüler
    H2O: {
      id: 'H2O', name: 'Saf Su', formula: 'H₂O', group: 'Çözücüler',
      state: 'liquid', density: 1.00, color: 'rgba(186, 230, 253, 0.42)',
      pHContribution: 7, strength: 0, molarity: 55.5,
      flameColor: null, peakNm: null,
      desc: 'Deiyonize saf laboratuvar suyu.'
    },
    C2H5OH: {
      id: 'C2H5OH', name: 'Etanol (%96)', formula: 'C₂H₅OH', group: 'Çözücüler',
      state: 'liquid', density: 0.79, color: 'rgba(224, 242, 254, 0.35)',
      pHContribution: 7, strength: 0, molarity: 17.1, flammable: true, boilingPoint: 78.4,
      flameColor: '#60a5fa', peakNm: null,
      desc: 'Uçucu organik çözücü ve yakıt (78.4 °C kaynama).'
    },

    // Asitler
    HCl: {
      id: 'HCl', name: 'Hidroklorik Asit (1M)', formula: 'HCl', group: 'Asitler',
      state: 'liquid', density: 1.02, color: 'rgba(226, 232, 240, 0.42)',
      pHContribution: 0.5, strength: 1.0, acidBase: 'acid', molarity: 1.0,
      flameColor: null, peakNm: null,
      desc: 'Kuvvetli mineral asit. Metalleri ve karbonatları çözer.'
    },
    H2SO4: {
      id: 'H2SO4', name: 'Sülfürik Asit (1M)', formula: 'H₂SO₄', group: 'Asitler',
      state: 'liquid', density: 1.06, color: 'rgba(241, 245, 249, 0.46)',
      pHContribution: 0.3, strength: 2.0, acidBase: 'acid', molarity: 1.0,
      flameColor: null, peakNm: null,
      desc: 'İki değerli kuvvetli asit. Ekzotermik tepkimeler verir.'
    },
    CH3COOH: {
      id: 'CH3COOH', name: 'Asetik Asit (1M)', formula: 'CH₃COOH', group: 'Asitler',
      state: 'liquid', density: 1.01, color: 'rgba(248, 250, 252, 0.40)',
      pHContribution: 2.6, strength: 0.35, acidBase: 'acid', molarity: 1.0,
      flameColor: null, peakNm: null,
      desc: 'Zayıf organik asit (sirke asidi).'
    },

    // Bazlar
    NaOH: {
      id: 'NaOH', name: 'Sodyum Hidroksit (1M)', formula: 'NaOH', group: 'Bazlar',
      state: 'liquid', density: 1.04, color: 'rgba(226, 232, 240, 0.44)',
      pHContribution: 13.7, strength: 1.0, acidBase: 'base', molarity: 1.0,
      flameColor: '#facc15', peakNm: null,
      desc: 'Kuvvetli baz (kostik soda). Alevde parlak sarı verir.'
    },
    NH3: {
      id: 'NH3', name: 'Amonyak Çözeltisi (1M)', formula: 'NH₃', group: 'Bazlar',
      state: 'liquid', density: 0.99, color: 'rgba(224, 242, 254, 0.40)',
      pHContribution: 11.4, strength: 0.4, acidBase: 'base', molarity: 1.0,
      flameColor: null, peakNm: null,
      desc: 'Zayıf baz, bakır iyonlarıyla koyu mavi kompleks oluşturur.'
    },

    // Tuzlar & Reaktif Çözeltiler
    CuSO4: {
      id: 'CuSO4', name: 'Bakır(II) Sülfat (0.5M)', formula: 'CuSO₄', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.08, color: 'rgba(14, 165, 233, 0.72)',
      pHContribution: 4.8, strength: 0, molarity: 0.5,
      flameColor: '#10b981', peakNm: 635,
      desc: 'Canlı mavi çözelti. Alevde zümrüt yeşili renk verir.'
    },
    KMnO4: {
      id: 'KMnO4', name: 'Potasyum Permanganat', formula: 'KMnO₄', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.02, color: 'rgba(147, 51, 234, 0.85)',
      pHContribution: 7.0, strength: 0, molarity: 0.1,
      flameColor: '#c084fc', peakNm: 525,
      desc: 'Koyu mor kuvvetli yükseltgen. Alevde lila/eflatun renk verir.'
    },
    AgNO3: {
      id: 'AgNO3', name: 'Gümüş Nitrat (0.5M)', formula: 'AgNO₃', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.07, color: 'rgba(226, 232, 240, 0.42)',
      pHContribution: 6.5, strength: 0, molarity: 0.5,
      flameColor: null, peakNm: null,
      desc: 'Halojenür iyonlarıyla (Cl⁻, I⁻) hemen çökelme verir.'
    },
    NaCl: {
      id: 'NaCl', name: 'Sodyum Klorür (1M)', formula: 'NaCl', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.04, color: 'rgba(203, 213, 225, 0.42)',
      pHContribution: 7.0, strength: 0, molarity: 1.0,
      flameColor: '#facc15', peakNm: null,
      desc: 'Nötr tuz çözeltisi. Alev testinde yoğun sarı Na çizgisi.'
    },
    KI: {
      id: 'KI', name: 'Potasyum İyodür (1M)', formula: 'KI', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.11, color: 'rgba(254, 249, 195, 0.35)',
      pHContribution: 7.0, strength: 0, molarity: 1.0,
      flameColor: '#c084fc', peakNm: null,
      desc: 'H₂O₂ bozunmasında katalizör; Ag⁺ ile sarı AgI çökeltisi verir.'
    },
    H2O2: {
      id: 'H2O2', name: 'Hidrojen Peroksit (%15)', formula: 'H₂O₂', group: 'Tuzlar & Reaktifler',
      state: 'liquid', density: 1.05, color: 'rgba(219, 234, 254, 0.45)',
      pHContribution: 5.5, strength: 0, molarity: 4.4,
      flameColor: null, peakNm: null,
      desc: 'KI ile temas ettiğinde hızlı O₂ gazı ve ısı açığa çıkarır.'
    },

    // İndikatörler
    Phenolphthalein: {
      id: 'Phenolphthalein', name: 'Fenolftalein İndikatörü', formula: 'C₂₀H₁₄O₄', group: 'İndikatörler',
      state: 'liquid', density: 0.90, color: 'rgba(241, 245, 249, 0.38)',
      pHContribution: 7.0, strength: 0, isIndicator: 'phenolphthalein', molarity: 0.03,
      desc: 'pH < 8.2 renksiz, pH ≥ 8.2 canlı pembe-fuşya döner.'
    },
    MethylOrange: {
      id: 'MethylOrange', name: 'Metil Oranj İndikatörü', formula: 'C₁₄H₁₄N₃NaO₃S', group: 'İndikatörler',
      state: 'liquid', density: 1.00, color: 'rgba(249, 115, 22, 0.78)',
      pHContribution: 7.0, strength: 0, isIndicator: 'methyl_orange', molarity: 0.01,
      desc: 'pH < 3.1 kırmızı, pH > 4.4 sarı-turuncu olur.'
    },
    UniversalIndicator: {
      id: 'UniversalIndicator', name: 'Evrensel İndikatör', formula: 'pH-İnd', group: 'İndikatörler',
      state: 'liquid', density: 0.95, color: 'rgba(34, 197, 94, 0.75)',
      pHContribution: 7.0, strength: 0, isIndicator: 'universal', molarity: 0.02,
      desc: 'Tüm pH aralığında (1-14) gökkuşağı renk skalası gösterir.'
    },

    // Katılar & Metaller
    CaCO3: {
      id: 'CaCO3', name: 'Kalsiyum Karbonat (Toz)', formula: 'CaCO₃', group: 'Katılar & Metaller',
      state: 'solid', density: 2.71, color: '#f8fafc',
      pHContribution: 8.5, strength: 0.2, molarity: 10.0,
      flameColor: '#fb923c',
      desc: 'Beyaz toz katı. Asitlerle yoğun CO₂ köpürmesi yapar.'
    },
    NaHCO3: {
      id: 'NaHCO3', name: 'Sodyum Bikarbonat', formula: 'NaHCO₃', group: 'Katılar & Metaller',
      state: 'solid', density: 2.20, color: '#f1f5f9',
      pHContribution: 8.3, strength: 0.25, molarity: 8.0,
      flameColor: '#facc15',
      desc: 'Yemek sodası. Asitlerle köpürür ve ortamı soğutur.'
    },
    Mg: {
      id: 'Mg', name: 'Magnezyum Şerit', formula: 'Mg', group: 'Katılar & Metaller',
      state: 'solid', density: 1.74, color: '#cbd5e1',
      pHContribution: 7.0, strength: 0, molarity: 12.0,
      flameColor: '#ffffff',
      desc: 'Aktif metal. Asitlerle H₂ gazı çıkarır, parlak beyaz yanar.'
    },
    Zn: {
      id: 'Zn', name: 'Çinko Granül', formula: 'Zn', group: 'Katılar & Metaller',
      state: 'solid', density: 7.14, color: '#94a3b8',
      pHContribution: 7.0, strength: 0, molarity: 12.0,
      flameColor: '#67e8f9',
      desc: 'Asitlerle düzenli hidrojen (H₂) kabarcıkları üretir.'
    },
    Na: {
      id: 'Na', name: 'Sodyum Metal Parçası', formula: 'Na', group: 'Katılar & Metaller',
      state: 'solid', density: 0.97, color: '#e2e8f0',
      pHContribution: 14.0, strength: 0, molarity: 15.0,
      flameColor: '#facc15',
      desc: 'DİKKAT: Su ile şiddetli ekzotermik tepkime ve kıvılcım verir!'
    },
    Fe: {
      id: 'Fe', name: 'Demir Tozu', formula: 'Fe', group: 'Katılar & Metaller',
      state: 'solid', density: 7.87, color: '#475569',
      pHContribution: 7.0, strength: 0, molarity: 12.0,
      flameColor: '#f59e0b',
      desc: 'Manyetik karıştırıcıya duyarlı; CuSO₄ ile yer değiştirme verir.'
    }
  };

  const MACHINES = [
    {
      id: 'bunsen_burner',
      name: 'Bunsen Beki (Isıtıcı)',
      category: 'machines',
      kind: 'machine',
      machineType: 'burner',
      width: 112,
      height: 92,
      icon: '🔥',
      desc: 'Kapları ısıtmak, kaynatmak ve alev testi yapmak için ayarlanabilir gaz beki.'
    },
    {
      id: 'magnetic_stirrer',
      name: 'Manyetik Karıştırıcı & Hotplate',
      category: 'machines',
      kind: 'machine',
      machineType: 'stirrer',
      width: 138,
      height: 68,
      icon: '🌀',
      desc: 'Manyetik balık ile çözeltileri karıştırır ve hassas ısıtma sağlar.'
    },
    {
      id: 'analytical_balance',
      name: 'Dijital Hassas Terazi (0.01g)',
      category: 'machines',
      kind: 'machine',
      machineType: 'balance',
      width: 142,
      height: 66,
      icon: '⚖️',
      desc: 'Üzerine konulan kabın ve içindeki maddelerin anlık kütlesini tartar. Dara sıfırlamalı.'
    },
    {
      id: 'centrifuge',
      name: 'Laboratuvar Santrifüjü',
      category: 'machines',
      kind: 'machine',
      machineType: 'centrifuge',
      width: 148,
      height: 118,
      icon: '🎡',
      desc: 'Deney tüpündeki süspansiyon ve çökeltileri yüksek RPM ile saniyeler içinde dibe çöktürür.'
    },
    {
      id: 'spectrophotometer',
      name: 'UV-Vis Spektrofotometre',
      category: 'machines',
      kind: 'machine',
      machineType: 'spectro',
      width: 164,
      height: 110,
      icon: '🌈',
      desc: 'Çözelti renginin seçilen dalga boyundaki (380-750 nm) Absorbans ve %Geçirgenlik değerini ölçer.'
    },
    {
      id: 'retort_stand',
      name: 'Statif Ayak & Büret Kıskacı',
      category: 'machines',
      kind: 'machine',
      machineType: 'stand',
      width: 110,
      height: 196,
      icon: '🗜️',
      desc: 'Büret veya deney tüpünü yüksekte sabitleyerek altına beher yerleştirmeyi sağlar.'
    }
  ];

  const SENSORS = [
    {
      id: 'ph_meter',
      name: 'Dijital pH Metre Probu',
      category: 'sensors',
      kind: 'sensor',
      sensorType: 'ph',
      width: 94,
      height: 98,
      icon: '🧪',
      desc: 'Herhangi bir kabın içine veya yanına getirildiğinde anlık pH (0-14) ölçer.'
    },
    {
      id: 'thermometer',
      name: 'Dijital Sıcaklık Probu',
      category: 'sensors',
      kind: 'sensor',
      sensorType: 'temp',
      width: 82,
      height: 98,
      icon: '🌡️',
      desc: 'Çözelti sıcaklığını °C ve Kelvin cinsinden hassas ölçer.'
    },
    {
      id: 'stopwatch',
      name: 'Dijital Laboratuvar Kronometresi',
      category: 'sensors',
      kind: 'sensor',
      sensorType: 'stopwatch',
      width: 114,
      height: 76,
      icon: '⏱️',
      desc: 'Tepkime sürelerini ve santrifüj zamanlamasını ölçmek için kronometre.'
    }
  ];

  const EXPERIMENTS = [
    {
      id: 'titration',
      title: '1. Asit-Baz Titrasyonu (Fenolftalein)',
      tag: 'Analitik Kimya',
      desc: 'Erlenmayerdeki asit çözeltisine büretten damla damla baz ekleyerek dönüm noktasında pembe renk oluşumunu gözlemleyin.',
      steps: [
        'Erlenmayerin içine Fenolftalein indikatörü ekleyin (veya hazır kuruluma bakın).',
        'Büretteki NaOH çözeltisini altındaki Erlenmayer üzerine "Büreti Damlat" ile ekleyin.',
        'pH değeri 8.2 üzerine çıktığında çözeltinin canlı pembeye döndüğünü gözlemleyin!'
      ],
      setup: 'titration'
    },
    {
      id: 'precipitation',
      title: '2. Çökelme & Santrifüj ile Ayrıştırma',
      tag: 'İnorganik Kimya',
      desc: 'Gümüş nitrat ile sodyum klorürü tepkimeye sokarak beyaz AgCl çökeltisi oluşturun ve santrifüjle dibe çöktürün.',
      steps: [
        'AgNO₃ bulunan deney tüpüne NaCl ekleyin.',
        'Bulutlu beyaz AgCl çökeltisinin oluştuğunu gözlemleyin.',
        'Deney tüpünü Santrifüj cihazının üzerine sürükleyip 4000 RPM çalıştırın.'
      ],
      setup: 'precipitation'
    },
    {
      id: 'gas_mass',
      title: '3. Karbonat Köpürmesi & Terazi Ölçümü',
      tag: 'Stokiyometri',
      desc: 'Hassas terazi üzerinde CaCO₃ + HCl tepkimesi gerçekleştirin ve CO₂ gazı çıkışıyla kütle azalmasını izleyin.',
      steps: [
        'Hassas terazi üzerindeki beherde CaCO₃ tozu bulunur. Teraziyi inceleyin.',
        'Pipet ile veya dökerek behere HCl (Hidroklorik Asit) ekleyin.',
        'Şiddetli CO₂ kabarcıklarını ve gaz çıkışıyla birlikte terazideki kütle değişimini izleyin.'
      ],
      setup: 'gas_mass'
    },
    {
      id: 'elephant_catalyst',
      title: '4. H₂O₂ Katalitik Parçalanması (O₂ Çıkışı)',
      tag: 'Kataliz & Termodinamik',
      desc: 'Hidrojen peroksit çözeltisine Potasyum İyodür (KI) ekleyerek hızlı oksijen çıkışı ve sıcaklık artışını ölçün.',
      steps: [
        'Beherdeki H₂O₂ çözeltisine Dijital Sıcaklık Probunu yaklaştırın.',
        'KI çözeltisini beherin içine dökün.',
        'Yoğun O₂ köpürmesini ve ekzotermik sıcaklık sıçramasını gözlemleyin.'
      ],
      setup: 'elephant'
    },
    {
      id: 'flame_test',
      title: '5. Alev Testi ile Katyon Tayini',
      tag: 'Spektroskopi',
      desc: 'Farklı metal tuzlarını (NaCl, CuSO₄, KMnO₄) Bunsen beki alevine tutarak karakteristik emisyon renklerini keşfedin.',
      steps: [
        'Bunsen bekini "Mavi Alev" modunda açın.',
        'CuSO₄, NaCl veya KMnO₄ içeren bir kabı bek üzerine getirin ya da "Alev Testi" butonuna basın.',
        'Bakır için zümrüt yeşili, Sodyum için parlak sarı, Potasyum için lila alevi gözlemleyin.'
      ],
      setup: 'flame'
    },
    {
      id: 'spectro_beer',
      title: '6. UV-Vis Spektrofotometri Analizi',
      tag: 'Enstrümantal Analiz',
      desc: 'Bakır(II) Sülfat çözeltisini spektrofotometreye yerleştirip farklı dalga boylarında absorbans spektrumunu ölçün.',
      steps: [
        'Mavi CuSO₄ çözeltisi içeren kabı Spektrofotometre üzerine sürükleyin.',
        'Dalga boyunu 450 nm ve 635 nm arasında değiştirerek Absorbans değerini karşılaştırın.',
        'Çözeltiyi saf su ile seyreltip Absorbansın (Beer-Lambert Yasası) düştüğünü doğrulayın.'
      ],
      setup: 'spectro'
    }
  ];

  return { GLASSWARE, CHEMICALS, MACHINES, SENSORS, EXPERIMENTS };
})();
