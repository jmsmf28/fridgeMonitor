/*
  ESP32 - Sensor de Temperatura para Arca Frigorífica
  ----------------------------------------------------
  - Lê temperatura de um sensor (ex: DS18B20)
  - Envia via HTTPS (TLS) para o backend, autenticado por DEVICE_TOKEN único
  - Cada arca tem o SEU PRÓPRIO device_token, gerado no backend
    (Definições > Dispositivos), para que um sensor comprometido
    não comprometa os outros.

  Bibliotecas necessárias (Library Manager do Arduino IDE):
  - OneWire
  - DallasTemperature
  - ArduinoJson
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// ---------- CONFIGURAÇÃO (por dispositivo) ----------
const char* WIFI_SSID     = "NOME_DA_REDE_WIFI";
const char* WIFI_PASSWORD = "PASSWORD_WIFI";

const char* SERVER_HOST   = "api.teurestaurante.pt"; // sem https://
const int   SERVER_PORT   = 443;
const char* SERVER_PATH   = "/api/readings";

// Token único desta arca — copiado do backend ao criar o dispositivo.
// NUNCA reutilizar o mesmo token noutra arca.
const char* DEVICE_TOKEN  = "COLOCA_AQUI_O_TOKEN_GERADO_NO_BACKEND";

const unsigned long READING_INTERVAL_MS = 60UL * 1000UL; // 1 leitura/minuto

// Pino de dados do sensor DS18B20
#define ONE_WIRE_BUS 4

// ---------- Certificado raiz (Let's Encrypt - ISRG Root X1) ----------
// Necessário para validar o certificado TLS do servidor.
// Podes obter a versão atual em https://letsencrypt.org/certificates/
const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
COLOCA_AQUI_O_CERTIFICADO_ISRG_ROOT_X1
-----END CERTIFICATE-----
)EOF";

OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("A ligar ao WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi ligado. IP: " + WiFi.localIP().toString());
}

void sendReading(float temperature) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi desligado, a tentar reconectar...");
    connectWiFi();
  }

  WiFiClientSecure client;
  client.setCACert(ROOT_CA); // valida o certificado do servidor (evita MitM)
  // Alternativa menos segura para testes apenas: client.setInsecure();

  HTTPClient https;
  String url = String("https://") + SERVER_HOST + SERVER_PATH;

  if (!https.begin(client, url)) {
    Serial.println("Falha ao iniciar ligação HTTPS.");
    return;
  }

  https.addHeader("Content-Type", "application/json");
  https.addHeader("X-Device-Token", DEVICE_TOKEN);

  StaticJsonDocument<128> doc;
  doc["temperature"] = temperature;
  String body;
  serializeJson(doc, body);

  int httpCode = https.POST(body);

  if (httpCode > 0) {
    Serial.printf("Resposta do servidor: %d\n", httpCode);
    Serial.println(https.getString());
  } else {
    Serial.printf("Erro no envio: %s\n", https.errorToString(httpCode).c_str());
  }

  https.end();
}

void setup() {
  Serial.begin(115200);
  sensors.begin();
  connectWiFi();
}

void loop() {
  sensors.requestTemperatures();
  float tempC = sensors.getTempCByIndex(0);

  // DEVICE_DISCONNECTED_C (-127) indica falha do sensor — não enviar como leitura real
  if (tempC == DEVICE_DISCONNECTED_C) {
    Serial.println("Erro: sensor de temperatura não detetado.");
  } else {
    Serial.printf("Temperatura: %.2f°C\n", tempC);
    sendReading(tempC);
  }

  delay(READING_INTERVAL_MS);
}
