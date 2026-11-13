
// #include <stdio.h>
// #include <string.h>

// #include "freertos/FreeRTOS.h"
// #include "freertos/task.h"

// #include "esp_wifi.h"
// #include "esp_event.h"
// #include "esp_log.h"
// #include "esp_netif.h"
// #include "esp_http_client.h"
// #include "nvs_flash.h"

// #include "secrets.h"

// #define SERVER_URL "http://" SERVER_IP ":5275/api/esp32/characters"

// static const char *TAG = "BRAILLE_WIFI";


// void SendCharacter(char character)
// {
//     char jsonData[50];

//     snprintf(jsonData, sizeof(jsonData),
//              "{\"character\":\"%c\"}", character);

//     esp_http_client_config_t config = {
//         .url = SERVER_URL,
//         .method = HTTP_METHOD_POST,
//         .timeout_ms = 5000
//     };

//     esp_http_client_handle_t client =
//         esp_http_client_init(&config);

//     esp_http_client_set_header(
//         client,
//         "Content-Type",
//         "application/json"
//     );

//     esp_http_client_set_post_field(
//         client,
//         jsonData,
//         strlen(jsonData)
//     );

//     esp_err_t result = esp_http_client_perform(client);

//     if (result == ESP_OK)
//     {
//         ESP_LOGI(TAG, "Character sent: %c", character);

//         ESP_LOGI(TAG, "HTTP Status: %d",
//                  esp_http_client_get_status_code(client));
//     }
//     else
//     {
//         ESP_LOGE(TAG, "Failed to send character: %s",
//                  esp_err_to_name(result));
//     }

//     esp_http_client_cleanup(client);
// }


// void test_send_task(void *pvParameters)
// {
//     SendCharacter('A');

//     vTaskDelete(NULL);
// }


// static void wifi_event_handler(void *arg,
//                                esp_event_base_t event_base,
//                                int32_t event_id,
//                                void *event_data)
// {
//     if (event_base == WIFI_EVENT &&
//         event_id == WIFI_EVENT_STA_START)
//     {
//         ESP_LOGI(TAG, "Connecting to Wi-Fi...");

//         esp_wifi_connect();
//     }

//     else if (event_base == WIFI_EVENT &&
//              event_id == WIFI_EVENT_STA_DISCONNECTED)
//     {
//         wifi_event_sta_disconnected_t *event =
//             (wifi_event_sta_disconnected_t *)event_data;

//         ESP_LOGE(TAG, "WiFi disconnected. Reason: %d",
//                  event->reason);

//         ESP_LOGI(TAG, "Attempting to reconnect...");

//         esp_wifi_connect();
//     }

//     else if (event_base == IP_EVENT &&
//              event_id == IP_EVENT_STA_GOT_IP)
//     {
//         ip_event_got_ip_t *event =
//             (ip_event_got_ip_t *)event_data;

//         ESP_LOGI(TAG, "WiFi connected successfully!");

//         ESP_LOGI(TAG, "IP Address: " IPSTR,
//                  IP2STR(&event->ip_info.ip));

//         ESP_LOGI(TAG, "Braille keyboard is ready!");

//         xTaskCreate(
//             test_send_task,
//             "test_send_task",
//             4096,
//             NULL,
//             5,
//             NULL
//         );
//     }
// }


// void wifi_init_sta(void)
// {
//     ESP_ERROR_CHECK(esp_netif_init());

//     ESP_ERROR_CHECK(esp_event_loop_create_default());

//     esp_netif_create_default_wifi_sta();

//     wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

//     ESP_ERROR_CHECK(esp_wifi_init(&cfg));


//     ESP_ERROR_CHECK(
//         esp_event_handler_register(
//             WIFI_EVENT,
//             ESP_EVENT_ANY_ID,
//             &wifi_event_handler,
//             NULL
//         )
//     );

//     ESP_ERROR_CHECK(
//         esp_event_handler_register(
//             IP_EVENT,
//             IP_EVENT_STA_GOT_IP,
//             &wifi_event_handler,
//             NULL
//         )
//     );


//     wifi_config_t wifi_config = {
//         .sta = {
//             .ssid = WIFI_SSID,
//             .password = WIFI_PASSWORD,
//         },
//     };

//     ESP_ERROR_CHECK(
//         esp_wifi_set_mode(WIFI_MODE_STA)
//     );

//     ESP_ERROR_CHECK(
//         esp_wifi_set_config(WIFI_IF_STA, &wifi_config)
//     );

//     ESP_ERROR_CHECK(
//         esp_wifi_start()
//     );
// }


// void app_main(void)
// {
//     esp_err_t ret = nvs_flash_init();

//     if (ret == ESP_ERR_NVS_NO_FREE_PAGES ||
//         ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
//     {
//         ESP_ERROR_CHECK(nvs_flash_erase());

