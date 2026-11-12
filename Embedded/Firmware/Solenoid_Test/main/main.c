
#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define SOLENOID_COUNT 6

// GPIO pins for the six solenoids
gpio_num_t controlPins[6] = {
    GPIO_NUM_40,
    GPIO_NUM_39,
    GPIO_NUM_38,
    GPIO_NUM_37,
    GPIO_NUM_36,
    GPIO_NUM_35
};

static const char *TAG = "SOLENOID TEST";

void setupGPIO(void)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_reset_pin(controlPins[i]);
        gpio_set_direction(controlPins[i], GPIO_MODE_OUTPUT);
        gpio_set_level(controlPins[i], 0);
    }
}

void app_main(void)
{
    setupGPIO();

    ESP_LOGI(TAG, "Starting solenoid test");

    while (1)
    {
        for (int i = 0; i < SOLENOID_COUNT; i++)
        {
            ESP_LOGI(TAG, "Solenoid %d ON (GPIO %d)",
                     i + 1, controlPins[i]);

            // Turn on current solenoid
            gpio_set_level(controlPins[i], 1);

            // Keep it on for 1 second
            vTaskDelay(pdMS_TO_TICKS(1000));

            // Turn off current solenoid
            gpio_set_level(controlPins[i], 0);

            // Short pause before next solenoid
            vTaskDelay(pdMS_TO_TICKS(500));
        }
    }
}



// #include <stdio.h>
// #include "freertos/FreeRTOS.h"
// #include "freertos/task.h"
// #include "driver/gpio.h"
// #include "esp_log.h"

// #define SOLENOID_PIN GPIO_NUM_40

// static const char *TAG = "SOLENOID TEST";

// void app_main(void)
// {
//     gpio_reset_pin(SOLENOID_PIN);
//     gpio_set_direction(SOLENOID_PIN, GPIO_MODE_OUTPUT);
//     gpio_set_level(SOLENOID_PIN, 0);

//     ESP_LOGI(TAG, "Testing Solenoid 1");

//     while (1)
//     {
//         ESP_LOGI(TAG, "Solenoid 1 ON");
//         gpio_set_level(SOLENOID_PIN, 1);

//         vTaskDelay(pdMS_TO_TICKS(1000));

//         ESP_LOGI(TAG, "Solenoid 1 OFF");
//         gpio_set_level(SOLENOID_PIN, 0);

//         vTaskDelay(pdMS_TO_TICKS(1000));
//     }
// }
