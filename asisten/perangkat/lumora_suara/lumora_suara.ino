// LUMORA di Waveshare ESP32-C6-Touch-LCD-1.69: telinga, mulut, layar, dan strip LED.
// Otaknya ada di asisten/server.py. Board hanya mengalirkan suara, karena tidak punya PSRAM.
// Board: ESP32C6 Dev Module, Flash 16MB, USB CDC On Boot: Enabled.
// Pustaka: GFX Library for Arduino, ArduinoJson, Adafruit NeoPixel.
#include <WiFi.h>
#include <Wire.h>
#include <ESP_I2S.h>
#include <ArduinoJson.h>
#include <Arduino_GFX_Library.h>
#include <Adafruit_NeoPixel.h>
#include <base64.h>
#include <freertos/stream_buffer.h>
#if __has_include("rahasia.h")
#include "rahasia.h"
#else
#include "rahasia.contoh.h"
#endif

// Pin dari contoh resmi Waveshare untuk board ini
enum { I2S_MCK = 19, I2S_BCK = 20, I2S_WS = 22, I2S_KELUAR = 23, I2S_MASUK = 21, SDA_ = 8, SCL_ = 7, SENTUH_INT = 11,
       LCD_MOSI_ = 2, LCD_CLK_ = 1, LCD_CS_ = 5, LCD_DC_ = 3, LCD_RST_ = 4, LCD_BL_ = 6, TBL_BOOT = 9, TBL_DAYA = 18, BAT_EN = 15, BAT_ADC = 0 };
// Strip LED WS2812 atau SK6812, lebar 5 mm, 160 LED per meter, dirangkai: gagang kanan, depan, gagang kiri
#define LED_PIN 16                          // pad "TX" di tepi board
#define LED_JUMLAH 60                       // 45 untuk tubuh (gagang kanan + depan), 15 untuk baterai (gagang kiri)
#define LED_BATERAI 15
#define HZ 16000

I2SClass i2s; WiFiClient tcp; Adafruit_NeoPixel led(LED_JUMLAH, LED_PIN, NEO_GRB + NEO_KHZ800);
Arduino_DataBus *bus = new Arduino_ESP32SPI(LCD_DC_, LCD_CS_, LCD_CLK_, LCD_MOSI_, GFX_NOT_DEFINED);
Arduino_GFX *lcd = new Arduino_ST7789(bus, LCD_RST_, 0, true, 240, 280, 0, 20, 0, 20);
Arduino_Canvas *bola = new Arduino_Canvas(140, 140, lcd, 50, 44);
StreamBufferHandle_t suara; SemaphoreHandle_t kunciKirim;
volatile bool tersambung = false, bisu = false, buangSuara = false; volatile float keras = 0; volatile int bpm = 0; volatile float volt = 0;
enum Status { MATI, DENGAR, SIMAK, PIKIR, BICARA, BISU } volatile status = MATI; char takarir[200] = ""; volatile bool teksBaru = true; uint32_t tSaran = 0;

// ---------- codec ES8311 (slave I2S, 16 bit, MCLK 256 x 16 kHz) ----------
void tulis(uint8_t r, uint8_t v) { Wire.beginTransmission(0x18); Wire.write(r); Wire.write(v); Wire.endTransmission(); }
bool codec() {
  Wire.beginTransmission(0x18); if (Wire.endTransmission()) return false;
  tulis(0x00, 0x1F); delay(20); tulis(0x00, 0x00); tulis(0x00, 0x80);
  const uint8_t R[][2] = { {0x01,0x3F},{0x02,0x00},{0x03,0x10},{0x04,0x10},{0x05,0x00},{0x06,0x03},{0x07,0x00},{0x08,0xFF},{0x09,0x0C},{0x0A,0x0C},
                           {0x0D,0x01},{0x0E,0x02},{0x12,0x00},{0x13,0x10},{0x1C,0x6A},{0x37,0x08},{0x32,0xBF},{0x17,0xC8},{0x14,0x1A} };
  for (auto &x : R) tulis(x[0], x[1]);
  return true;
}