//         ESP_ERROR_CHECK(nvs_flash_init());
//     }

//     wifi_init_sta();

//     while (1)
//     {
//         vTaskDelay(pdMS_TO_TICKS(1000));
//     }
// }


#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <stdbool.h>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#include "driver/gpio.h"

#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_netif.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "nvs_flash.h"

#include "secrets.h"

#define BUTTON_COUNT 6
#define SOLENOID_COUNT 6
#define DEBOUNCE_TIME_MS 100

#define SERVER_URL "http://" SERVER_IP ":5275/api/esp32/characters"

// GPIO pins for the six Braille buttons
gpio_num_t buttonPins[6] = {
    GPIO_NUM_5,
    GPIO_NUM_6,
    GPIO_NUM_7,
    GPIO_NUM_47,
    GPIO_NUM_21,
    GPIO_NUM_41
};

// GPIO pins for the six solenoids
gpio_num_t controlPins[6] = {
    GPIO_NUM_40,
    GPIO_NUM_39,
    GPIO_NUM_38,
    GPIO_NUM_37,
    GPIO_NUM_36,
    GPIO_NUM_35
};

static const char *TAG = "BRAILLE";
static const char *WIFI_TAG = "BRAILLE_WIFI";

static volatile bool wifi_connected = false;

// Braille codes for letters a-z
int braille[26][6] = {
    {1,0,0,0,0,0},  // a
    {1,1,0,0,0,0},  // b
    {1,0,0,1,0,0},  // c
    {1,0,0,1,1,0},  // d
    {1,0,0,0,1,0},  // e
    {1,1,0,1,0,0},  // f
    {1,1,0,1,1,0},  // g
    {1,1,0,0,1,0},  // h
    {0,1,0,1,0,0},  // i
    {0,1,0,1,1,0},  // j
    {1,0,1,0,0,0},  // k
    {1,1,1,0,0,0},  // l
    {1,0,1,1,0,0},  // m
    {1,0,1,1,1,0},  // n
    {1,0,1,0,1,0},  // o
    {1,1,1,1,0,0},  // p
    {1,1,1,1,1,0},  // q
    {1,1,1,0,1,0},  // r
    {0,1,1,1,0,0},  // s
    {0,1,1,1,1,0},  // t
    {1,0,1,0,0,1},  // u
    {1,1,1,0,0,1},  // v
    {0,1,0,1,1,1},  // w
    {1,0,1,1,0,1},  // x
    {1,0,1,1,1,1},  // y
    {1,0,1,0,1,1}   // z
};

// Alphabet
char alphabet[] = "abcdefghijklmnopqrstuvwxyz";

// Find the matching Braille letter
int findLetter(int pattern[6])
{
    for (int i = 0; i < 26; i++)
    {
        int match = 1;

        for (int j = 0; j < 6; j++)
        {
            if (pattern[j] != braille[i][j])
            {
                match = 0;
                break;
            }
        }

        if (match == 1)
        {
            return i;
        }
    }

    return -1;
}

// Send recognized character to the web server
void SendCharacter(char character)
{
    char jsonData[50];

    snprintf(jsonData, sizeof(jsonData),
             "{\"character\":\"%c\"}", character);

    esp_http_client_config_t config = {
        .url = SERVER_URL,
        .method = HTTP_METHOD_POST,
        .timeout_ms = 5000
    };

    esp_http_client_handle_t client =
        esp_http_client_init(&config);

    if (client == NULL)
    {
        ESP_LOGE(WIFI_TAG, "HTTP client initialization failed");
        return;
    }

    esp_http_client_set_header(
        client,
        "Content-Type",
        "application/json"
    );

    esp_http_client_set_post_field(
        client,
        jsonData,
        strlen(jsonData)
    );

    esp_err_t result = esp_http_client_perform(client);

    if (result == ESP_OK)
    {
        ESP_LOGI(WIFI_TAG, "Character sent: %c", character);

        ESP_LOGI(WIFI_TAG, "HTTP Status: %d",
                 esp_http_client_get_status_code(client));
    }
    else
    {
        ESP_LOGE(WIFI_TAG, "Failed to send character: %s",
                 esp_err_to_name(result));
    }

    esp_http_client_cleanup(client);
}

