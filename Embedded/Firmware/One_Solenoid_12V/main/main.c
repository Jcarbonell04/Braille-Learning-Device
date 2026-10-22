#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

// Define a single safe pin for testing (GPIO 14)
#define SOLENOID_PIN GPIO_NUM_14

void app_main(void)
{
    // Configure the single pin as an output
    gpio_reset_pin(SOLENOID_PIN);
    gpio_set_direction(SOLENOID_PIN, GPIO_MODE_OUTPUT);
    gpio_set_level(SOLENOID_PIN, 0); // Start turned off

    ESP_LOGI("app_main", "Solenoid test pin GPIO %d configured.", SOLENOID_PIN);

    for(;;)
    {
        // Turn the solenoid ON
        gpio_set_level(SOLENOID_PIN, 1);
        ESP_LOGI("app_main", "Solenoid ON");
        vTaskDelay(pdMS_TO_TICKS(1000)); // Wait 1 second

        // Turn the solenoid OFF
        gpio_set_level(SOLENOID_PIN, 0);
        ESP_LOGI("app_main", "Solenoid OFF");
        vTaskDelay(pdMS_TO_TICKS(1000)); // Wait 1 second
    }
}