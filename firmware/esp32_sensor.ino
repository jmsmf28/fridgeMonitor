/*
  ESP32 - Sensor de Temperatura para Arca Frigorífica (firmware de fábrica)
  ------------------------------------------------------------------------
  - Lê temperatura de um sensor DS18B20
  - Envia via HTTPS (TLS) para o backend, autenticado por DEVICE_TOKEN único
  - Configuração do WiFi pelo DONO, sem Arduino IDE: no primeiro arranque o
    dispositivo cria uma rede "FridgeMonitor-Setup"; o dono liga-se a essa
    rede no telemóvel, escolhe a sua WiFi e introduz a password (captive
    portal do WiFiManager). A partir daí liga-se sozinho.

  Como se fabrica/provisiona (feito UMA vez por dispositivo, na fábrica):
  - Grava DEVICE_TOKEN com o valor devolvido pelo painel de admin
    (POST /api/admin/devices). Esse token É o segredo do dispositivo.
  - Imprime o pairing_code devolvido pelo mesmo endpoint numa etiqueta
    colada ao equipamento. É esse código que o dono introduz no dashboard
    para "reclamar" a arca — o token nunca chega ao cliente.
  - NÃO é preciso recompilar nada por cliente: o mesmo firmware serve todos
    (o WiFi é configurado pelo dono no arranque).

  Bibliotecas necessárias (Library Manager do Arduino IDE):
  - WiFiManager  (tzapu/WiFiManager)
  - OneWire
  - DallasTemperature
  - ArduinoJson
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WiFiManager.h>   // captive portal para configurar o WiFi sem IDE
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// ---------- CONFIGURAÇÃO (gravada na fábrica, igual para todos os clientes) ----------
// O WiFi NÃO se define aqui: é o dono que o configura no primeiro arranque
// através da rede "FridgeMonitor-Setup".
const char* AP_NAME = "FridgeMonitor-Setup"; // nome da rede de configuração

// Endereço do backend (produção).
const char* SERVER_HOST   = "api.teudominio.pt"; // sem https://
const int   SERVER_PORT   = 443;
const char* SERVER_PATH   = "/api/readings";

// Token único desta arca — gravado na fábrica, copiado do painel de admin.
// NUNCA reutilizar o mesmo token noutra arca.
const char* DEVICE_TOKEN  = "COLOCA_AQUI_O_TOKEN_DE_FABRICA";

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

// Configura o WiFi pelo captive portal do WiFiManager. O dono liga-se à rede
// AP_NAME e escolhe a rede dele — sem IDE, sem recompilar.
void connectWiFi() {
  WiFiManager wifiManager;
  // Dá 3 minutos para o dono configurar antes de desistir e reiniciar.
  wifiManager.setConfigPortalTimeout(180);

  Serial.println("A ligar ao WiFi (ou a abrir o portal de configuração)...");
  if (!wifiManager.autoConnect(AP_NAME)) {
    Serial.println("Não foi possível ligar nem configurar. A reiniciar...");
    delay(2000);
    ESP.restart();
  }

  Serial.print("WiFi ligado. IP: ");
  Serial.println(WiFi.localIP());
}

void sendReading(float temperature) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi desligado, a tentar reconfigurar...");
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

  if (httpCode == 409) {
    // O dispositivo ainda não foi emparelhado com nenhuma conta. A leitura
    // foi recebida mas ignorada — o dono tem de introduzir o código da
    // etiqueta no dashboard para a arca ficar associada.
    Serial.println("Arca ainda não emparelhada. Introduz o código da etiqueta no dashboard.");
  } else if (httpCode > 0) {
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