// ---------- WebSocket kecil di atas TCP ----------
void bingkai(uint8_t op, const uint8_t *d, size_t n) {
  if (!tersambung) return;
  static uint8_t b[1300]; if (n > sizeof(b) - 8) return;
  xSemaphoreTake(kunciKirim, portMAX_DELAY);
  size_t h = 0; b[h++] = 0x80 | op; if (n < 126) b[h++] = 0x80 | n; else { b[h++] = 0x80 | 126; b[h++] = n >> 8; b[h++] = n; }
  uint32_t m = esp_random(); uint8_t *mk = (uint8_t *)&m; memcpy(b + h, mk, 4); h += 4;
  for (size_t i = 0; i < n; i++) b[h + i] = d[i] ^ mk[i & 3];
  if (tcp.write(b, h + n) != h + n) tersambung = false;
  xSemaphoreGive(kunciKirim);
}
void kirimTeks(const char *s) { bingkai(1, (const uint8_t *)s, strlen(s)); }
bool bacaPenuh(uint8_t *d, size_t n) { uint32_t t = millis(); while (n) { int k = tcp.read(d, n); if (k > 0) { d += k; n -= k; t = millis(); } else { if (!tcp.connected() || millis() - t > 30000) return false; delay(2); } } return true; }
bool sambung() {
  if (!tcp.connect(SERVER, 8790, 4000)) return false;
  tcp.setNoDelay(true); uint8_t k[16]; esp_fill_random(k, 16);
  tcp.printf("GET /ws?sandi=%s HTTP/1.1\r\nHost: %s:8790\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: %s\r\n\r\n", SANDI, SERVER, base64::encode(k, 16).c_str());
  tcp.setTimeout(4000); String b = tcp.readStringUntil('\n'); if (b.indexOf(" 101 ") < 0) { tcp.stop(); return false; }
  while ((b = tcp.readStringUntil('\n')).length() > 1); tersambung = true;
  kirimTeks("{\"type\":\"hello\",\"perangkat\":\"esp32-c6-touch-lcd-1.69\",\"aec\":false}");   // tanpa peredam gema: menyela dengan sentuhan
  if (bisu) kirimTeks("{\"type\":\"bisu\",\"nilai\":true}");
  return true;
}
void pesan(char *s, size_t n) {
  JsonDocument d; if (deserializeJson(d, s, n)) return; const char *j = d["type"] | "", *v = d["nilai"] | "";
  if (!strcmp(j, "status")) { status = !strcmp(v, "simak") ? SIMAK : !strcmp(v, "pikir") ? PIKIR : !strcmp(v, "bicara") ? BICARA : !strcmp(v, "bisu") ? BISU : DENGAR; if (status == SIMAK) { takarir[0] = 0; teksBaru = true; } }
  else if (!strcmp(j, "lumora") || !strcmp(j, "saran")) { strlcpy(takarir, d["teks"] | "", sizeof takarir); teksBaru = true; tSaran = millis(); }
  else if (!strcmp(j, "henti")) buangSuara = true;
}
void tugasJaringan(void *) {
  static uint8_t d[4096];
  for (;;) {
    if (WiFi.status() != WL_CONNECTED) { status = MATI; delay(500); continue; }
    if (!sambung()) { status = MATI; delay(2000); continue; }
    while (tersambung) {
      uint8_t h[2]; if (!bacaPenuh(h, 2)) break; size_t n = h[1] & 127; uint8_t x[8];
      if (n == 126) { if (!bacaPenuh(x, 2)) break; n = x[0] << 8 | x[1]; } else if (n == 127) break;
      if (n > sizeof d - 1 || !bacaPenuh(d, n)) break;
      switch (h[0] & 15) { case 1: d[n] = 0; pesan((char *)d, n); break; case 2: xStreamBufferSend(suara, d, n, pdMS_TO_TICKS(500)); break; case 8: tersambung = false; break; case 9: bingkai(10, d, min(n, (size_t)120)); break; }
    }
    tersambung = false; tcp.stop(); delay(800);
  }
}

// ---------- suara: 20 ms per putaran ----------
void tugasMic(void *) { static int16_t b[320]; for (;;) { size_t n = i2s.readBytes((char *)b, sizeof b); if (n == sizeof b && !bisu) bingkai(2, (uint8_t *)b, n); } }
void tugasSpeaker(void *) {
  static int16_t b[320];
  for (;;) {
    if (buangSuara) { xStreamBufferReset(suara); buangSuara = false; }
    size_t n = xStreamBufferReceive(suara, b, sizeof b, 0); if (n < sizeof b) memset((uint8_t *)b + n, 0, sizeof b - n);
    float s = 0; for (int16_t v : b) s += (float)v * v; keras = max(keras * .85f, min(1.f, sqrtf(s / 320) / 6500));
    i2s.write((uint8_t *)b, sizeof b);                 // menunggu DMA, jadi temponya tepat
  }
}

