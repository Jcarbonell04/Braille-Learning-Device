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

#include "driver/gpio.h"

// Wi-Fi credentials
#define WIFI_SSID      "Weizor"
#define WIFI_PASSWORD  "miagborfa"

#define BUTTON_GPIO GPIO_NUM_4

#define BACKEND_URL "http://192.168.4.60:5080/api/esp32/character"


static bool internet_test_started = false;
static const char *TAG = "ESP32";


// // GPIO pins for the six Braille buttons
// gpio_num_t buttonPins[8] = 
// {
//     GPIO_NUM_4,
//     GPIO_NUM_5,
//     GPIO_NUM_6,
//     GPIO_NUM_7,
//     GPIO_NUM_47,
//     GPIO_NUM_21,
//     GPIO_NUM_41,
//     GPIO_NUM_42
// };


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
         "IP Address: " IPSTR,
         IP2STR(&event->ip_info.ip)
         );

        ESP_LOGI(TAG, "Wi-Fi connection established.");
        

    }
}

// --------------------------------------------------
// Configure Button GPIO
// --------------------------------------------------

static void button_init(void)
{
    gpio_config_t button_config = {
        .pin_bit_mask = (1ULL << BUTTON_GPIO),
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE
    };

    ESP_ERROR_CHECK(gpio_config(&button_config));

    ESP_LOGI(TAG, "Button configured on GPIO 4.");
}

// --------------------------------------------------
// Send Character to ASP.NET Backend
// --------------------------------------------------
static void send_character_to_backend(char character)
{
    char json_data[50];

    snprintf(
        json_data,
        sizeof(json_data),
        "{\"character\":\"%c\"}",
        character
    );

    esp_http_client_config_t config = {
        .url = BACKEND_URL,
        .method = HTTP_METHOD_POST,
        .timeout_ms = 5000
    };

    esp_http_client_handle_t client =
        esp_http_client_init(&config);

    if (client == NULL)
    {
        ESP_LOGE(TAG, "Failed to initialize HTTP client");
        return;
    }

    // Set JSON content type
    esp_http_client_set_header(
        client,
        "Content-Type",
        "application/json"
    );

    // Attach JSON data
    esp_http_client_set_post_field(
        client,
        json_data,
        strlen(json_data)
    );

    ESP_LOGI(TAG, "Sending character: %c", character);

    // Send HTTP POST request
    esp_err_t err = esp_http_client_perform(client);

    if (err == ESP_OK)
    {
        int status_code =
            esp_http_client_get_status_code(client);

        ESP_LOGI(
            TAG,
            "HTTP POST completed. Status: %d",
            status_code
        );

        if (status_code >= 200 && status_code < 300)
        {
            ESP_LOGI(TAG, "Character sent successfully!");
        }
        else
        {
            ESP_LOGE(TAG, "Backend rejected the request.");
        }
    }
    else
    {
        ESP_LOGE(
            TAG,
            "HTTP POST failed: %s",
            esp_err_to_name(err)
        );
    }

    esp_http_client_cleanup(client);
}

void app_main(void)
{
    ESP_LOGI(TAG, "Starting ESP32 application...");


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


    // Initialize button GPIO
    button_init();
   
    // Monitor button
    int previous_state = 1;

    while (1)
    {
        int button_state = gpio_get_level(BUTTON_GPIO);

        if (button_state == 0 && previous_state == 1)
        {
            ESP_LOGI(TAG, "Button pressed!");

            send_character_to_backend('A');
        }

        previous_state = button_state;

        vTaskDelay(pdMS_TO_TICKS(50));
    }

   
}