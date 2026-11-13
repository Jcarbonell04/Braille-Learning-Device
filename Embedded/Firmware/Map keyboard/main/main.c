#include <stdio.h>
#include <string.h>
#include <stdint.h>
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

//#define BACKEND_URL "http://192.168.4.60:5080/api/esp32/character"
#define BACKEND_URL "http://192.168.4.60:5080/api/esp32/character"


//static bool internet_test_started = false;


static const gpio_num_t buttonPins[8] =
{
    GPIO_NUM_4,   // Key 1 - 
    GPIO_NUM_5,   // Key 2 -
    GPIO_NUM_6,   // Key 3 - 
    GPIO_NUM_7,   // Key 4 - 
    GPIO_NUM_47,  // Key 5 - 
    GPIO_NUM_21,  // Key 6 - 
    GPIO_NUM_41,  // Key 7 - 
    GPIO_NUM_42   // Key 8 - 
};

static const char *TAG = "ESP32";
static volatile bool wifi_connected = false;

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
        ESP_LOGI(TAG, "Connecting to Wi-Fi...");
        esp_wifi_connect();
    }

    else if (event_base == WIFI_EVENT &&
             event_id == WIFI_EVENT_STA_DISCONNECTED)
    {
        wifi_connected = false;

        ESP_LOGW(TAG, "Wi-Fi disconnected. Reconnecting...");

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

        wifi_connected = true;

        ESP_LOGI(TAG, "Wi-Fi connected successfully!");
    }
}

void wifi_init(void)
{
    ESP_ERROR_CHECK(esp_netif_init());

    ESP_ERROR_CHECK(esp_event_loop_create_default());

    esp_netif_create_default_wifi_sta();

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            WIFI_EVENT,
            ESP_EVENT_ANY_ID,
            wifi_event_handler,
            NULL
        )
    );

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            wifi_event_handler,
            NULL
        )
    );

    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,
            .password = WIFI_PASSWORD,
            .threshold.authmode = WIFI_AUTH_WPA2_PSK
        }
    };

    ESP_ERROR_CHECK(
        esp_wifi_set_mode(WIFI_MODE_STA)
    );

    ESP_ERROR_CHECK(
        esp_wifi_set_config(
            WIFI_IF_STA,
            &wifi_config
        )
    );

    ESP_ERROR_CHECK(esp_wifi_start());

    ESP_LOGI(TAG, "Wi-Fi initialization complete.");
}