// ---------- layar dan LED ----------
uint16_t warna(float k = 1) { uint8_t r = 159, g = 216, b = 236; if (bpm > 88) r = 255, g = 184, b = 112; else if (bpm > 74) r = 141, g = 240, b = 180; if (status == BISU || status == MATI) r = 95, g = 120, b = 134; return RGB565((uint8_t)(r * k), (uint8_t)(g * k), (uint8_t)(b * k)); }
void teksLayar() {
  static int lama = -1; if (status != lama) { lama = status; const char *N[] = {"Menyambung", "Menyimak", "Mendengar Anda", "Berpikir", "Berbicara", "Mic mati"}; lcd->fillRect(0, 14, 240, 20, 0); lcd->setTextSize(2); lcd->setTextColor(0xFFFF); lcd->setCursor(120 - strlen(N[status]) * 6, 16); lcd->print(N[status]); }
  if (!teksBaru) return;
  teksBaru = false; lcd->fillRect(0, 190, 240, 84, 0); lcd->setTextSize(2); char *p = takarir; for (int b = 0; b < 4 && *p; b++) { int n = strlen(p), k = min(n, 18); if (n > 18) while (k > 6 && p[k] != ' ') k--; lcd->setCursor(120 - k * 6, 194 + b * 20); for (int i = 0; i < k; i++) lcd->write(p[i]); p += k; while (*p == ' ') p++; }
}
void gambarBola() {
  static float halus = 0; float t = millis() / 1000.f, tuju = status == BICARA ? keras : status == SIMAK ? .45f : status == PIKIR ? .25f + .15f * sinf(t * 8) : .08f + .04f * sinf(t); halus += (tuju - halus) * .3f;
  bola->fillScreen(0);
  for (int k = 2; k >= 0; k--) { int x0 = 0, y0 = 0; for (int i = 0; i <= 40; i++) { float a = i * .15708f, r = 34 + halus * 20 + k * 6 * halus + sinf(a * 3 + t * 2.4f + k) * (2 + halus * 7) + sinf(a * 5 - t * 3.3f) * halus * 4; int x = 70 + cosf(a) * r, y = 70 + sinf(a) * r; if (i) { bola->drawLine(x0, y0, x, y, warna(1 - k * .3f)); bola->drawLine(x0 + 1, y0, x + 1, y, warna(1 - k * .3f)); } x0 = x; y0 = y; } }
  bola->flush();
}
void gambarLed() {
  static uint32_t awal = 0; float hz = (bpm ? bpm : 14) / 60.f, f = fmodf(millis() / 1000.f * hz, 1), d = bpm ? expf(-powf((f - .15f) / .09f, 2)) + .5f * expf(-powf((f - .42f) / .08f, 2)) : .5f + .5f * sinf(f * 6.283f); int n = LED_JUMLAH - LED_BATERAI;
  uint16_t w = warna(); uint8_t r = (w >> 11) << 3, g = (w >> 5 & 63) << 2, b = (w & 31) << 3;
  for (int i = 0; i < n; i++) { float jarak = fabsf(i - (n - 1) / 2.f) / (n / 2.f), k = .18f + .82f * max(0.f, d - jarak * .35f); led.setPixelColor(i, led.gamma32(led.Color(r * k, g * k, b * k))); }
  float isi = constrain((volt - 3.35f) / .8f, 0.f, 1.f) * LED_BATERAI; for (int i = 0; i < LED_BATERAI; i++) { float k = constrain(isi - i, .04f, 1.f); bool tipis = isi < 1.2f; led.setPixelColor(n + i, led.gamma32(tipis ? led.Color(255 * k, 40 * k, 10 * k) : led.Color(210 * k, 235 * k, 255 * k))); }
  led.show(); (void)awal;
}
void tombol() {
  static bool boot0 = true; static uint32_t t0 = 0; bool b = digitalRead(TBL_BOOT);
  if (boot0 && !b && millis() - t0 > 250) { t0 = millis(); bisu = !bisu; kirimTeks(bisu ? "{\"type\":\"bisu\",\"nilai\":true}" : "{\"type\":\"bisu\",\"nilai\":false}"); if (bisu) { buangSuara = true; status = BISU; } }   // tombol BOOT: mic mati atau hidup
  boot0 = b; static bool s0 = false; bool s = false;
  Wire.beginTransmission(0x15); Wire.write(0x02); if (!Wire.endTransmission(false) && Wire.requestFrom(0x15, 1)) { int j = Wire.read(); s = j > 0 && j < 6; }
  if (s && !s0) { buangSuara = true; kirimTeks("{\"type\":\"potong\"}"); } s0 = s;                                                        // sentuh layar: hentikan ucapan
}

void setup() {
  pinMode(BAT_EN, OUTPUT); digitalWrite(BAT_EN, HIGH); pinMode(TBL_BOOT, INPUT_PULLUP); Serial.begin(115200);
  lcd->begin(40000000); lcd->fillScreen(0); bola->begin(GFX_SKIP_OUTPUT_BEGIN); pinMode(LCD_BL_, OUTPUT); digitalWrite(LCD_BL_, HIGH); led.begin(); led.setBrightness(60); led.show();
  Wire.begin(SDA_, SCL_, 400000); i2s.setPins(I2S_BCK, I2S_WS, I2S_KELUAR, I2S_MASUK, I2S_MCK);
  if (!i2s.begin(I2S_MODE_STD, HZ, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) Serial.println("I2S gagal");
  if (!codec()) Serial.println("ES8311 tidak ditemukan");
  suara = xStreamBufferCreate(24000, 1); kunciKirim = xSemaphoreCreateMutex(); WiFi.setSleep(false); WiFi.begin(WIFI_NAMA, WIFI_SANDI);
  xTaskCreate(tugasSpeaker, "speaker", 3072, NULL, 7, NULL); xTaskCreate(tugasMic, "mic", 3072, NULL, 6, NULL); xTaskCreate(tugasJaringan, "jaringan", 6144, NULL, 4, NULL);
}
void loop() {
  static uint32_t tb = 0; if (millis() - tb > 5000 || !tb) { tb = millis() | 1; volt = analogReadMilliVolts(BAT_ADC) * 3 / 1000.f; }
  tombol(); if (tSaran && status != BICARA && millis() - tSaran > 9000) { tSaran = 0; takarir[0] = 0; teksBaru = true; }
  teksLayar(); gambarBola(); gambarLed(); delay(25);
}
