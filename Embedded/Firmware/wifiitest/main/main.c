
#include <stdio.h>
#include <string.h>
#include <stdbool.h>

// FreeRTOS
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

// ESP-IDF Wi-Fi and networking
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "esp_netif.h"

// HTTP client
#include "esp_http_client.h"

// NVS
#include "nvs_flash.h"

// MAC address
#include "esp_mac.h"

// Wi-Fi credentials
#define WIFI_SSID      "Weizor"
#define WIFI_PASSWORD  "miagborfa"

// Backend URL
#define BACKEND_URL "https://brailleproject-001-site1.dtempurl.com/api/esp32/test"

// Logging tag
static const char *TAG = "ESP32";

// Prevent repeated backend tests
static bool internet_test_started = false;

// Function prototypes
static void internet_test_task(void *pvParameters);
static void test_backend_connection(void);
static void get_mac_address(void);


// --------------------------------------------------
// Test ASP.NET Core backend connection
// --------------------------------------------------

static void test_backend_connection(void)
{
    ESP_LOGI(TAG, "Testing connection to ASP.NET Core...");

    esp_http_client_config_t config = {
        .url = BACKEND_URL,
        .method = HTTP_METHOD_GET,
        .timeout_ms = 10000
    };

    esp_http_client_handle_t client =
        esp_http_client_init(&config);

    if (client == NULL)
    {
        ESP_LOGE(TAG, "Failed to initialize HTTP client");
        return;
    }

    esp_err_t err = esp_http_client_perform(client);

    if (err == ESP_OK)
    {
        int status = esp_http_client_get_status_code(client);

        ESP_LOGI(TAG, "HTTP Status: %d", status);

        if (status == 200)
        {
            ESP_LOGI(TAG, "Backend connection successful!");
        }
        else
        {
            ESP_LOGW(TAG, "Backend returned status: %d", status);
        }
    }
    else
    {
        ESP_LOGE(
            TAG,
            "HTTP request failed: %s",
            esp_err_to_name(err)
        );
    }

    esp_http_client_cleanup(client);
}


// --------------------------------------------------
// Task to test backend connection
// --------------------------------------------------

static void internet_test_task(void *pvParameters)
{
    ESP_LOGI(TAG, "Starting backend communication test...");

    test_backend_connection();

    vTaskDelete(NULL);
}


// --------------------------------------------------
// Get ESP32 MAC address
// --------------------------------------------------

static void get_mac_address(void)
{
    uint8_t mac[6];

    esp_err_t err = esp_read_mac(mac, ESP_MAC_WIFI_STA);

    if (err == ESP_OK)
    {
        ESP_LOGI(
            TAG,
            "ESP32 MAC Address: %02X:%02X:%02X:%02X:%02X:%02X",
            mac[0],
            mac[1],
            mac[2],
            mac[3],
            mac[4],
            mac[5]
        );
    }
    else
    {
        ESP_LOGE(TAG, "Failed to get MAC address");
    }
}


// --------------------------------------------------
// Wi-Fi event handler
// --------------------------------------------------

static void wifi_event_handler(
    void *arg,
    esp_event_base_t event_base,
    int32_t event_id,
    void *event_data
)
{
    if (event_base == WIFI_EVENT &&
        event_id == WIFI_EVENT_STA_START)
    {
        ESP_LOGI(TAG, "Wi-Fi started. Connecting...");
        esp_wifi_connect();
    }

    else if (event_base == WIFI_EVENT &&
             event_id == WIFI_EVENT_STA_DISCONNECTED)
    {
        ESP_LOGW(TAG, "Wi-Fi disconnected. Reconnecting...");

        internet_test_started = false;

        esp_wifi_connect();
    }

    else if (event_base == IP_EVENT &&
             event_id == IP_EVENT_STA_GOT_IP)
    {
        ip_event_got_ip_t *event =
            (ip_event_got_ip_t *)event_data;

        ESP_LOGI(
            TAG,
            "Connected! IP Address: " IPSTR,
            IP2STR(&event->ip_info.ip)
        );

        // Start backend test only once per connection
        if (!internet_test_started)
        {
            internet_test_started = true;

            xTaskCreate(
                internet_test_task,
                "backend_test",
                4096,
                NULL,
                5,
                NULL
            );
        }
    }
}


// --------------------------------------------------
// Main application
// --------------------------------------------------

void app_main(void)
{
    ESP_LOGI(TAG, "Starting ESP32 application...");

    // Display ESP32 MAC address
    get_mac_address();


    // Initialize NVS
    esp_err_t ret = nvs_flash_init();

    if (ret == ESP_ERR_NVS_NO_FREE_PAGES ||
        ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
    {
        ESP_ERROR_CHECK(nvs_flash_erase());

        ret = nvs_flash_init();
    }

    ESP_ERROR_CHECK(ret);


    // Initialize network interface
    ESP_ERROR_CHECK(esp_netif_init());


    // Create default event loop
    ESP_ERROR_CHECK(esp_event_loop_create_default());


    // Create default Wi-Fi station
    esp_netif_create_default_wifi_sta();


    // Initialize Wi-Fi driver
    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    ESP_ERROR_CHECK(esp_wifi_init(&cfg));


    // Register Wi-Fi event handler
    ESP_ERROR_CHECK(
        esp_event_handler_register(
            WIFI_EVENT,
            ESP_EVENT_ANY_ID,
            &wifi_event_handler,
            NULL
        )
    );


    // Register IP event handler
    ESP_ERROR_CHECK(
        esp_event_handler_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            &wifi_event_handler,
            NULL
        )
    );


    // Configure Wi-Fi credentials
    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,
            .password = WIFI_PASSWORD,

            .threshold.authmode = WIFI_AUTH_WPA2_PSK
        }
    };


    // Set Wi-Fi mode
    ESP_ERROR_CHECK(
        esp_wifi_set_mode(WIFI_MODE_STA)
    );


    // Apply Wi-Fi configuration
    ESP_ERROR_CHECK(
        esp_wifi_set_config(
            WIFI_IF_STA,
            &wifi_config
        )
    );


    // Start Wi-Fi
    ESP_ERROR_CHECK(esp_wifi_start());

    ESP_LOGI(TAG, "ESP32 Wi-Fi initialization complete.");
}