// Wi-Fi event handler
static void wifi_event_handler(void *arg,
                               esp_event_base_t event_base,
                               int32_t event_id,
                               void *event_data)
{
    if (event_base == WIFI_EVENT &&
        event_id == WIFI_EVENT_STA_START)
    {
        ESP_LOGI(WIFI_TAG, "Connecting to Wi-Fi...");

        esp_wifi_connect();
    }
    else if (event_base == WIFI_EVENT &&
             event_id == WIFI_EVENT_STA_DISCONNECTED)
    {
        wifi_connected = false;

        ESP_LOGE(WIFI_TAG, "WiFi disconnected");

        ESP_LOGI(WIFI_TAG, "Attempting to reconnect...");

        esp_wifi_connect();
    }
    else if (event_base == IP_EVENT &&
             event_id == IP_EVENT_STA_GOT_IP)
    {
        ip_event_got_ip_t *event =
            (ip_event_got_ip_t *)event_data;

        wifi_connected = true;

        ESP_LOGI(WIFI_TAG, "WiFi connected successfully!");

        ESP_LOGI(WIFI_TAG, "IP Address: " IPSTR,
                 IP2STR(&event->ip_info.ip));

        ESP_LOGI(WIFI_TAG, "Braille keyboard is ready!");
    }
}

// Initialize Wi-Fi
void wifi_init_sta(void)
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
            &wifi_event_handler,
            NULL
        )
    );

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            &wifi_event_handler,
            NULL
        )
    );

    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,
            .password = WIFI_PASSWORD,
        },
    };

    ESP_ERROR_CHECK(
        esp_wifi_set_mode(WIFI_MODE_STA)
    );

    ESP_ERROR_CHECK(
        esp_wifi_set_config(WIFI_IF_STA, &wifi_config)
    );

    ESP_ERROR_CHECK(
        esp_wifi_start()
    );
}

// Configure button and solenoid GPIO
void setupGPIO(void)
{
    // Configure button inputs
    for (int i = 0; i < BUTTON_COUNT; i++)
    {
        gpio_reset_pin(buttonPins[i]);
        gpio_set_direction(buttonPins[i], GPIO_MODE_INPUT);
        gpio_set_pull_mode(buttonPins[i], GPIO_PULLUP_ONLY);
    }

    // Configure solenoid outputs
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_reset_pin(controlPins[i]);
        gpio_set_direction(controlPins[i], GPIO_MODE_OUTPUT);
        gpio_set_level(controlPins[i], 0);
    }
}

// Display one Braille letter using solenoids
void displayBraille(int index)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(controlPins[i], braille[index][i]);

        ESP_LOGI(TAG, "Solenoid %d: %s",
                 i + 1,
                 braille[index][i] ? "ON" : "OFF");
    }
}

// Turn off all solenoids
void clearBraille(void)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(controlPins[i], 0);
    }
}

void app_main(void)
{
    esp_err_t ret = nvs_flash_init();

    if (ret == ESP_ERR_NVS_NO_FREE_PAGES ||
        ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
    {
        ESP_ERROR_CHECK(nvs_flash_erase());

        ESP_ERROR_CHECK(nvs_flash_init());
    }

    wifi_init_sta();

    setupGPIO();

    ESP_LOGI(TAG, "Braille keyboard started");

    int candidate_combination = 0;
    int collected_combination = 0;

    TickType_t candidate_since = xTaskGetTickCount();

    while (1)
    {
        int combination = 0;

        // Read all six buttons
        for (int i = 0; i < BUTTON_COUNT; i++)
        {
            if (gpio_get_level(buttonPins[i]) == 0)
            {
                combination |= (1 << i);
            }
        }

        TickType_t now = xTaskGetTickCount();

        // Check if the combination has changed
        if (combination != candidate_combination)
        {
            candidate_combination = combination;
            candidate_since = now;
        }

        // Check if the buttons have remained stable
        if (combination == candidate_combination)
        {
            if (candidate_combination != 0 &&
                (now - candidate_since) >= pdMS_TO_TICKS(50))
            {
                // Remember all pressed buttons
                collected_combination |= candidate_combination;
            }

            // Wait for all buttons to be released
            if (candidate_combination == 0 &&
                collected_combination != 0 &&
                (now - candidate_since) >= pdMS_TO_TICKS(200))
            {
                int pattern[6];

                // Convert collected buttons into Braille pattern
                for (int i = 0; i < BUTTON_COUNT; i++)
                {
                    pattern[i] =
                        (collected_combination & (1 << i)) ? 1 : 0;
                }

                ESP_LOGI(TAG, "Button combination: %d",
                         collected_combination);

                // Find matching letter
                int index = findLetter(pattern);

                if (index != -1)
                {
                    ESP_LOGI(TAG, "Letter: %c", alphabet[index]);

                    displayBraille(index);

                    if (wifi_connected)
                    {
                        SendCharacter(alphabet[index]);
                    }
                    else
                    {
                        ESP_LOGW(WIFI_TAG,
                                 "WiFi not connected. Character not sent.");
                    }
                }
                else
                {
                    ESP_LOGI(TAG, "No matching letter");
                }

                // Reset for the next letter
                collected_combination = 0;
            }
        }

        vTaskDelay(pdMS_TO_TICKS(10));
    }
}