void send_character_to_backend(char character)
{
    if (!wifi_connected)
    {
        ESP_LOGW(TAG, "Cannot send character. Wi-Fi disconnected.");
        return;
    }

    char json_data[32];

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
        ESP_LOGE(TAG, "HTTP client initialization failed.");
        return;
    }

    esp_http_client_set_header(
        client,
        "Content-Type",
        "application/json"
    );

    esp_http_client_set_post_field(
        client,
        json_data,
        strlen(json_data)
    );

    ESP_LOGI(TAG, "Sending character: %c", character);

    esp_err_t err = esp_http_client_perform(client);

    if (err == ESP_OK)
    {
        int status =
            esp_http_client_get_status_code(client);

        ESP_LOGI(
            TAG,
            "Backend HTTP status: %d",
            status
        );

        if (status == 200)
        {
            ESP_LOGI(TAG, "Character successfully received!");
        }
        else
        {
            ESP_LOGW(TAG, "Backend returned HTTP %d", status);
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

void braille_keyboard_init(void)
{
    for (int i = 0; i < 8; i++)
    {
        gpio_config_t config = {
            .pin_bit_mask = (1ULL << buttonPins[i]),
            .mode = GPIO_MODE_INPUT,
            .pull_up_en = GPIO_PULLUP_ENABLE,
            .pull_down_en = GPIO_PULLDOWN_DISABLE,
            .intr_type = GPIO_INTR_DISABLE
        };

        ESP_ERROR_CHECK(gpio_config(&config));
    }

    ESP_LOGI(TAG, "Eight keyboard buttons initialized.");
}

uint8_t read_pressed_keys(void)
{
    uint8_t keys = 0;

    for (int i = 0; i < 8; i++)
    {
        // Buttons are active LOW
        if (gpio_get_level(buttonPins[i]) == 0)
        {
            keys |= (1U << i);
        }
    }

    return keys;
}



char decode_braille(uint8_t keys)
{
    switch (keys)
    {
        case 0x03: return 'A'; // Buttons 1 + 2
        case 0x05: return 'B'; // Buttons 1 + 3
        case 0x09: return 'C'; // Buttons 1 + 4
        case 0x11: return 'D'; // Buttons 1 + 5
        case 0x21: return 'E'; // Buttons 1 + 6
        case 0x41: return 'F'; // Buttons 1 + 7
        case 0x81: return 'G'; // Buttons 1 + 8

        case 0x06: return 'H'; // Buttons 2 + 3
        case 0x0A: return 'I'; // Buttons 2 + 4
        case 0x12: return 'J'; // Buttons 2 + 5
        case 0x22: return 'K'; // Buttons 2 + 6
        case 0x42: return 'L'; // Buttons 2 + 7
        case 0x82: return 'M'; // Buttons 2 + 8

        case 0x0C: return 'N'; // Buttons 3 + 4
        case 0x14: return 'O'; // Buttons 3 + 5
        case 0x24: return 'P'; // Buttons 3 + 6
        case 0x44: return 'Q'; // Buttons 3 + 7
        case 0x84: return 'R'; // Buttons 3 + 8

        case 0x18: return 'S'; // Buttons 4 + 5
        case 0x28: return 'T'; // Buttons 4 + 6
        case 0x48: return 'U'; // Buttons 4 + 7
        case 0x88: return 'V'; // Buttons 4 + 8

        case 0x30: return 'W'; // Buttons 5 + 6
        case 0x50: return 'X'; // Buttons 5 + 7
        case 0x90: return 'Y'; // Buttons 5 + 8

        case 0x60: return 'Z'; // Buttons 6 + 7

        default: return '\0';
    }
}



void braille_keyboard_task(void *pvParameters)
{
    uint8_t combination = 0;
    bool key_pressed = false;

    while (1)
    {
        uint8_t current = read_pressed_keys();

        // Start collecting a new combination
        if (!key_pressed && current != 0)
        {
            key_pressed = true;
            combination = 0;

            ESP_LOGI(TAG, "Button press detected.");
        }

        // Collect all buttons pressed during this chord
        if (key_pressed)
        {
            combination |= current;

            // All buttons released
            if (current == 0)
            {
                // Debounce release
                vTaskDelay(pdMS_TO_TICKS(25));

                if (read_pressed_keys() == 0)
                {
                    key_pressed = false;

                    // Count buttons
                    int button_count = 0;

                    for (int i = 0; i < 8; i++)
                    {
                        if (combination & (1U << i))
                        {
                            button_count++;
                        }
                    }

                    // Require exactly two buttons
                    if (button_count == 2)
                    {
                        char letter = decode_braille(combination);

                        if (letter != '\0')
                        {
                            ESP_LOGI(TAG, "Decoded letter: %c", letter);

                            if (wifi_connected)
                            {
                                send_character_to_backend(letter);
                            }
                            else
                            {
                                ESP_LOGW(TAG, "Wi-Fi disconnected.");
                            }
                        }
                        else
                        {
                            ESP_LOGW(TAG, "Unassigned combination.");
                        }
                    }
                    else
                    {
                        ESP_LOGW(
                            TAG,
                            "Exactly two buttons required. Detected: %d",
                            button_count
                        );
                    }

                    combination = 0;
                }
            }
        }

        // Give FreeRTOS time to schedule other tasks
        vTaskDelay(pdMS_TO_TICKS(5));
    }
}





void app_main(void)
{
    ESP_LOGI(TAG, "Starting Braille keyboard application...");

    // Initialize NVS
    esp_err_t ret = nvs_flash_init();

    if (ret == ESP_ERR_NVS_NO_FREE_PAGES ||
        ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
    {
        ESP_ERROR_CHECK(nvs_flash_erase());

        ret = nvs_flash_init();
    }

    ESP_ERROR_CHECK(ret);

    // Initialize Wi-Fi
    wifi_init();

    // Initialize Braille keyboard
    braille_keyboard_init();

    // Start keyboard task
    xTaskCreate(
        braille_keyboard_task,
        "braille_keyboard",
        6144,
        NULL,
        5,
        NULL
    );

    ESP_LOGI(TAG, "Braille keyboard is ready!");

}