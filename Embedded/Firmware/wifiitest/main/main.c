
#include <stdio.h>
#include <string.h>
#include <stdbool.h>
#include <stdint.h>

// FreeRTOS
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

// ESP-IDF Wi-Fi and networking
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "esp_err.h"

// HTTP client and HTTPS certificates
#include "esp_http_client.h"
#include "esp_crt_bundle.h"

// NVS
#include "nvs_flash.h"

// MAC address
#include "esp_mac.h"


// --------------------------------------------------
// Wi-Fi Configuration
// --------------------------------------------------

#define WIFI_SSID      "CNT-IoT"
#define WIFI_PASSWORD  ""

// Open Wi-Fi network (no password)


// --------------------------------------------------
// Hosted ASP.NET Core Backend
// --------------------------------------------------

#define BACKEND_URL "https://brailleproject-001-site1.dtempurl.com/api/esp32/test"


// --------------------------------------------------
// Logging
// --------------------------------------------------

static const char *TAG = "ESP32";

// Prevent repeated backend tests
static bool internet_test_started = false;


// --------------------------------------------------
// Function Prototypes
// --------------------------------------------------

static void internet_test_task(void *pvParameters);

static void test_backend_connection(void);

static void get_mac_address(void);


// --------------------------------------------------
// Test ASP.NET Core Backend Connection
// --------------------------------------------------

