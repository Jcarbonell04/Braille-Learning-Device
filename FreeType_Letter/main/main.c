#include <stdio.h>
#include <string.h>
#include <stdbool.h>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/queue.h"

#include "driver/gpio.h"

#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_netif.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "esp_crt_bundle.h"
#include "esp_err.h"
#include "esp_timer.h"
#include "nvs_flash.h"

// Wi-Fi credentials
//#define WIFI_SSID       "Weizor"
//#define WIFI_PASSWORD   "miagborfa"
#define WIFI_SSID       "jar"
#define WIFI_PASSWORD   "boiboiboi"

// Hosted ASP.NET Core backend (POST /characters, matches the controller)
#define SERVER_URL "https://brailleproject-001-site1.dtempurl.com/api/esp32/characters"

// Number of buttons and solenoids
#define BUTTON_COUNT       6
#define SOLENOID_COUNT     6

// Special keys
#define BACKSPACE_PIN      GPIO_NUM_4
#define SPACE_PIN          GPIO_NUM_13
#define ENTER_PIN          GPIO_NUM_42
#define LEFT_NAV_PIN       GPIO_NUM_12
#define RIGHT_NAV_PIN      GPIO_NUM_14

#define SPECIAL_KEY_COUNT  5

// Characters used internally to represent nav keys in the queue
#define LEFT_CHAR          '<'
#define RIGHT_CHAR         '>'

// Button timing
#define SCAN_INTERVAL_MS       10
#define PRESS_DEBOUNCE_MS      30
#define RELEASE_DEBOUNCE_MS    60

// Character queue
#define CHARACTER_QUEUE_SIZE   32

// HTTP settings
#define HTTP_TIMEOUT_MS        10000
#define HTTP_RETRY_COUNT       3

// FreeRTOS task settings
#define INPUT_TASK_STACK       4096
#define SENDER_TASK_STACK      6144

#define INPUT_TASK_PRIORITY    3
#define SENDER_TASK_PRIORITY   3

// Six Braille buttons
// Physical button order: 3, 2, 1, 4, 5, 6

static const gpio_num_t buttonPins[BUTTON_COUNT] = {
    GPIO_NUM_7,
    GPIO_NUM_6,
    GPIO_NUM_5,
    GPIO_NUM_47,
    GPIO_NUM_21,
    GPIO_NUM_41
};

// Six solenoid outputs

static const gpio_num_t controlPins[SOLENOID_COUNT] = {
    GPIO_NUM_40,
    GPIO_NUM_39,
    GPIO_NUM_38,
    GPIO_NUM_37,
    GPIO_NUM_36,
    GPIO_NUM_35
};

// Special keys: backspace, space, enter, left, right

static const gpio_num_t specialPins[SPECIAL_KEY_COUNT] = {
    BACKSPACE_PIN,
    SPACE_PIN,
    ENTER_PIN,
    LEFT_NAV_PIN,
    RIGHT_NAV_PIN
};

static const char specialChars[SPECIAL_KEY_COUNT] = {
    '\b',
    ' ',
    '\n',
    LEFT_CHAR,
    RIGHT_CHAR
};

static const char *specialNames[SPECIAL_KEY_COUNT] = {
    "BACKSPACE",
    "SPACE",
    "ENTER",
    "LEFT",
    "RIGHT"
};

static const char *TAG = "BRAILLE";
static const char *WIFI_TAG = "BRAILLE_WIFI";
static const char *HTTP_TAG = "BRAILLE_HTTP";

// Wi-Fi connection status
static volatile bool wifi_connected = false;

// Queue for recognized Braille characters and special keys
static QueueHandle_t characterQueue = NULL;

// Timing information for each character
static int64_t characterStartTime = 0;

// Braille patterns for letters a-z
//
// Button order: 1, 2, 3, 4, 5, 6

