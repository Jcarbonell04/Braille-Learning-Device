#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define SOLENOID_PIN GPIO_NUM_1
#define BUTTON_PIN   GPIO_NUM_2

void app_main(void)
{
    // Configure solenoid output
    gpio_reset_pin(SOLENOID_PIN);
    gpio_set_direction(SOLENOID_PIN, GPIO_MODE_OUTPUT);
    gpio_set_level(SOLENOID_PIN, 0);

    // Configure button with internal pull-up resistor
    gpio_reset_pin(BUTTON_PIN);
    gpio_set_direction(BUTTON_PIN, GPIO_MODE_INPUT);
    gpio_set_pull_mode(BUTTON_PIN, GPIO_PULLUP_ONLY);

    ESP_LOGI("SOLENOID", "Press button to activate solenoid");

    while (1)
    {
        if (gpio_get_level(BUTTON_PIN) == 0)
        {
            // Button pressed
            gpio_set_level(SOLENOID_PIN, 1);
            ESP_LOGI("SOLENOID", "ON");
        }
        else
        {
            // Button released
            gpio_set_level(SOLENOID_PIN, 0);
            ESP_LOGI("SOLENOID", "OFF");
        }

        vTaskDelay(pdMS_TO_TICKS(20));
    }
}