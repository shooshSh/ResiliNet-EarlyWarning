import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  title = 'ResiliNet.Dashboard';
  
  // --- BİLDİRİM VE TOAST DEĞİŞKENLERİ ---
  showAlert: boolean = false;
  alertData = { region: '', magnitude: '' };
  toastData: any;
  toastVisible: boolean = false;

  // GLOBAL RADAR İÇİN HAFIZA DEĞİŞKENİ
  lastSeenEarthquakeId: string = '';

  // --- HARİTA VE RİSK DEĞİŞKENLERİ ---
  private map: any;
  private riskCircle: any;
  isTriggering = false;
  contractStatus = 'Funds Pending...';
  statusColor = 'text-yellow-400';
  selectedRegion: string = 'System Ready - Select a Region';
  currentRiskLevel: number = 0;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private http: HttpClient,
    private cdr: ChangeDetectorRef 
  ) {}

  ngOnInit(): void {
    // 1. GERÇEK ZAMANLI KÜRESEL RADARI BAŞLAT (Her 30 saniyede bir dünyayı tarar)
    if (isPlatformBrowser(this.platformId)) {
      // Sistemi ilk açtığımızda son depremi hafızaya alması için bir kere çalıştır
      this.checkGlobalEarthquakes();
      
      // Sonra her 30 saniyede bir (30000 ms) yeni bir deprem var mı diye USGS'e sor
      setInterval(() => {
        this.checkGlobalEarthquakes();
      }, 30000); 

      // 2. HARİTAYI YÜKLE
      this.initMap();
    }
  }

  // --- ARKA PLAN RADAR FONKSİYONU ---
  checkGlobalEarthquakes() {
    // Tüm dünyadaki minimum 4.4 büyüklüğündeki en yeni 1 depremi getirir
    const globalUsgsUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=4.4&limit=1&orderby=time`;

    this.http.get(globalUsgsUrl).subscribe({
      next: (data: any) => {
        if (data.features && data.features.length > 0) {
          const latestEq = data.features[0];
          const newEqId = latestEq.id; // USGS'nin bu depreme verdiği benzersiz kimlik

          // Eğer sistemde daha önceden bir deprem hafızaya alınmışsa VE gelen yeni depremin ID'si hafızadakinden farklıysa = YENİ DEPREM OLDU DEMEKTİR!
          if (this.lastSeenEarthquakeId !== '' && this.lastSeenEarthquakeId !== newEqId) {
            
            const mag = latestEq.properties.mag;
            const place = latestEq.properties.place || "Unknown Region";

            // SİBER OYUN BİLDİRİMİNİ TETİKLE!
            this.alertData = { region: place, magnitude: `${mag.toFixed(1)} Mw` };
            this.showAlert = true;
            this.cdr.detectChanges(); // Arayüzü acil güncelle

            // Opsiyonel: Anlık bildirim sesi (siren yerine daha kısa bir uyarı sesi)
            const alertSound = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
            alertSound.play().catch(e => console.log("Ses engellendi:", e));

            // 8 saniye sonra bildirimi ekrandan kaldır
            setTimeout(() => {
              this.showAlert = false;
              this.cdr.detectChanges();
            }, 8000);
          }

          // Gördüğümüz son depremi hafızaya yaz ki bir dahaki 30 saniyede aynı depremi tekrar bildirmesin
          this.lastSeenEarthquakeId = newEqId;
        }
      },
      error: (err) => {
        console.error("Global Radar Hatası:", err);
      }
    });
  }

  // ... (Geri kalan goToToastLocation, triggerSmartContract ve initMap fonksiyonların tamamen AYNI kalacak, onlara dokunmuyoruz) ...

  goToToastLocation() {
    if (this.toastData && this.map) {
      this.map.flyTo([this.toastData.lat, this.toastData.lng], 10, {
        animate: true,
        duration: 1.5 
      });
    }
  }

  triggerSmartContract() {
    this.isTriggering = true;
    this.contractStatus = 'Awaiting Confirmation...';
    this.statusColor = 'text-blue-400';
    this.cdr.detectChanges(); 

    const payload = {
      region: this.selectedRegion, 
      riskLevel: this.currentRiskLevel 
    };

    this.http.post('http://localhost:5200/api/trigger-alert', payload).subscribe({
      next: (response: any) => {
        console.log("Contract Response:", response);
        
        if (response.actionTaken === false) {
           this.contractStatus = 'Low Risk - Funds Pending';
           this.statusColor = 'text-yellow-400';
           alert("Status: \n" + response.message);
        } 
        else {
           this.contractStatus = 'Funds Transferred! ✅';
           this.statusColor = 'text-green-400';
           
           setTimeout(() => {
             const explorerUrl = `https://eth-sepolia.blockscout.com/tx/${response.transactionHash}`;
             const userWantsToSee = window.confirm(
               `⚡ EMERGENCY FUNDS TRANSFERRED!\n\n` +
               `The system (Relayer) executed the transaction covering gas fees on your behalf.\n` +
               `TxHash: ${response.transactionHash}\n\n` +
               `Would you like to view this transaction verified on the blockchain explorer?`
             );
             
             if (userWantsToSee) {
               window.open(explorerUrl, '_blank');
             }
           }, 100);
        }

        this.isTriggering = false;
        this.cdr.detectChanges(); 
      },
      error: (error) => {
        console.error("API Error:", error);
        this.contractStatus = 'Connection Error! ❌';
        this.statusColor = 'text-red-500';
        this.isTriggering = false;
        this.cdr.detectChanges(); 
      }
    });
  }

  private async initMap(): Promise<void> {
    const L = await import('leaflet');
    this.map = L.map('map').setView([41.074, 28.246], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(this.map);

    this.riskCircle = L.circle([41.074, 28.246], {
      color: '#ef4444',
      fillColor: '#ef4444',
      fillOpacity: 0.3,
      radius: 3000
    }).addTo(this.map);

    // GERÇEK USGS DEPREM API ENTEGRASYONU
    this.map.on('click', (e: any) => {
      const realCoordinates = e.latlng.wrap(); 
      const lat = realCoordinates.lat;
      const lng = realCoordinates.lng;
      
      this.riskCircle.setLatLng([lat, lng]);
      
      const last24Hours = new Date();
      last24Hours.setHours(last24Hours.getHours() - 24);
      const starttime = last24Hours.toISOString(); 

      const usgsApiUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${lat}&longitude=${lng}&maxradiuskm=120&minmagnitude=2.0&limit=5&starttime=${starttime}`;

      this.selectedRegion = "Fetching Seismic Data...";
      this.currentRiskLevel = 0;
      this.cdr.detectChanges();

      this.http.get(usgsApiUrl).subscribe({
        next: (data: any) => {
          if (data.features && data.features.length > 0) {
            const latestEarthquake = data.features[0];
            const mag = latestEarthquake.properties.mag;
            const place = latestEarthquake.properties.place || "Unknown Region";
            
            const eqTime = new Date(latestEarthquake.properties.time).toLocaleString('en-US');
            const eqLat = latestEarthquake.geometry.coordinates[1]; 
            const eqLng = latestEarthquake.geometry.coordinates[0]; 

            this.toastData = {
              time: eqTime,
              place: place,
              mag: mag.toFixed(1),
              lat: eqLat,
              lng: eqLng
            };

            this.toastVisible = true;
            setTimeout(() => {
              this.toastVisible = false;
              this.cdr.detectChanges(); 
            }, 3000);

            this.currentRiskLevel = Math.min(Math.round((mag / 8) * 100), 100);
            this.selectedRegion = place;

            if (this.currentRiskLevel >= 70) {
               const siren = new Audio('https://actions.google.com/sounds/v1/alarms/red_alert.ogg');
               siren.play().catch(err => console.log("Browser blocked audio playback:", err));
            }

            this.riskCircle.bindPopup(`
              <div style="text-align: center; font-family: sans-serif;">
                <h3 style="color: ${this.currentRiskLevel >= 70 ? '#ef4444' : '#f59e0b'}; margin-bottom: 5px; font-weight: bold;">
                  ${this.currentRiskLevel >= 70 ? '⚠️ CRITICAL RISK (REAL DATA)' : '⚡ MODERATE RISK'}
                </h3>
                <p style="margin: 5px 0;"><b>Region:</b> ${place}</p>
                <p style="margin: 5px 0; color: #2563eb;"><b>Latest Magnitude:</b> ${mag.toFixed(1)} Mw</p>
                <p style="margin: 5px 0;"><b>Risk Score:</b> ${this.currentRiskLevel}%</p>
                <hr style="border: 0.5px solid #ccc;">
                <i style="font-size: 11px; color: #666;">
                  ${this.currentRiskLevel >= 70 ? 'Smart contract ready to trigger.' : 'Risk level normal.'}
                </i>
              </div>
            `).openPopup();

          } else {
            this.currentRiskLevel = 15; 
            this.selectedRegion = `Coordinates: ${lat.toFixed(2)}, ${lng.toFixed(2)} (Safe)`;
            
            this.riskCircle.bindPopup(`
              <div style="text-align: center; font-family: sans-serif;">
                <h3 style="color: #22c55e; margin-bottom: 5px; font-weight: bold;">✅ LOW RISK</h3>
                <p style="margin: 0; font-size: 14px;">No earthquakes <b>M2.0 or above</b> recorded in this area in the <b>last 24 hours</b>.</p>
              </div>
            `).openPopup();
          }
          this.cdr.detectChanges(); 
        },
        error: (err) => {
          console.error("USGS API Error:", err);
          this.selectedRegion = "API Connection Error";
          this.cdr.detectChanges();
        }
      });
    });

    this.riskCircle.bindPopup(`
      <div style="text-align: center; font-family: sans-serif;">
        <h3 style="color: #3b82f6; margin-bottom: 5px; font-weight: bold;">🌍 SYSTEM ACTIVE</h3>
        <p style="margin: 0;">Select a region on the map for real-time seismic data scanning.</p>
      </div>
    `).openPopup();
  }
}