static const int braille[26][6] = {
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

static const char alphabet[] = "abcdefghijklmnopqrstuvwxyz";

// Find the matching Braille letter

static int findLetter(const int pattern[BUTTON_COUNT])
{
    for (int i = 0; i < 26; i++)
    {
        bool match = true;

        for (int j = 0; j < BUTTON_COUNT; j++)
        {
            if (pattern[j] != braille[i][j])
            {
                match = false;
                break;
            }
        }

        if (match)
        {
            return i;
        }
    }

    return -1;
}

// Display one Braille letter using six solenoids

static void displayBraille(int index)
{
    if (index < 0 || index >= 26)
    {
        return;
    }

    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(
            controlPins[i],
            braille[index][i]
        );
    }

    ESP_LOGI(
        TAG,
        "Displaying Braille letter: %c",
        alphabet[index]
    );
}

// Turn off all solenoids

static void clearBraille(void)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(controlPins[i], 0);
    }
}

static void setupGPIO(void)
{
    // Configure special keyboard buttons and navigation inputs
    // (internal pull-ups: LOW = pressed)

    for (int i = 0; i < SPECIAL_KEY_COUNT; i++)
    {
        ESP_ERROR_CHECK(gpio_reset_pin(specialPins[i]));
        ESP_ERROR_CHECK(gpio_set_direction(specialPins[i], GPIO_MODE_INPUT));
        ESP_ERROR_CHECK(gpio_set_pull_mode(specialPins[i], GPIO_PULLUP_ONLY));
    }

    // Configure six Braille button inputs

    for (int i = 0; i < BUTTON_COUNT; i++)
    {
        ESP_ERROR_CHECK(
            gpio_reset_pin(buttonPins[i])
        );

        ESP_ERROR_CHECK(
            gpio_set_direction(
                buttonPins[i],
                GPIO_MODE_INPUT
            )
        );

        ESP_ERROR_CHECK(
            gpio_set_pull_mode(
                buttonPins[i],
                GPIO_PULLUP_ONLY
            )
        );
    }

    // Configure six solenoid outputs

    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        ESP_ERROR_CHECK(
            gpio_reset_pin(controlPins[i])
        );

        ESP_ERROR_CHECK(
            gpio_set_direction(
                controlPins[i],
                GPIO_MODE_OUTPUT
            )
        );

        ESP_ERROR_CHECK(
            gpio_set_level(controlPins[i], 0)
        );
    }

    ESP_LOGI(TAG, "GPIO initialization completed");
}

// Read all six buttons.
//
// Buttons use pull-up resistors:
// LOW  = pressed
// HIGH = released

static int ReadButtonCombination(void)
{
    int combination = 0;

    for (int i = 0; i < BUTTON_COUNT; i++)
    {
        if (gpio_get_level(buttonPins[i]) == 0)
        {
            combination |= (1 << i);
        }
    }

    return combination;
}

// Recognize the Braille combination,
// display it using solenoids,
// and add the character to the queue.

static void ProcessCombination(int combination)
{
    int pattern[BUTTON_COUNT];

    int64_t startTime = esp_timer_get_time();

    // Convert button combination into Braille pattern

    for (int i = 0; i < BUTTON_COUNT; i++)
    {
        pattern[i] =
            (combination & (1 << i)) ? 1 : 0;
    }

    ESP_LOGI(
        TAG,
        "Button combination: %d",
        combination
    );

    // Find matching letter

    int index = findLetter(pattern);

    if (index == -1)
    {
        ESP_LOGW(TAG, "No matching Braille letter");
        return;
    }

    char character = alphabet[index];

    ESP_LOGI(
        TAG,
        "Recognized character: %c",
        character
    );

    // Display the Braille character

    displayBraille(index);

    // Record when the character is queued

    characterStartTime = esp_timer_get_time();

    // Add character to the HTTP sender queue

    if (xQueueSend(
            characterQueue,
            &character,
            0) != pdTRUE)
    {
        ESP_LOGE(
            TAG,
            "Character queue full. Character lost: %c",
            character
        );
    }
    else
    {
        ESP_LOGI(
            TAG,
            "Character queued: %c",
            character
        );

        ESP_LOGI(
            TAG,
            "Recognition processing time: %lld us",
            esp_timer_get_time() - startTime
        );
    }
}

// Wi-Fi event handler

