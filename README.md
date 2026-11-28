# LabSim Studio — İnteraktif Sanal Laboratuvar Simülasyonu

Tarayıcı üzerinden çalışan, sıfır bağımlılıklı (HTML5 Canvas + CSS + JavaScript) etkileşimli kimya ve bilim laboratuvarı simülasyonu.

## Özellikler
- **Cam Malzemeler:** Beher (250 mL), Erlenmayer (250 mL), Deney Tüpü (50 mL), Mezür (100 mL), Büret (50 mL, musluk kontrollü), Saat Camı.
- **Kimyasallar & Reaktifler:** Asitler (`HCl`, `H₂SO₄`, `CH₃COOH`), Bazlar (`NaOH`, `NH₃`), Tuzlar (`CuSO₄`, `KMnO₄`, `AgNO₃`, `NaCl`, `KI`, `H₂O₂`), İndikatörler (Fenolftalein, Metil Oranj, Evrensel İndikatör), Çözücüler (`H₂O`, `C₂H₅OH`), Katılar/Metaller (`CaCO₃`, `NaHCO₃`, `Mg`, `Zn`, `Na`, `Fe`).
- **Laboratuvar Makineleri & Ölçüm Aletleri:** Bunsen Beki (Alev testi destekli), Manyetik Karıştırıcı & Hotplate, Dijital Hassas Terazi (Dara almalı), Laboratuvar Santrifüjü, UV-Vis Spektrofotometre, Statif Ayak, Dijital pH Metre, Sıcaklık Probu ve Kronometre.
- **6 Rehberli Deney:** Asit-Baz Titrasyonu, Çökelme & Santrifüj, Karbonat Köpürmesi & Terazi, H₂O₂ Katalitik Parçalanması, Alev Testi ve UV-Vis Spektrofotometri.

## Yerel Çalıştırma
- Doğrudan `index.html` dosyasını tarayıcıda açabilir veya Windows PowerShell üzerinden yerel sunucuyu başlatabilirsiniz:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File server.ps1 -Port 8080
```
Ardından tarayıcınızda `http://localhost:8080/` adresini açın.