static void test_backend_connection(void)
{
    ESP_LOGI(TAG, "Testing connection to ASP.NET Core...");

    // Configure HTTP client
    esp_http_client_config_t config = {
        .url = BACKEND_URL,
        .method = HTTP_METHOD_GET,
        .timeout_ms = 15000,

        // Verify HTTPS server certificate
        .crt_bundle_attach = esp_crt_bundle_attach
    };

    // Initialize HTTP client
    esp_http_client_handle_t client =
        esp_http_client_init(&config);

    if (client == NULL)
    {
        ESP_LOGE(TAG, "Failed to initialize HTTP client");
        return;
    }

    ESP_LOGI(TAG, "Sending GET request to hosted backend...");

    // Perform HTTP request
    esp_err_t err = esp_http_client_perform(client);

    if (err == ESP_OK)
    {
        // Retrieve HTTP response status
        int status =
            esp_http_client_get_status_code(client);

        ESP_LOGI(TAG, "HTTP Status: %d", status);

        if (status == 200)
        {
            ESP_LOGI(
                TAG,
                "Backend connection successful!"
            );
        }
        else
        {
            ESP_LOGW(
                TAG,
                "Backend returned HTTP status: %d",
                status
            );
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

    // Release HTTP client resources
    esp_http_client_cleanup(client);
}


// --------------------------------------------------
// Backend Communication Task
// --------------------------------------------------

static void internet_test_task(void *pvParameters)
{
    ESP_LOGI(
        TAG,
        "Starting backend communication test..."
    );

    test_backend_connection();

    ESP_LOGI(TAG, "Backend test completed.");

    vTaskDelete(NULL);
}


// --------------------------------------------------
// Get ESP32 MAC Address
// --------------------------------------------------

static void get_mac_address(void)
{
    uint8_t mac[6];

    esp_err_t err =
        esp_read_mac(mac, ESP_MAC_WIFI_STA);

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
        ESP_LOGE(
            TAG,
            "Failed to get MAC address: %s",
            esp_err_to_name(err)
        );
    }
}


// --------------------------------------------------
// Wi-Fi Event Handler
// --------------------------------------------------

static void wifi_event_handler(
    void *arg,
    esp_event_base_t event_base,
    int32_t event_id,
    void *event_data
)
{
    // Wi-Fi started
    if (event_base == WIFI_EVENT &&
        event_id == WIFI_EVENT_STA_START)
    {
        ESP_LOGI(TAG, "Wi-Fi started.");

        ESP_LOGI(
            TAG,
            "Connecting to Wi-Fi: %s",
            WIFI_SSID
        );

        esp_wifi_connect();
    }

    // Wi-Fi disconnected
    else if (
        event_base == WIFI_EVENT &&
        event_id == WIFI_EVENT_STA_DISCONNECTED
    )
    {
        ESP_LOGW(
            TAG,
            "Wi-Fi disconnected. Reconnecting..."
        );

        internet_test_started = false;

        esp_wifi_connect();
    }

    // Successfully obtained IP address
    else if (
        event_base == IP_EVENT &&
        event_id == IP_EVENT_STA_GOT_IP
    )
    {
        ip_event_got_ip_t *event =
            (ip_event_got_ip_t *)event_data;

        ESP_LOGI(
            TAG,
            "Wi-Fi connected successfully!"
        );

        ESP_LOGI(
            TAG,
            "IP Address: " IPSTR,
            IP2STR(&event->ip_info.ip)
        );

        ESP_LOGI(
            TAG,
            "Network connection established."
        );

        // Start backend test once per connection
        if (!internet_test_started)
        {
            internet_test_started = true;

            ESP_LOGI(
                TAG,
                "Starting backend test task..."
            );

            BaseType_t result = xTaskCreate(
                internet_test_task,
                "backend_test",
                6144,
                NULL,
                5,
                NULL
            );

            if (result != pdPASS)
            {
                internet_test_started = false;

                ESP_LOGE(
                    TAG,
                    "Failed to create backend test task."
                );
            }
        }
    }
}


// --------------------------------------------------
// Main Application
// --------------------------------------------------

void app_main(void)
{
    ESP_LOGI(TAG, "================================");

    ESP_LOGI(
        TAG,
        "Starting Braille ESP32 Application"
    );

    ESP_LOGI(TAG, "================================");


    // --------------------------------------------------
    // Display ESP32 MAC Address
    // --------------------------------------------------

    get_mac_address();


    // --------------------------------------------------
    // Initialize NVS
    // --------------------------------------------------

    ESP_LOGI(TAG, "Initializing NVS...");

    esp_err_t ret = nvs_flash_init();

    if (
        ret == ESP_ERR_NVS_NO_FREE_PAGES ||
        ret == ESP_ERR_NVS_NEW_VERSION_FOUND
    )
    {
        ESP_ERROR_CHECK(nvs_flash_erase());

        ret = nvs_flash_init();
    }

    ESP_ERROR_CHECK(ret);


    // --------------------------------------------------
    // Initialize Network Interface
    // --------------------------------------------------

    ESP_LOGI(TAG, "Initializing network interface...");

    ESP_ERROR_CHECK(esp_netif_init());


    // --------------------------------------------------
    // Create Default Event Loop
    // --------------------------------------------------

    ESP_LOGI(TAG, "Creating event loop...");

    ESP_ERROR_CHECK(
        esp_event_loop_create_default()
    );


    // --------------------------------------------------
    // Create Wi-Fi Station
    // --------------------------------------------------

    ESP_LOGI(TAG, "Creating Wi-Fi station...");

    esp_netif_create_default_wifi_sta();


    // --------------------------------------------------
    // Initialize Wi-Fi Driver
    // --------------------------------------------------

    ESP_LOGI(TAG, "Initializing Wi-Fi driver...");

    wifi_init_config_t cfg =
        WIFI_INIT_CONFIG_DEFAULT();

    ESP_ERROR_CHECK(esp_wifi_init(&cfg));


    // --------------------------------------------------
    // Register Wi-Fi Event Handler
    // --------------------------------------------------

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            WIFI_EVENT,
            ESP_EVENT_ANY_ID,
            &wifi_event_handler,
            NULL
        )
    );


    // --------------------------------------------------
    // Register IP Event Handler
    // --------------------------------------------------

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            &wifi_event_handler,
            NULL
        )
    );


    // --------------------------------------------------
    // Configure Wi-Fi Credentials
    // --------------------------------------------------

    ESP_LOGI(TAG, "Configuring Wi-Fi credentials...");

    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,

            .password = WIFI_PASSWORD,

            // CNT-IoT is an open network
            .threshold.authmode = WIFI_AUTH_OPEN
        }
    };


    // --------------------------------------------------
    // Set Wi-Fi Mode
    // --------------------------------------------------

    ESP_ERROR_CHECK(
        esp_wifi_set_mode(WIFI_MODE_STA)
    );


    // --------------------------------------------------
    // Apply Wi-Fi Configuration
    // --------------------------------------------------

    ESP_ERROR_CHECK(
        esp_wifi_set_config(
            WIFI_IF_STA,
            &wifi_config
        )
    );


    // --------------------------------------------------
    // Start Wi-Fi
    // --------------------------------------------------

    ESP_LOGI(TAG, "Starting Wi-Fi...");

    ESP_ERROR_CHECK(esp_wifi_start());


    ESP_LOGI(TAG, "================================");

    ESP_LOGI(
        TAG,
        "ESP32 Wi-Fi initialization complete."
    );

    ESP_LOGI(TAG, "Waiting for Wi-Fi connection...");

    ESP_LOGI(TAG, "================================");
}