static void wifi_event_handler(
    void *arg,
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
        wifi_event_sta_disconnected_t *event =
            (wifi_event_sta_disconnected_t *)event_data;

        wifi_connected = false;

        ESP_LOGW(
            WIFI_TAG,
            "Wi-Fi disconnected. Reason: %d",
            event->reason
        );

        ESP_LOGI(WIFI_TAG, "Attempting to reconnect...");

        esp_err_t result = esp_wifi_connect();

        if (result != ESP_OK)
        {
            ESP_LOGE(
                WIFI_TAG,
                "Reconnect request failed: %s",
                esp_err_to_name(result)
            );
        }
    }

    else if (event_base == IP_EVENT &&
             event_id == IP_EVENT_STA_GOT_IP)
    {
        ip_event_got_ip_t *event =
            (ip_event_got_ip_t *)event_data;

        wifi_connected = true;

        ESP_LOGI(WIFI_TAG, "Wi-Fi connected successfully!");

        ESP_LOGI(
            WIFI_TAG,
            "IP Address: " IPSTR,
            IP2STR(&event->ip_info.ip)
        );

        ESP_LOGI(WIFI_TAG, "Braille keyboard is ready!");
    }
}

static void wifi_init_sta(void)
{
    ESP_ERROR_CHECK(esp_netif_init());

    ESP_ERROR_CHECK(esp_event_loop_create_default());

    esp_netif_create_default_wifi_sta();

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    // Register Wi-Fi events

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            WIFI_EVENT,
            ESP_EVENT_ANY_ID,
            wifi_event_handler,
            NULL
        )
    );

    // Register IP events

    ESP_ERROR_CHECK(
        esp_event_handler_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            wifi_event_handler,
            NULL
        )
    );

    // Configure Wi-Fi credentials

    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,
            .password = WIFI_PASSWORD,
        },
    };

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));

    ESP_ERROR_CHECK(
        esp_wifi_set_config(
            WIFI_IF_STA,
            &wifi_config
        )
    );

    ESP_ERROR_CHECK(esp_wifi_start());
}

// Create one reusable HTTPS client.

static esp_http_client_handle_t CreateHttpClient(void)
{
    esp_http_client_config_t config = {
        .url = SERVER_URL,
        .method = HTTP_METHOD_POST,
        .timeout_ms = HTTP_TIMEOUT_MS,
        .crt_bundle_attach = esp_crt_bundle_attach,
        .skip_cert_common_name_check = false,
        .keep_alive_enable = true
    };

    esp_http_client_handle_t client =
        esp_http_client_init(&config);

    if (client == NULL)
    {
        ESP_LOGE(
            HTTP_TAG,
            "HTTP client initialization failed"
        );

        return NULL;
    }

    ESP_ERROR_CHECK(
        esp_http_client_set_header(
            client,
            "Content-Type",
            "application/json"
        )
    );

    ESP_LOGI(HTTP_TAG, "HTTP client initialized");

    return client;
}

// Send one character (or special key) to the backend

