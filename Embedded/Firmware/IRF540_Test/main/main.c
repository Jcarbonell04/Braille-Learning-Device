
#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define LED_PIN       GPIO_NUM_2
#define SOLENOID_PIN  GPIO_NUM_13

static const char *TAG = "SOLENOID";

void app_main(void)
{
    // Configure LED output
    gpio_reset_pin(LED_PIN);
    gpio_set_direction(LED_PIN, GPIO_MODE_OUTPUT);
    gpio_set_level(LED_PIN, 0);

    // Configure solenoid output
    gpio_reset_pin(SOLENOID_PIN);
    gpio_set_direction(SOLENOID_PIN, GPIO_MODE_OUTPUT);
    gpio_set_level(SOLENOID_PIN, 0);

    ESP_LOGI(TAG, "Starting LED and solenoid test");

    while (1)
    {
        // Turn LED and solenoid ON
        gpio_set_level(LED_PIN, 1);
        gpio_set_level(SOLENOID_PIN, 1);
        ESP_LOGI(TAG, "LED ON, Solenoid ON");

        vTaskDelay(pdMS_TO_TICKS(1000));

        // Turn LED and solenoid OFF
        gpio_set_level(LED_PIN, 0);
        gpio_set_level(SOLENOID_PIN, 0);
        ESP_LOGI(TAG, "LED OFF, Solenoid OFF");

        vTaskDelay(pdMS_TO_TICKS(1000));
    }
}
