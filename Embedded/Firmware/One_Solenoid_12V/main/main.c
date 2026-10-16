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


// #include <stdio.h>
// #include "freertos/FreeRTOS.h"
// #include "freertos/task.h"
// #include "driver/gpio.h"
// #include "esp_log.h"

// // Define the 6 GPIO pins in an array to match the Arduino layout
// const gpio_num_t solenoidPins[6] = {
//     GPIO_NUM_2, 
//     GPIO_NUM_3, 
//     GPIO_NUM_4, 
//     GPIO_NUM_5, 
//     GPIO_NUM_6, 
//     GPIO_NUM_7
// };

// void app_main(void)
// {
//     // Initialize and configure all 6 pins as outputs
//     for(int i = 0; i < 6; i++) {
//         gpio_reset_pin(solenoidPins[i]);
//         gpio_set_direction(solenoidPins[i], GPIO_MODE_OUTPUT);
//         gpio_set_level(solenoidPins[i], 0); // Start with them turned off
//     }

//     ESP_LOGI("app_main", "All 6 Solenoid GPIO Pins Configured");

//     for(;;)
//     {
//         for(int i = 0; i < 6; i++) {
//             // Turn the current solenoid ON
//             gpio_set_level(solenoidPins[i], 1);
//             ESP_LOGI("app_main", "Solenoid on GPIO %d ON", solenoidPins[i]);
            
//             // Wait for 1 second (1000 milliseconds)
//             vTaskDelay(pdMS_TO_TICKS(1000));
            
//             // Turn the current solenoid OFF
//             gpio_set_level(solenoidPins[i], 0);
//             ESP_LOGI("app_main", "Solenoid on GPIO %d OFF", solenoidPins[i]);
//         }
//     }
// }