static bool SendCharacter(
    esp_http_client_handle_t client,
    char character)
{
    char jsonData[64];
    const char *command = NULL;

    // Convert special key characters into readable API commands
    if (character == '\b')
        command = "BACKSPACE";
    else if (character == ' ')
        command = "SPACE";
    else if (character == '\n')
        command = "ENTER";
    else if (character == LEFT_CHAR)
        command = "LEFT";
    else if (character == RIGHT_CHAR)
        command = "RIGHT";

    // Construct JSON
    if (command != NULL)
    {
        snprintf(jsonData, sizeof(jsonData), "{\"character\":\"%s\"}", command);
    }
    else
    {
        snprintf(jsonData, sizeof(jsonData), "{\"character\":\"%c\"}", character);
    }

    ESP_LOGI(HTTP_TAG, "Sending JSON: %s", jsonData);

    // Set request body

    esp_err_t result =
        esp_http_client_set_post_field(
            client,
            jsonData,
            strlen(jsonData)
        );

    if (result != ESP_OK)
    {
        ESP_LOGE(
            HTTP_TAG,
            "Could not set POST data: %s",
            esp_err_to_name(result)
        );

        return false;
    }

    // Measure HTTP request duration

    int64_t httpStartTime = esp_timer_get_time();

    // Perform HTTP request

    result = esp_http_client_perform(client);

    int64_t httpDuration =
        (esp_timer_get_time() - httpStartTime) / 1000;

    ESP_LOGI(
        HTTP_TAG,
        "HTTP request duration: %lld ms",
        httpDuration
    );

    if (result != ESP_OK)
    {
        ESP_LOGE(
            HTTP_TAG,
            "HTTP request failed: %s",
            esp_err_to_name(result)
        );

        // Close the connection so the next retry starts clean
        esp_http_client_close(client);

        return false;
    }

    // Retrieve HTTP response status

    int statusCode =
        esp_http_client_get_status_code(client);

    ESP_LOGI(
        HTTP_TAG,
        "HTTP response status: %d",
        statusCode
    );

    if (statusCode >= 200 && statusCode < 300)
    {
        ESP_LOGI(
            HTTP_TAG,
            "Character successfully sent: %s",
            command != NULL ? command : jsonData
        );

        return true;
    }

    ESP_LOGE(
        HTTP_TAG,
        "Server rejected character (status %d)",
        statusCode
    );

    return false;
}

// Character sender task

static void CharacterSenderTask(void *parameter)
{
    char character;

    // Create reusable HTTP client

    esp_http_client_handle_t client =
        CreateHttpClient();

    if (client == NULL)
    {
        ESP_LOGE(HTTP_TAG, "Cannot start sender task");
        vTaskDelete(NULL);
        return;
    }

    ESP_LOGI(HTTP_TAG, "Character sender task started");

    while (1)
    {
        // Wait for the next character

        if (xQueueReceive(
                characterQueue,
                &character,
                portMAX_DELAY) == pdTRUE)
        {
            int64_t receiveTime = esp_timer_get_time();

            ESP_LOGI(
                HTTP_TAG,
                "Received queued character: %c",
                character
            );

            ESP_LOGI(
                HTTP_TAG,
                "Queue waiting time: %lld ms",
                (receiveTime - characterStartTime) / 1000
            );

            // Wait for Wi-Fi connection

            while (!wifi_connected)
            {
                ESP_LOGW(HTTP_TAG, "Waiting for Wi-Fi...");
                vTaskDelay(pdMS_TO_TICKS(500));
            }

            bool sent = false;

            // Attempt to send the character

            for (int attempt = 1;
                 attempt <= HTTP_RETRY_COUNT;
                 attempt++)
            {
                if (!wifi_connected)
                {
                    break;
                }

                ESP_LOGI(
                    HTTP_TAG,
                    "Sending %c. Attempt %d/%d",
                    character,
                    attempt,
                    HTTP_RETRY_COUNT
                );

                if (SendCharacter(client, character))
                {
                    sent = true;
                    break;
                }

                if (attempt < HTTP_RETRY_COUNT)
                {
                    vTaskDelay(pdMS_TO_TICKS(500));
                }
            }

            ESP_LOGI(
                HTTP_TAG,
                "Total sender processing time: %lld ms",
                (esp_timer_get_time() - receiveTime) / 1000
            );

            if (!sent)
            {
                ESP_LOGE(
                    HTTP_TAG,
                    "Failed to deliver character: %c",
                    character
                );
            }
        }
    }
}

// Braille input task

static void BrailleInputTask(void *parameter)
{
    int candidate_combination = 0;

    int collected_combination = 0;

    TickType_t candidate_since =
        xTaskGetTickCount();

    // Debounce state for the special keys (1 = released, 0 = pressed)
    int specialCandidate[SPECIAL_KEY_COUNT] = {1, 1, 1, 1, 1};
    int specialStable[SPECIAL_KEY_COUNT]    = {1, 1, 1, 1, 1};
    TickType_t specialChanged[SPECIAL_KEY_COUNT] = {0};

    ESP_LOGI(TAG, "Braille input task started");

    while (1)
    {
        // Read all six Braille dots

        int combination = ReadButtonCombination();

        // Read special keys independently from the Braille dot combination

        TickType_t specialNow = xTaskGetTickCount();

        for (int i = 0; i < SPECIAL_KEY_COUNT; i++)
        {
            int level = gpio_get_level(specialPins[i]);

            if (level != specialCandidate[i])
            {
                specialCandidate[i] = level;
                specialChanged[i] = specialNow;
            }
            else if (level != specialStable[i] &&
                     (specialNow - specialChanged[i]) >= pdMS_TO_TICKS(PRESS_DEBOUNCE_MS))
            {
                specialStable[i] = level;

                if (level == 0)   // pressed (active low)
                {
                    char c = specialChars[i];

                    if (xQueueSend(characterQueue, &c, 0) != pdTRUE)
                    {
                        ESP_LOGE(TAG, "Special-key queue full");
                    }
                    else
                    {
                        ESP_LOGI(TAG, "Special key queued: %s", specialNames[i]);
                    }
                }
            }
        }

        TickType_t now = xTaskGetTickCount();

        // Detect changes in button combinations

        if (combination != candidate_combination)
        {
            candidate_combination = combination;
            candidate_since = now;
        }
        else
        {
            TickType_t stableTime = now - candidate_since;

            // Collect stable pressed buttons

            if (candidate_combination != 0 &&
                stableTime >= pdMS_TO_TICKS(PRESS_DEBOUNCE_MS))
            {
                collected_combination |= candidate_combination;
            }

            // Wait until all buttons are released

            if (candidate_combination == 0 &&
                collected_combination != 0 &&
                stableTime >= pdMS_TO_TICKS(RELEASE_DEBOUNCE_MS))
            {
                // Process completed Braille combination

                ProcessCombination(collected_combination);

                // Reset for the next character

                collected_combination = 0;
            }
        }

        // Yield CPU time to other tasks

        vTaskDelay(pdMS_TO_TICKS(SCAN_INTERVAL_MS));
    }
}

void app_main(void)
{
    ESP_LOGI(TAG, "Starting Braille Learning Device...");

    // Initialize NVS

    esp_err_t ret = nvs_flash_init();

    if (ret == ESP_ERR_NVS_NO_FREE_PAGES ||
        ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
    {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ESP_ERROR_CHECK(nvs_flash_init());
    }
    else
    {
        ESP_ERROR_CHECK(ret);
    }

    // Create character queue

    characterQueue = xQueueCreate(
        CHARACTER_QUEUE_SIZE,
        sizeof(char)
    );

    if (characterQueue == NULL)
    {
        ESP_LOGE(TAG, "Failed to create character queue");
        return;
    }

    ESP_LOGI(TAG, "Character queue created");

    // Initialize GPIO

    setupGPIO();

    // Initialize Wi-Fi

    wifi_init_sta();

    // Start character sender task

    BaseType_t senderResult =
        xTaskCreatePinnedToCore(
            CharacterSenderTask,
            "CharacterSender",
            SENDER_TASK_STACK,
            NULL,
            SENDER_TASK_PRIORITY,
            NULL,
            0
        );

    if (senderResult != pdPASS)
    {
        ESP_LOGE(TAG, "Failed to create sender task");
        return;
    }

    // Start Braille input task

    BaseType_t inputResult =
        xTaskCreatePinnedToCore(
            BrailleInputTask,
            "BrailleInput",
            INPUT_TASK_STACK,
            NULL,
            INPUT_TASK_PRIORITY,
            NULL,
            1
        );

    if (inputResult != pdPASS)
    {
        ESP_LOGE(TAG, "Failed to create input task");
        return;
    }

    ESP_LOGI(TAG, "=================================");
    ESP_LOGI(TAG, "Braille keyboard is running!");
    ESP_LOGI(TAG, "Input task: CPU 1");
    ESP_LOGI(TAG, "Sender task: CPU 0");
    ESP_LOGI(TAG, "=================================");

    // app_main has completed initialization.

    vTaskDelete(NULL);
}